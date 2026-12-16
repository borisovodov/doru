import type { AttachmentsSnapshot, MediaLinkRecord, MediaRecord, NewMediaRecord, NewRecord } from '@doru/domain';
import { emptyAttachments, stampStoredRecord } from '@doru/domain';
import type { Op } from './op';
import { attachmentsMatch, restoreMedia, sameRecord } from './restore';

/**
 * Captures a media record and its links once so undo/redo replay the same
 * creation instants even when the caller left them to the storage layer.
 */
function stampMedia(media: NewMediaRecord): NewMediaRecord {
  const now = Date.now();
  const stamped = stampStoredRecord<MediaRecord>(media as unknown as NewRecord<MediaRecord>, undefined, now);
  const links = media.links?.map((link) =>
    stampStoredRecord<MediaLinkRecord>(link, { createdAt: stamped.createdAt, updatedAt: stamped.updatedAt }, now),
  );
  return links === undefined ? stamped : { ...stamped, links };
}

export function addMediaOp(media: NewMediaRecord): Op {
  const stored = stampMedia(media);
  return {
    id: crypto.randomUUID(),
    kind: 'media.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'media', targetId: stored.id, kind: 'created' },
    dependsOn:
      stored.links?.map((link) => link.targetId) ?? [stored.targetId].filter((id): id is string => id !== undefined),
    apply(ctx) {
      ctx.repo.insertMedia(stored);
    },
    inverse(ctx) {
      ctx.repo.deleteMedia(stored.id);
    },
  };
}

export function updateMediaOp(before: NewMediaRecord, after: NewMediaRecord): Op {
  let baseline = before;
  return {
    id: crypto.randomUUID(),
    kind: 'media.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'media', targetId: before.id, kind: 'changed' },
    apply(ctx) {
      ctx.repo.updateMedia(after);
    },
    inverse(ctx) {
      ctx.repo.updateMedia(before);
      baseline = ctx.repo.getMedia(before.id) ?? before;
    },
    redoSafe(ctx) {
      const current = ctx.repo.getMedia(before.id);
      return current !== undefined && sameRecord(current, baseline);
    },
  };
}

export function deleteMediaOp(media: NewMediaRecord, attachments: AttachmentsSnapshot = emptyAttachments()): Op {
  const stored = stampMedia(media);
  let baseline = stored;
  let attachmentBaseline = attachments;
  return {
    id: crypto.randomUUID(),
    kind: 'media.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'media', targetId: stored.id, kind: 'changed' },
    snapshots: [attachments],
    apply(ctx) {
      ctx.repo.deleteMedia(stored.id);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getMedia(stored.id);
      if (current === undefined || !sameRecord(current, baseline)) {
        return false;
      }
      const linkIds = new Set((baseline.links ?? []).map((link) => link.id));
      for (const link of current.links ?? []) {
        if (!linkIds.has(link.id)) {
          return false;
        }
      }
      return attachmentsMatch(ctx, 'media', stored.id, attachmentBaseline);
    },
    inverse(ctx) {
      restoreMedia(ctx, stored);
      ctx.repo.restoreAttachments(attachments);
      const current = ctx.repo.getMedia(stored.id) ?? stored;
      baseline = current;
      attachmentBaseline = ctx.repo.listAttachmentsFor('media', stored.id);
    },
  };
}
