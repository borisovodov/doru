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
import { emptyAttachments } from '@doru/domain';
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
  return {
    ...op(
      crypto.randomUUID(),
      'note.write',
      (ctx) => ctx.repo.insertNote(note),
      (ctx) => ctx.repo.deleteNote(note.id),
    ),
    change: { targetType: note.targetType, targetId: note.targetId, kind: 'changed' },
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
  return op(
    crypto.randomUUID(),
    'note.delete',
    (ctx) => ctx.repo.deleteNote(note.id),
    (ctx) => ctx.repo.insertNote(note),
    { targetType: note.targetType, targetId: note.targetId, kind: 'changed' },
    (ctx) => ctx.repo.getNote(note.id) !== undefined && sameRecord(ctx.repo.getNote(note.id), note),
  );
}

// --- sources -----------------------------------------------------------------

export function addSourceOp(source: NewRecord<SourceRecord>, citation?: NewRecord<CitationRecord>): Op {
  // A source-creation op always creates the citation for the new source; bind
  // it here so a copied citation cannot leave a row owned by another source.
  return addSourceWithCitationsOp(source, citation === undefined ? [] : [{ ...citation, sourceId: source.id }]);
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
  // The inverse may sanitize a vanished place; redo compares against what
  // was actually persisted, not against the original snapshot.
  let baseline = source;
  let attachmentBaseline = attachments;
  let baselineCitations = citations;
  let baselineCitationAttachments = citationAttachments;
  return op(
    crypto.randomUUID(),
    'source.delete',
    (ctx) => ctx.repo.deleteSource(source.id),
    (ctx) => {
      restoreSource(ctx, source);
      baseline = ctx.repo.getSource(source.id) ?? source;
      ctx.repo.restoreAttachments(attachments);
      // Citations of the source cascade with the source row (FK) and are
      // not part of the attachment snapshot (that one is keyed by target):
      // re-insert them explicitly so one undo restores everything.
      for (const citation of citations) {
        if (ctx.repo.getCitation(citation.id) === undefined) {
          restoreCitation(ctx, citation);
        }
      }
      for (const nested of citationAttachments) {
        if (ctx.repo.getCitation(nested.targetId) !== undefined) {
          ctx.repo.restoreAttachments(nested.attachments);
        }
      }
      attachmentBaseline = ctx.repo.listAttachmentsFor('source', source.id);
      baselineCitations = ctx.repo.listAllCitations().filter((citation) => citation.sourceId === source.id);
      baselineCitationAttachments = baselineCitations.map((citation) => ({
        targetType: 'citation',
        targetId: citation.id,
        attachments: ctx.repo.listAttachmentsFor('citation', citation.id),
      }));
    },
    { targetType: 'source', targetId: source.id, kind: 'changed' },
    (ctx) => {
      if (ctx.repo.getSource(source.id) === undefined || !sameRecord(ctx.repo.getSource(source.id), baseline)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'source', source.id, attachmentBaseline)) {
        return false;
      }
      const capturedCitations = baselineCitations.map((citation) => JSON.stringify(citation)).sort();
      const liveCitations = ctx.repo
        .listAllCitations()
        .filter((citation) => citation.sourceId === source.id)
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
  return op(
    crypto.randomUUID(),
    'citation.attach',
    (ctx) => {
      for (const citation of citations) {
        ctx.repo.insertCitation(citation);
      }
    },
    (ctx) => {
      for (const citation of citations) {
        ctx.repo.deleteCitation(citation.id);
      }
    },
    citations[0] === undefined
      ? undefined
      : { targetType: citations[0].targetType, targetId: citations[0].targetId, kind: 'created' },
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
  return op(
    crypto.randomUUID(),
    'citation.detach',
    (ctx) => ctx.repo.deleteCitation(citation.id),
    (ctx) => {
      if (restoreCitation(ctx, citation)) {
        ctx.repo.restoreAttachments(attachments);
      }
    },
    { targetType: citation.targetType, targetId: citation.targetId, kind: 'changed' },
    (ctx) =>
      ctx.repo.getCitation(citation.id) !== undefined &&
      sameRecord(ctx.repo.getCitation(citation.id), citation) &&
      attachmentsMatch(ctx, 'citation', citation.id, attachments),
  );
}

// --- media -------------------------------------------------------------------

function mediaIdentityExists(ctx: MutationContext, mediaId: string, targetType: string, targetId: string): boolean {
  return (ctx.repo.getMedia(mediaId)?.links ?? []).some(
    (existing) => existing.targetType === targetType && existing.targetId === targetId,
  );
}

export function attachMediaOp(link: NewMediaLinkRecord, primaryBefore?: NewMediaLinkRecord[]): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'media.attach',
      (ctx) => ctx.repo.addMediaLink(link.mediaId, link),
      (ctx) => {
        ctx.repo.removeMediaLink(link.id);
        // Restore only the primary flags this attachment cleared. A concurrent
        // writer may have changed a sibling's crop or target since the capture,
        // so keep those current fields instead of writing the whole row back.
        restorePrimaryFlags(ctx, primaryBefore ?? []);
        const targets = new Map<string, { targetType: string; targetId: string }>();
        for (const before of primaryBefore ?? []) {
          targets.set(`${before.targetType}\u0000${before.targetId}`, {
            targetType: before.targetType,
            targetId: before.targetId,
          });
        }
        for (const target of targets.values()) {
          ctx.repo.normalizePrimaryLink(target.targetType, target.targetId);
        }
      },
    ),
    change: { targetType: 'media', targetId: link.mediaId, kind: 'changed' },
    redoSafe: (ctx) => !mediaIdentityExists(ctx, link.mediaId, link.targetType, link.targetId),
  };
}

type MediaPrimarySnapshot = {
  oldTarget: MediaLinkRecord[];
  newTarget: MediaLinkRecord[];
};

function restorePrimaryFlags(ctx: MutationContext, links: readonly NewMediaLinkRecord[]): void {
  const restorable = links.flatMap((before) => {
    const current = ctx.repo.getMedia(before.mediaId)?.links?.find((link) => link.id === before.id);
    if (current === undefined || current.targetType !== before.targetType || current.targetId !== before.targetId) {
      return [];
    }
    return [{ current, before }];
  });
  // Clear every current primary on the affected targets, including links a
  // concurrent writer made primary; then restore the captured ones. The
  // partial unique index forbids two primary rows for one target even
  // transiently.
  const targets = new Map<string, { targetType: string; targetId: string }>();
  for (const { before } of restorable) {
    targets.set(`${before.targetType}\u0000${before.targetId}`, {
      targetType: before.targetType,
      targetId: before.targetId,
    });
  }
  for (const target of targets.values()) {
    for (const { link } of ctx.repo.listMediaLinksFor(target.targetType, target.targetId)) {
      if (link.primary === true) {
        ctx.repo.updateMediaLinkRow({ ...link, primary: false });
      }
    }
  }
  for (const { current, before } of restorable) {
    if (before.primary === true) {
      ctx.repo.updateMediaLinkRow({ ...current, primary: true });
    }
  }
}

export function updateMediaLinkOp(
  before: MediaLinkRecord,
  after: MediaLinkRecord,
  primaryBefore?: MediaPrimarySnapshot,
): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'media.linkUpdate',
      (ctx) => ctx.repo.updateMediaLink(after),
      (ctx) => {
        const current = ctx.repo.getMedia(before.mediaId)?.links?.find((link) => link.id === before.id);
        ctx.repo.updateMediaLink(
          current !== undefined && current.updatedAt !== after.updatedAt
            ? { ...before, updatedAt: current.updatedAt }
            : before,
        );
        if (primaryBefore === undefined) {
          return;
        }
        restorePrimaryFlags(ctx, primaryBefore.oldTarget);
        restorePrimaryFlags(ctx, primaryBefore.newTarget);
        const targets = new Map<string, { targetType: string; targetId: string }>();
        for (const link of [...primaryBefore.oldTarget, ...primaryBefore.newTarget]) {
          targets.set(`${link.targetType}\u0000${link.targetId}`, {
            targetType: link.targetType,
            targetId: link.targetId,
          });
        }
        for (const target of targets.values()) {
          ctx.repo.normalizePrimaryLink(target.targetType, target.targetId);
        }
      },
    ),
    change: { targetType: 'media', targetId: before.mediaId, kind: 'changed' },
    redoSafe: (ctx) => {
      const current = ctx.repo.getMedia(before.mediaId)?.links?.find((link) => link.id === before.id);
      return current !== undefined && sameRecord(current, before);
    },
  };
}

/** Applies several link-row updates as one undo step and re-checks the primary invariant. */
export function updateMediaLinksOp(
  pairs: Array<{ before: NewRecord<MediaLinkRecord>; after: NewRecord<MediaLinkRecord> }>,
): Op {
  const first = pairs[0];
  const targets = new Map<string, { targetType: string; targetId: string }>();
  for (const pair of pairs) {
    for (const link of [pair.before, pair.after]) {
      targets.set(`${link.targetType}\u0000${link.targetId}`, {
        targetType: link.targetType,
        targetId: link.targetId,
      });
    }
  }
  const writeRows = (ctx: MutationContext, rows: readonly NewRecord<MediaLinkRecord>[]): void => {
    // Clear every current primary on the affected targets first, including
    // links a concurrent writer made primary, then write non-primary states
    // and the captured primaries. This keeps the partial unique index
    // satisfied even transiently.
    for (const target of targets.values()) {
      for (const { link } of ctx.repo.listMediaLinksFor(target.targetType, target.targetId)) {
        if (link.primary === true) {
          ctx.repo.updateMediaLinkRow({ ...link, primary: false });
        }
      }
    }
    for (const row of rows) {
      ctx.repo.updateMediaLinkRow({ ...row, primary: false });
    }
    for (const row of rows) {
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
        );
        normalize(ctx);
      },
      (ctx) => {
        // Restore only the fields this edit changed. A concurrent writer may
        // have edited another field (for example a sibling's crop) since the
        // capture, and that edit must survive the undo.
        const restoredRows: NewRecord<MediaLinkRecord>[] = [];
        for (const { before, after } of pairs) {
          const current = ctx.repo.getMedia(before.mediaId)?.links?.find((link) => link.id === before.id);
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
          if (before.primary !== after.primary) {
            restored.primary = before.primary;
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
        writeRows(ctx, restoredRows);
        normalize(ctx);
      },
    ),
    ...(first === undefined
      ? {}
      : { change: { targetType: 'media', targetId: first.before.mediaId, kind: 'changed' } }),
    redoSafe: (ctx) =>
      pairs.every((pair) => {
        const current = ctx.repo.getMedia(pair.before.mediaId)?.links?.find((link) => link.id === pair.before.id);
        return current !== undefined && sameRecord(current, pair.before);
      }),
  };
}

export function attachMediaLinksOp(links: NewMediaLinkRecord[]): Op {
  return op(
    crypto.randomUUID(),
    'media.attach',
    (ctx) => {
      for (const link of links) {
        ctx.repo.addMediaLink(link.mediaId, link);
      }
    },
    (ctx) => {
      for (const link of links) {
        ctx.repo.removeMediaLink(link.id);
      }
    },
    links[0] === undefined ? undefined : { targetType: 'media', targetId: links[0].mediaId, kind: 'changed' },
    (ctx) => links.every((link) => !mediaIdentityExists(ctx, link.mediaId, link.targetType, link.targetId)),
  );
}

export function detachMediaOp(link: NewMediaLinkRecord): Op {
  let linkBaseline = link;
  return {
    ...op(
      crypto.randomUUID(),
      'media.detach',
      (ctx) => ctx.repo.removeMediaLink(link.id),
      (ctx) => {
        if (
          attachmentTargetExists(ctx, link.targetType, link.targetId) &&
          !mediaIdentityExists(ctx, link.mediaId, link.targetType, link.targetId)
        ) {
          ctx.repo.addMediaLink(link.mediaId, link);
        }
        linkBaseline = ctx.repo.getMedia(link.mediaId)?.links?.find((entry) => entry.id === link.id) ?? link;
      },
    ),
    change: { targetType: 'media', targetId: link.mediaId, kind: 'changed' },
    redoSafe(ctx) {
      const liveLink = ctx.repo.getMedia(link.mediaId)?.links?.find((entry) => entry.id === link.id);
      // The record staying linkless is a valid detached state; if the link
      // is back, redo may only remove the exact row undo restored.
      return liveLink === undefined || sameRecord(liveLink, linkBaseline);
    },
  };
}

// --- universal attachments ----------------------------------------------------

export function addContactOp(contact: NewRecord<ContactRecord>): Op {
  return op(
    crypto.randomUUID(),
    'contact.add',
    (ctx) => ctx.repo.insertContact(contact),
    (ctx) => ctx.repo.deleteContact(contact.id),
    { targetType: contact.targetType, targetId: contact.targetId, kind: 'changed' },
  );
}

export function deleteContactOp(contact: NewRecord<ContactRecord>): Op {
  return op(
    crypto.randomUUID(),
    'contact.delete',
    (ctx) => ctx.repo.deleteContact(contact.id),
    (ctx) => ctx.repo.insertContact(contact),
    { targetType: contact.targetType, targetId: contact.targetId, kind: 'changed' },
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
  return {
    ...op(
      crypto.randomUUID(),
      'repository.add',
      (ctx) => ctx.repo.insertRepository(repository),
      (ctx) => ctx.repo.deleteRepository(repository.id),
    ),
    change: { targetType: 'repository', targetId: repository.id, kind: 'created' },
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
  let baselineSources = consumers.sources ?? [];
  let baselineAttachments = attachments;
  return {
    ...op(
      crypto.randomUUID(),
      'repository.delete',
      (ctx) => ctx.repo.deleteRepository(repository.id),
      (ctx) => {
        ctx.repo.insertRepository(repository);
        ctx.repo.restoreAttachments(attachments);
        for (const source of consumers.sources ?? []) {
          ctx.repo.setSourceRepository(source.id, source.repositoryId);
        }
        baselineSources = ctx.repo.listSourcesForRepository(repository.id);
        baselineAttachments = ctx.repo.listAttachmentsFor('repository', repository.id);
      },
    ),
    redoSafe(ctx) {
      const current = ctx.repo.getRepository(repository.id);
      if (current === undefined || !sameRecord(current, repository)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'repository', repository.id, baselineAttachments)) {
        return false;
      }
      const capturedSources = baselineSources.map((source) => source.id).sort();
      const liveSources = ctx.repo
        .listSourcesForRepository(repository.id)
        .map((source) => source.id)
        .sort();
      return JSON.stringify(capturedSources) === JSON.stringify(liveSources);
    },
    change: { targetType: 'repository', targetId: repository.id, kind: 'changed' },
  };
}

export function addAddressOp(address: NewRecord<AddressRecord>): Op {
  return {
    ...op(
      crypto.randomUUID(),
      'address.add',
      (ctx) => ctx.repo.insertAddress(address),
      (ctx) => ctx.repo.deleteAddress(address.id),
    ),
    change: { targetType: 'address', targetId: address.id, kind: 'created' },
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
  let baselineConsumers = {
    repositories: consumers.repositories ?? [],
    factIds: consumers.factIds ?? [],
  };
  let attachmentBaseline = attachments;
  const snapshotBaselines = (ctx: MutationContext): void => {
    baselineConsumers = {
      repositories: ctx.repo.listRepositories().filter((entry) => entry.addressId === address.id),
      factIds: ctx.repo.listFactIdsForAddress(address.id),
    };
    attachmentBaseline = ctx.repo.listAttachmentsFor('address', address.id);
  };
  return {
    ...op(
      crypto.randomUUID(),
      'address.delete',
      (ctx) => ctx.repo.deleteAddress(address.id),
      (ctx) => {
        ctx.repo.insertAddress(address);
        ctx.repo.restoreAttachments(attachments);
        for (const repository of consumers.repositories ?? []) {
          ctx.repo.setRepositoryAddressId(repository.id, address.id);
        }
        for (const factId of consumers.factIds ?? []) {
          ctx.repo.setFactAddressId(factId, address.id);
        }
        snapshotBaselines(ctx);
      },
    ),
    refreshUndoBaseline: snapshotBaselines,
    change: { targetType: 'address', targetId: address.id, kind: 'changed' },
    snapshots: [attachments],
    redoSafe(ctx) {
      const current = ctx.repo.getAddress(address.id);
      if (current === undefined || !sameRecord(current, address)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'address', address.id, attachmentBaseline)) {
        return false;
      }
      const repositories = new Set(baselineConsumers.repositories.map((entry) => entry.id));
      const facts = new Set(baselineConsumers.factIds);
      const liveRepositories = ctx.repo
        .listRepositories()
        .filter((entry) => entry.addressId === address.id)
        .map((entry) => entry.id)
        .sort();
      return (
        JSON.stringify(liveRepositories) === JSON.stringify([...repositories].sort()) &&
        JSON.stringify(ctx.repo.listFactIdsForAddress(address.id).sort()) === JSON.stringify([...facts].sort())
      );
    },
  };
}
