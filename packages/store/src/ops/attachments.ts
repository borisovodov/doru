import type {
  AddressRecord,
  AttachmentsSnapshot,
  CitationRecord,
  ContactRecord,
  MediaLinkRecord,
  NoteRecord,
  RepositoryRecord,
  SourceRecord,
  NewRecord,
  NewMediaLinkRecord,
} from '@doru/domain';
import { emptyAttachments, stampStoredRecord } from '@doru/domain';
import { attachmentTargetExists, attachmentsMatch, restoreCitation, restoreSource, sameRecord } from './restore';
import type { MutationContext, NestedAttachments, Op } from './op';

function op(
  id: string,
  kind: string,
  apply: Op['apply'],
  inverse: Op['inverse'],
  change?: Op['change'],
  redoSafe?: NonNullable<Op['redoSafe']>,
): Op {
  return {
    id,
    kind,
    timestamp: new Date().toISOString(),
    ...(change ? { change } : {}),
    ...(redoSafe ? { redoSafe } : {}),
    apply,
    inverse,
  };
}

// --- notes -------------------------------------------------------------------

export function addNoteOp(note: NewRecord<NoteRecord>): Op {
  const stored = stampStoredRecord<NoteRecord>(note);
  return {
    ...op(
      crypto.randomUUID(),
      'note.write',
      (ctx) => ctx.repo.insertNote(stored),
      (ctx) => ctx.repo.deleteNote(stored.id),
    ),
    change: { targetType: stored.targetType, targetId: stored.targetId, kind: 'changed' },
  };
}

export function updateNoteOp(before: NewRecord<NoteRecord>, after: NewRecord<NoteRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'note.update',
      (ctx) => ctx.repo.updateNote(after),
      (ctx) => ctx.repo.updateNote(before),
      { targetType: before.targetType, targetId: before.targetId, kind: 'changed' },
      (ctx) => {
        const current = ctx.repo.getNote(before.id);
        return current !== undefined && sameRecord(current, before);
      },
    ),
  };
}

export function deleteNoteOp(note: NewRecord<NoteRecord>): Op {
  const stored = stampStoredRecord<NoteRecord>(note);
  return op(
    crypto.randomUUID(),
    'note.delete',
    (ctx) => ctx.repo.deleteNote(stored.id),
    (ctx) => ctx.repo.insertNote(stored),
    { targetType: stored.targetType, targetId: stored.targetId, kind: 'changed' },
    (ctx) => ctx.repo.getNote(stored.id) !== undefined && sameRecord(ctx.repo.getNote(stored.id), stored),
  );
}

// --- sources -----------------------------------------------------------------

export function addSourceOp(source: NewRecord<SourceRecord>, citation?: NewRecord<CitationRecord>): Op {
  const now = Date.now();
  const storedSource = stampStoredRecord<SourceRecord>(source, undefined, now);
  // A source-creation op always creates the citation for the new source; bind
  // it here so a copied citation cannot leave a row owned by another source.
  return addSourceWithCitationsOp(
    storedSource,
    citation === undefined
      ? []
      : [{ ...stampStoredRecord<CitationRecord>(citation, undefined, now), sourceId: storedSource.id }],
  );
}

function addSourceWithCitationsOp(source: NewRecord<SourceRecord>, citations: NewRecord<CitationRecord>[]): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'source.add',
      (ctx) => {
        ctx.repo.transaction(() => {
          ctx.repo.insertSource(source);
          for (const citation of citations) {
            ctx.repo.insertCitation(citation);
          }
        });
      },
      (ctx) => ctx.repo.deleteSource(source.id),
    ),
    change: { targetType: 'source', targetId: source.id, kind: 'created' },
  };
}

export function updateSourceOp(before: NewRecord<SourceRecord>, after: NewRecord<SourceRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'source.update',
      (ctx) => ctx.repo.updateSource(after),
      (ctx) => ctx.repo.updateSource(before),
    ),
    change: { targetType: 'source', targetId: before.id, kind: 'changed' },
    redoSafe: (ctx) => {
      const current = ctx.repo.getSource(before.id);
      return current !== undefined && sameRecord(current, before);
    },
  };
}

export function deleteSourceOp(
  source: NewRecord<SourceRecord>,
  attachments: AttachmentsSnapshot,
  citations: NewRecord<CitationRecord>[],
  citationAttachments: NestedAttachments[] = [],
): Op {
  const now = Date.now();
  const storedSource = stampStoredRecord<SourceRecord>(source, undefined, now);
  const storedCitations = citations.map((citation) => stampStoredRecord<CitationRecord>(citation, undefined, now));
  // The inverse may sanitize a vanished place; redo compares against what
  // was actually persisted, not against the original snapshot.
  let baseline = storedSource;
  let attachmentBaseline = attachments;
  let baselineCitations = storedCitations;
  let baselineCitationAttachments = citationAttachments;
  return op(
    crypto.randomUUID(),
    'source.delete',
    (ctx) => ctx.repo.deleteSource(storedSource.id),
    (ctx) => {
      restoreSource(ctx, storedSource);
      baseline = ctx.repo.getSource(storedSource.id) ?? storedSource;
      ctx.repo.restoreAttachments(attachments);
      // Citations of the source cascade with the source row (FK) and are
      // not part of the attachment snapshot (that one is keyed by target):
      // re-insert them explicitly so one undo restores everything.
      for (const citation of storedCitations) {
        if (ctx.repo.getCitation(citation.id) === undefined) {
          restoreCitation(ctx, citation);
        }
      }
      for (const nested of citationAttachments) {
        if (ctx.repo.getCitation(nested.targetId) !== undefined) {
          ctx.repo.restoreAttachments(nested.attachments);
        }
      }
      attachmentBaseline = ctx.repo.listAttachmentsFor('source', storedSource.id);
      baselineCitations = ctx.repo.listAllCitations().filter((citation) => citation.sourceId === storedSource.id);
      baselineCitationAttachments = baselineCitations.map((citation) => ({
        targetType: 'citation',
        targetId: citation.id,
        attachments: ctx.repo.listAttachmentsFor('citation', citation.id),
      }));
    },
    { targetType: 'source', targetId: storedSource.id, kind: 'changed' },
    (ctx) => {
      if (
        ctx.repo.getSource(storedSource.id) === undefined ||
        !sameRecord(ctx.repo.getSource(storedSource.id), baseline)
      ) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'source', storedSource.id, attachmentBaseline)) {
        return false;
      }
      const capturedCitations = baselineCitations.map((citation) => JSON.stringify(citation)).sort();
      const liveCitations = ctx.repo
        .listAllCitations()
        .filter((citation) => citation.sourceId === storedSource.id)
        .map((citation) => JSON.stringify(citation))
        .sort();
      if (JSON.stringify(capturedCitations) !== JSON.stringify(liveCitations)) {
        return false;
      }
      return baselineCitationAttachments.every((nested) =>
        attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments),
      );
    },
  );
}

// --- citations ---------------------------------------------------------------

export function attachCitationOp(citation: NewRecord<CitationRecord>): Op {
  return attachCitationsOp([citation]);
}

export function attachCitationsOp(citations: NewRecord<CitationRecord>[]): Op {
  const now = Date.now();
  const stored = citations.map((citation) => stampStoredRecord<CitationRecord>(citation, undefined, now));
  return op(
    crypto.randomUUID(),
    'citation.attach',
    (ctx) => {
      for (const citation of stored) {
        ctx.repo.insertCitation(citation);
      }
    },
    (ctx) => {
      for (const citation of stored) {
        ctx.repo.deleteCitation(citation.id);
      }
    },
    stored[0] === undefined
      ? undefined
      : { targetType: stored[0].targetType, targetId: stored[0].targetId, kind: 'created' },
  );
}

export function updateCitationOp(before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>): Op {
  return op(
    crypto.randomUUID(),
    'citation.update',
    (ctx) => ctx.repo.updateCitation(after),
    (ctx) => {
      const current = ctx.repo.getCitation(before.id);
      ctx.repo.updateCitation(
        current !== undefined && current.updatedAt !== after.updatedAt
          ? { ...before, updatedAt: current.updatedAt }
          : before,
      );
    },
    { targetType: 'citation', targetId: before.id, kind: 'changed' },
    (ctx) => {
      const current = ctx.repo.getCitation(before.id);
      return current !== undefined && sameRecord(current, before);
    },
  );
}

export function detachCitationOp(
  citation: NewRecord<CitationRecord>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
): Op {
  const stored = stampStoredRecord<CitationRecord>(citation);
  return op(
    crypto.randomUUID(),
    'citation.detach',
    (ctx) => ctx.repo.deleteCitation(stored.id),
    (ctx) => {
      if (restoreCitation(ctx, stored)) {
        ctx.repo.restoreAttachments(attachments);
      }
    },
    { targetType: stored.targetType, targetId: stored.targetId, kind: 'changed' },
    (ctx) =>
      ctx.repo.getCitation(stored.id) !== undefined &&
      sameRecord(ctx.repo.getCitation(stored.id), stored) &&
      attachmentsMatch(ctx, 'citation', stored.id, attachments),
  );
}

// --- media -------------------------------------------------------------------

function mediaIdentityExists(ctx: MutationContext, mediaId: string, targetType: string, targetId: string): boolean {
  return (ctx.repo.getMedia(mediaId)?.links ?? []).some(
    (existing) => existing.targetType === targetType && existing.targetId === targetId,
  );
}

type MediaTargetRef = { targetType: string; targetId: string };

function targetKey(targetType: string, targetId: string): string {
  return `${targetType}\u0000${targetId}`;
}

function currentLink(ctx: MutationContext, mediaId: string, linkId: string): MediaLinkRecord | undefined {
  return ctx.repo.getMedia(mediaId)?.links?.find((link) => link.id === linkId);
}

function livePrimaryLink(ctx: MutationContext, target: MediaTargetRef): MediaLinkRecord | undefined {
  return ctx.repo.listMediaLinksFor(target.targetType, target.targetId).find((entry) => entry.link.primary === true)
    ?.link;
}

/**
 * Restores the captured primary flags of one target. Callers only invoke this
 * once they have confirmed the target still carries the primary their op left
 * behind; a concurrent writer's selection is preserved otherwise.
 */
function restorePrimaryFlags(
  ctx: MutationContext,
  target: MediaTargetRef,
  captured: readonly NewMediaLinkRecord[],
): void {
  // Clear the current primary first: the partial unique index allows only one
  // primary link per target, so the captured primary cannot be written while
  // another row still holds the flag.
  for (const { link } of ctx.repo.listMediaLinksFor(target.targetType, target.targetId)) {
    if (link.primary === true) {
      ctx.repo.updateMediaLinkRow({ ...link, primary: false });
    }
  }
  for (const before of captured) {
    if (before.primary !== true) {
      continue;
    }
    const current = currentLink(ctx, before.mediaId, before.id);
    if (current === undefined || current.targetType !== target.targetType || current.targetId !== target.targetId) {
      continue;
    }
    ctx.repo.updateMediaLinkRow({ ...current, primary: true });
  }
}

export function attachMediaOp(link: NewMediaLinkRecord, primaryBefore?: NewMediaLinkRecord[]): Op {
  const stored = stampStoredRecord<MediaLinkRecord>(link);
  return {
    ...op(
      crypto.randomUUID(),
      'media.attach',
      (ctx) => ctx.repo.addMediaLink(stored.mediaId, stored),
      (ctx) => {
        const target = { targetType: stored.targetType, targetId: stored.targetId };
        const captured = primaryBefore ?? [];
        // The primary this attachment leaves behind: the new link when it is
        // primary (or the first link on an empty target), otherwise the
        // target's prior primary.
        const expectedPrimaryId =
          captured.length === 0
            ? stored.id
            : stored.primary === true
              ? stored.id
              : captured.find((before) => before.primary === true)?.id;
        const livePrimary = livePrimaryLink(ctx, target);
        const concurrentPrimary =
          captured.length > 0 && livePrimary !== undefined && livePrimary.id !== expectedPrimaryId;
        ctx.repo.removeMediaLink(stored.id);
        if (captured.length > 0 && !concurrentPrimary) {
          restorePrimaryFlags(ctx, target, captured);
        }
        ctx.repo.normalizePrimaryLink(target.targetType, target.targetId);
      },
    ),
    change: { targetType: 'media', targetId: stored.mediaId, kind: 'changed' },
    redoSafe: (ctx) => !mediaIdentityExists(ctx, stored.mediaId, stored.targetType, stored.targetId),
  };
}

type MediaPrimarySnapshot = {
  oldTarget: MediaLinkRecord[];
  newTarget: MediaLinkRecord[];
};

export function updateMediaLinkOp(
  before: MediaLinkRecord,
  after: MediaLinkRecord,
  primaryBefore?: MediaPrimarySnapshot,
): Op {
  const oldTarget = { targetType: before.targetType, targetId: before.targetId };
  const newTarget = { targetType: after.targetType, targetId: after.targetId };
  return {
    ...op(
      crypto.randomUUID(),
      'media.linkUpdate',
      (ctx) => ctx.repo.updateMediaLink(after),
      (ctx) => {
        if (primaryBefore === undefined) {
          const current = currentLink(ctx, before.mediaId, before.id);
          ctx.repo.updateMediaLink(
            current !== undefined && current.updatedAt !== after.updatedAt
              ? { ...before, updatedAt: current.updatedAt }
              : before,
          );
          return;
        }
        const remainingOld = primaryBefore.oldTarget.filter((link) => link.id !== before.id);
        const expectedOldPrimaryId =
          remainingOld.length === 0
            ? undefined
            : before.primary === true
              ? remainingOld[0]?.id
              : (primaryBefore.oldTarget.find((link) => link.id !== before.id && link.primary === true)?.id ??
                remainingOld[0]?.id);
        const expectedNewPrimaryId =
          after.primary === true
            ? after.id
            : (primaryBefore.newTarget.find((link) => link.primary === true)?.id ?? after.id);
        const liveOldPrimary = livePrimaryLink(ctx, oldTarget);
        const liveNewPrimary = livePrimaryLink(ctx, newTarget);
        const oldPrimarySafe = (liveOldPrimary?.id ?? undefined) === expectedOldPrimaryId;
        const newPrimarySafe = (liveNewPrimary?.id ?? undefined) === expectedNewPrimaryId;

        const current = currentLink(ctx, before.mediaId, before.id);
        if (current !== undefined) {
          // Move the row back without claiming primary first; the target
          // primary flags are restored below only when no concurrent writer
          // changed them.
          const restoredRow =
            current.updatedAt !== after.updatedAt ? { ...before, updatedAt: current.updatedAt } : before;
          ctx.repo.updateMediaLinkRow({ ...restoredRow, primary: false });
        }
        if (oldPrimarySafe && primaryBefore.oldTarget.length > 0) {
          restorePrimaryFlags(ctx, oldTarget, primaryBefore.oldTarget);
        }
        if (newPrimarySafe && primaryBefore.newTarget.length > 0) {
          restorePrimaryFlags(ctx, newTarget, primaryBefore.newTarget);
        }
        ctx.repo.normalizePrimaryLink(oldTarget.targetType, oldTarget.targetId);
        ctx.repo.normalizePrimaryLink(newTarget.targetType, newTarget.targetId);
      },
    ),
    change: { targetType: 'media', targetId: before.mediaId, kind: 'changed' },
    redoSafe: (ctx) => {
      const current = currentLink(ctx, before.mediaId, before.id);
      return current !== undefined && sameRecord(current, before);
    },
  };
}

/** Applies several link-row updates as one undo step and re-checks the primary invariant. */
export function updateMediaLinksOp(
  pairs: Array<{ before: NewRecord<MediaLinkRecord>; after: NewRecord<MediaLinkRecord> }>,
): Op {
  const first = pairs[0];
  const targets = new Map<string, MediaTargetRef>();
  for (const pair of pairs) {
    for (const link of [pair.before, pair.after]) {
      targets.set(targetKey(link.targetType, link.targetId), {
        targetType: link.targetType,
        targetId: link.targetId,
      });
    }
  }
  const primaryChangedTargets = new Set<string>();
  const expectedAfterPrimary = new Map<string, string | undefined>();
  for (const pair of pairs) {
    if (Boolean(pair.before.primary) === Boolean(pair.after.primary)) {
      continue;
    }
    const key = targetKey(pair.after.targetType, pair.after.targetId);
    primaryChangedTargets.add(key);
    if (pair.after.primary === true) {
      expectedAfterPrimary.set(key, pair.after.id);
    }
  }
  const writeRows = (
    ctx: MutationContext,
    rows: readonly NewRecord<MediaLinkRecord>[],
    managedPrimaries: ReadonlySet<string>,
  ): void => {
    // For a target whose primary this operation changes, clear the current
    // primary first so the partial unique index stays valid even transiently.
    for (const key of managedPrimaries) {
      const target = targets.get(key);
      if (target === undefined) {
        continue;
      }
      for (const { link } of ctx.repo.listMediaLinksFor(target.targetType, target.targetId)) {
        if (link.primary === true) {
          ctx.repo.updateMediaLinkRow({ ...link, primary: false });
        }
      }
    }
    // Other targets keep their current primary even when it is not among the
    // edited rows (for example a crop-only edit of a non-primary link).
    const resolvedRows = rows.map((row) => {
      const key = targetKey(row.targetType, row.targetId);
      if (managedPrimaries.has(key)) {
        return { ...row };
      }
      const current = currentLink(ctx, row.mediaId, row.id);
      return current === undefined ? { ...row } : { ...row, primary: current.primary };
    });
    for (const row of resolvedRows) {
      ctx.repo.updateMediaLinkRow({ ...row, primary: false });
    }
    for (const row of resolvedRows) {
      if (row.primary === true) {
        ctx.repo.updateMediaLinkRow(row);
      }
    }
  };
  const normalize = (ctx: MutationContext): void => {
    for (const target of targets.values()) {
      ctx.repo.normalizePrimaryLink(target.targetType, target.targetId);
    }
  };
  return {
    ...op(
      crypto.randomUUID(),
      'media.linkUpdate',
      (ctx) => {
        writeRows(
          ctx,
          pairs.map((pair) => pair.after),
          primaryChangedTargets,
        );
        normalize(ctx);
      },
      (ctx) => {
        // Restore only the fields this edit changed. A concurrent writer may
        // have edited another field (for example a sibling's crop) since the
        // capture, and that edit must survive the undo.
        const restoreManaged = new Set<string>();
        for (const key of primaryChangedTargets) {
          const target = targets.get(key);
          if (target === undefined) {
            continue;
          }
          const currentPrimary = livePrimaryLink(ctx, target);
          if ((currentPrimary?.id ?? undefined) === expectedAfterPrimary.get(key)) {
            restoreManaged.add(key);
          }
        }
        const restoredRows: NewRecord<MediaLinkRecord>[] = [];
        for (const { before, after } of pairs) {
          const current = currentLink(ctx, before.mediaId, before.id);
          // A concurrent move owns the row's primary state on its new target.
          if (
            current === undefined ||
            current.targetType !== before.targetType ||
            current.targetId !== before.targetId
          ) {
            continue;
          }
          const restored: NewRecord<MediaLinkRecord> = { ...current };
          if (JSON.stringify(before.crop) !== JSON.stringify(after.crop)) {
            restored.crop = before.crop;
          }
          if (Boolean(before.primary) !== Boolean(after.primary)) {
            const key = targetKey(before.targetType, before.targetId);
            if (restoreManaged.has(key)) {
              restored.primary = before.primary;
            }
          }
          // Do not roll back a timestamp written by a concurrent edit. Only
          // restore the pre-edit instant when the row still carries the
          // timestamp this op wrote.
          if (before.updatedAt !== after.updatedAt && current.updatedAt === after.updatedAt) {
            if (before.updatedAt === undefined) {
              delete restored.updatedAt;
            } else {
              restored.updatedAt = before.updatedAt;
            }
          }
          restoredRows.push(restored);
        }
        writeRows(ctx, restoredRows, restoreManaged);
        normalize(ctx);
      },
    ),
    ...(first === undefined
      ? {}
      : { change: { targetType: 'media', targetId: first.before.mediaId, kind: 'changed' } }),
    redoSafe: (ctx) =>
      pairs.every((pair) => {
        const current = currentLink(ctx, pair.before.mediaId, pair.before.id);
        return current !== undefined && sameRecord(current, pair.before);
      }),
  };
}

export function attachMediaLinksOp(links: NewMediaLinkRecord[]): Op {
  const now = Date.now();
  const stored = links.map((link) => stampStoredRecord<MediaLinkRecord>(link, undefined, now));
  return op(
    crypto.randomUUID(),
    'media.attach',
    (ctx) => {
      for (const link of stored) {
        ctx.repo.addMediaLink(link.mediaId, link);
      }
    },
    (ctx) => {
      for (const link of stored) {
        ctx.repo.removeMediaLink(link.id);
      }
    },
    stored[0] === undefined ? undefined : { targetType: 'media', targetId: stored[0].mediaId, kind: 'changed' },
    (ctx) => stored.every((link) => !mediaIdentityExists(ctx, link.mediaId, link.targetType, link.targetId)),
  );
}

export function detachMediaOp(link: NewMediaLinkRecord): Op {
  const stored = stampStoredRecord<MediaLinkRecord>(link);
  let linkBaseline = stored;
  return {
    ...op(
      crypto.randomUUID(),
      'media.detach',
      (ctx) => ctx.repo.removeMediaLink(stored.id),
      (ctx) => {
        if (
          attachmentTargetExists(ctx, stored.targetType, stored.targetId) &&
          !mediaIdentityExists(ctx, stored.mediaId, stored.targetType, stored.targetId)
        ) {
          ctx.repo.addMediaLink(stored.mediaId, stored);
        }
        linkBaseline = ctx.repo.getMedia(stored.mediaId)?.links?.find((entry) => entry.id === stored.id) ?? stored;
      },
    ),
    change: { targetType: 'media', targetId: stored.mediaId, kind: 'changed' },
    redoSafe(ctx) {
      const liveLink = ctx.repo.getMedia(stored.mediaId)?.links?.find((entry) => entry.id === stored.id);
      // The record staying linkless is a valid detached state; if the link
      // is back, redo may only remove the exact row undo restored.
      return liveLink === undefined || sameRecord(liveLink, linkBaseline);
    },
  };
}

// --- universal attachments ----------------------------------------------------

export function addContactOp(contact: NewRecord<ContactRecord>): Op {
  const stored = stampStoredRecord<ContactRecord>(contact);
  return op(
    crypto.randomUUID(),
    'contact.add',
    (ctx) => ctx.repo.insertContact(stored),
    (ctx) => ctx.repo.deleteContact(stored.id),
    { targetType: stored.targetType, targetId: stored.targetId, kind: 'changed' },
  );
}

export function deleteContactOp(contact: NewRecord<ContactRecord>): Op {
  const stored = stampStoredRecord<ContactRecord>(contact);
  return op(
    crypto.randomUUID(),
    'contact.delete',
    (ctx) => ctx.repo.deleteContact(stored.id),
    (ctx) => ctx.repo.insertContact(stored),
    { targetType: stored.targetType, targetId: stored.targetId, kind: 'changed' },
  );
}

/** Changes a contact's kind or value. */
export function updateContactOp(before: NewRecord<ContactRecord>, after: NewRecord<ContactRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'contact.update',
      (ctx) => ctx.repo.updateContact(after),
      (ctx) => ctx.repo.updateContact(before),
    ),
    change: { targetType: after.targetType, targetId: after.targetId, kind: 'changed' },
  };
}

// --- registries: repositories, addresses, fact types, header -----------------

export function addRepositoryOp(repository: NewRecord<RepositoryRecord>): Op {
  const stored = stampStoredRecord<RepositoryRecord>(repository);
  return {
    ...op(
      crypto.randomUUID(),
      'repository.add',
      (ctx) => ctx.repo.insertRepository(stored),
      (ctx) => ctx.repo.deleteRepository(stored.id),
    ),
    change: { targetType: 'repository', targetId: stored.id, kind: 'created' },
  };
}

export function updateRepositoryOp(before: NewRecord<RepositoryRecord>, after: NewRecord<RepositoryRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'repository.update',
      (ctx) => ctx.repo.updateRepository(after),
      (ctx) => ctx.repo.updateRepository(before),
    ),
    change: { targetType: 'repository', targetId: before.id, kind: 'changed' },
  };
}

/** Sources whose repository FK is cleared by the repository delete. */
export interface RepositoryConsumers {
  sources?: Array<{ id: string; repositoryId: string }>;
}

export function deleteRepositoryOp(
  repository: NewRecord<RepositoryRecord>,
  attachments: AttachmentsSnapshot,
  consumers: RepositoryConsumers = {},
): Op {
  const stored = stampStoredRecord<RepositoryRecord>(repository);
  let baselineSources = consumers.sources ?? [];
  let baselineAttachments = attachments;
  return {
    ...op(
      crypto.randomUUID(),
      'repository.delete',
      (ctx) => ctx.repo.deleteRepository(stored.id),
      (ctx) => {
        ctx.repo.insertRepository(stored);
        ctx.repo.restoreAttachments(attachments);
        for (const source of consumers.sources ?? []) {
          ctx.repo.setSourceRepository(source.id, source.repositoryId);
        }
        baselineSources = ctx.repo.listSourcesForRepository(stored.id);
        baselineAttachments = ctx.repo.listAttachmentsFor('repository', stored.id);
      },
    ),
    redoSafe(ctx) {
      const current = ctx.repo.getRepository(stored.id);
      if (current === undefined || !sameRecord(current, stored)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'repository', stored.id, baselineAttachments)) {
        return false;
      }
      const capturedSources = baselineSources.map((source) => source.id).sort();
      const liveSources = ctx.repo
        .listSourcesForRepository(stored.id)
        .map((source) => source.id)
        .sort();
      return JSON.stringify(capturedSources) === JSON.stringify(liveSources);
    },
    change: { targetType: 'repository', targetId: stored.id, kind: 'changed' },
  };
}

export function addAddressOp(address: NewRecord<AddressRecord>): Op {
  const stored = stampStoredRecord<AddressRecord>(address);
  return {
    ...op(
      crypto.randomUUID(),
      'address.add',
      (ctx) => ctx.repo.insertAddress(stored),
      (ctx) => ctx.repo.deleteAddress(stored.id),
    ),
    change: { targetType: 'address', targetId: stored.id, kind: 'created' },
  };
}

export function updateAddressOp(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'address.update',
      (ctx) => ctx.repo.updateAddress(after),
      (ctx) => ctx.repo.updateAddress(before),
    ),
    change: { targetType: 'address', targetId: before.id, kind: 'changed' },
    redoSafe(ctx) {
      const current = ctx.repo.getAddress(before.id);
      return current !== undefined && sameRecord(current, before);
    },
  };
}

export function deleteAddressOp(
  address: NewRecord<AddressRecord>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  consumers: {
    repositories?: NewRecord<RepositoryRecord>[];
    factIds?: string[];
  } = {},
): Op {
  const stored = stampStoredRecord<AddressRecord>(address);
  let baselineConsumers = {
    repositories: consumers.repositories ?? [],
    factIds: consumers.factIds ?? [],
  };
  let attachmentBaseline = attachments;
  const snapshotBaselines = (ctx: MutationContext): void => {
    baselineConsumers = {
      repositories: ctx.repo.listRepositories().filter((entry) => entry.addressId === stored.id),
      factIds: ctx.repo.listFactIdsForAddress(stored.id),
    };
    attachmentBaseline = ctx.repo.listAttachmentsFor('address', stored.id);
  };
  return {
    ...op(
      crypto.randomUUID(),
      'address.delete',
      (ctx) => ctx.repo.deleteAddress(stored.id),
      (ctx) => {
        ctx.repo.insertAddress(stored);
        ctx.repo.restoreAttachments(attachments);
        for (const repository of consumers.repositories ?? []) {
          ctx.repo.setRepositoryAddressId(repository.id, stored.id);
        }
        for (const factId of consumers.factIds ?? []) {
          ctx.repo.setFactAddressId(factId, stored.id);
        }
        snapshotBaselines(ctx);
      },
    ),
    refreshUndoBaseline: snapshotBaselines,
    change: { targetType: 'address', targetId: stored.id, kind: 'changed' },
    snapshots: [attachments],
    redoSafe(ctx) {
      const current = ctx.repo.getAddress(stored.id);
      if (current === undefined || !sameRecord(current, stored)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'address', stored.id, attachmentBaseline)) {
        return false;
      }
      const repositories = new Set(baselineConsumers.repositories.map((entry) => entry.id));
      const facts = new Set(baselineConsumers.factIds);
      const liveRepositories = ctx.repo
        .listRepositories()
        .filter((entry) => entry.addressId === stored.id)
        .map((entry) => entry.id)
        .sort();
      return (
        JSON.stringify(liveRepositories) === JSON.stringify([...repositories].sort()) &&
        JSON.stringify(ctx.repo.listFactIdsForAddress(stored.id).sort()) === JSON.stringify([...facts].sort())
      );
    },
  };
}
