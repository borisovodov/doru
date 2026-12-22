import type {
  CitationDetails,
  CitationRecord,
  ContactRecord,
  MediaLinkRecord,
  MediaRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  SourceRecord,
  TargetRef,
} from '@doru/domain';
import {
  invalidError,
  normalizeCitationInput,
  normalizeCitationQuality,
  normalizeContactInput,
  normalizeMediaInput,
  normalizeMediaLinkInput,
  normalizeMultilineText,
  normalizeNoteInput,
  normalizeSourceInput,
  normalizeTargetRefInput,
  normalizeText,
  notFoundError,
  stampNewRecord,
  stampRecordEdit,
  stampStoredRecord,
} from '@doru/domain';
import {
  addContactOp,
  addMediaOp,
  addNoteOp,
  addSourceOp,
  attachCitationOp,
  attachCitationsOp,
  attachMediaLinksOp,
  attachMediaOp,
  deleteContactOp,
  deleteMediaOp,
  deleteNoteOp,
  deleteSourceOp,
  detachCitationOp,
  detachMediaOp,
  updateCitationOp,
  updateContactOp,
  updateMediaLinkOp,
  updateMediaLinksOp,
  updateMediaOp,
  updateNoteOp,
  updateSourceOp,
} from '@doru/store/internal';
import {
  applyAfterCommit,
  assertMediaExists,
  assertRepositoryExists,
  assertSourceExists,
  assertTargetAllowed,
  assertTargetExists,
  historyState,
  sameRecordContent,
  type ServiceContext,
} from './context';

function normalizeCitationDetails(details: CitationDetails | undefined): CitationDetails {
  if (details === undefined) {
    return {};
  }
  const page = normalizeText(details.page, 'page');
  const text = normalizeMultilineText(details.text, 'text');
  const quality = normalizeCitationQuality(details.quality);
  return {
    ...(page !== undefined ? { page } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(quality !== undefined ? { quality: quality as CitationDetails['quality'] } : {}),
  };
}

// --- notes -------------------------------------------------------------------

export function addNote(ctx: ServiceContext, noteInput: NewRecord<NoteRecord>) {
  return applyAfterCommit(ctx, () => {
    const note = normalizeNoteInput(noteInput);
    assertTargetAllowed('note', note.targetType);
    assertTargetExists(ctx, note.targetType, note.targetId);
    const now = Date.now();
    return addNoteOp({ ...note, createdAt: now, updatedAt: now });
  });
}

/** Updates the note text; the owning target never changes. */
export function updateNote(ctx: ServiceContext, before: NewRecord<NoteRecord>, afterInput: NewRecord<NoteRecord>) {
  const stored = ctx.repo.getNote(before.id);
  if (stored === undefined) {
    return historyState(ctx);
  }
  return applyAfterCommit(ctx, () => {
    const normalized = normalizeNoteInput(afterInput);
    assertTargetAllowed('note', stored.targetType);
    assertTargetExists(ctx, stored.targetType, stored.targetId);
    const next: NoteRecord = {
      ...stored,
      text: normalized.text,
      createdAt: stored.createdAt,
      updatedAt: Date.now(),
    };
    if (sameRecordContent(stored, next)) {
      return undefined;
    }
    return updateNoteOp(stored, next);
  });
}

export function deleteNote(ctx: ServiceContext, note: NewRecord<NoteRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getNote(note.id);
    if (current === undefined) {
      return undefined;
    }
    return deleteNoteOp(current);
  });
}

// --- sources and citations ---------------------------------------------------

export function addSource(
  ctx: ServiceContext,
  sourceInput: NewRecord<SourceRecord>,
  targetType?: string,
  targetId?: string,
  details?: CitationDetails,
) {
  const source = normalizeSourceInput(sourceInput);
  const citationDetails = normalizeCitationDetails(details);
  if ((targetType === undefined) !== (targetId === undefined)) {
    throw invalidError('targetType', 'A citation needs both targetType and targetId.');
  }
  const normalizedTargetType = targetType === undefined ? undefined : normalizeText(targetType, 'targetType');
  const normalizedTargetId = targetId === undefined ? undefined : normalizeText(targetId, 'targetId');
  if ((normalizedTargetType === undefined) !== (normalizedTargetId === undefined)) {
    throw invalidError('targetType', 'A citation needs both targetType and targetId.');
  }
  return applyAfterCommit(ctx, () => {
    if (source.repositoryId !== undefined) {
      assertRepositoryExists(ctx, source.repositoryId);
    }
    let citation: CitationRecord | undefined;
    if (normalizedTargetType !== undefined && normalizedTargetId !== undefined) {
      assertTargetAllowed('citation', normalizedTargetType);
      assertTargetExists(ctx, normalizedTargetType, normalizedTargetId);
      const now = Date.now();
      citation = {
        id: crypto.randomUUID(),
        sourceId: source.id,
        targetType: normalizedTargetType,
        targetId: normalizedTargetId,
        ...(citationDetails.page !== undefined ? { page: citationDetails.page } : {}),
        ...(citationDetails.text !== undefined ? { text: citationDetails.text } : {}),
        ...(citationDetails.quality !== undefined ? { quality: citationDetails.quality } : {}),
        createdAt: now,
        updatedAt: now,
      };
    }
    const now = Date.now();
    return addSourceOp({ ...source, createdAt: now, updatedAt: now }, citation);
  });
}

export function updateSource(
  ctx: ServiceContext,
  beforeInput: NewRecord<SourceRecord>,
  afterInput: NewRecord<SourceRecord>,
) {
  const before = normalizeSourceInput(beforeInput);
  const after = normalizeSourceInput(afterInput);
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getSource(before.id) ?? stampStoredRecord<SourceRecord>(before);
    // Merge only the fields this caller changed. A relation-only edit from
    // the repository tab must not write stale title/author values over a
    // concurrent source edit.
    const merged: SourceRecord = { ...current };
    const keys = new Set<keyof SourceRecord>([
      ...(Object.keys(before) as Array<keyof SourceRecord>),
      ...(Object.keys(after) as Array<keyof SourceRecord>),
    ]);
    for (const key of keys) {
      if (key === 'id' || key === 'createdAt' || key === 'updatedAt') {
        continue;
      }
      if (JSON.stringify(after[key]) !== JSON.stringify(before[key])) {
        if (after[key] === undefined) {
          Reflect.deleteProperty(merged, key);
        } else {
          (merged as unknown as Record<string, unknown>)[key] = after[key];
        }
      }
    }
    const normalized = normalizeSourceInput(merged);
    if (normalized.repositoryId !== undefined) {
      assertRepositoryExists(ctx, normalized.repositoryId);
    }
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updateSourceOp(current, stampRecordEdit(current, normalized, Date.now()));
  });
}

export function deleteSource(ctx: ServiceContext, source: NewRecord<SourceRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getSource(source.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('source', current.id);
    const citations = ctx.repo.listAllCitations().filter((citation) => citation.sourceId === current.id);
    const citationAttachments = citations.map((citation) => ({
      targetType: 'citation',
      targetId: citation.id,
      attachments: ctx.repo.listAttachmentsFor('citation', citation.id),
    }));
    return deleteSourceOp(current, attachments, citations, citationAttachments);
  });
}

export function attachSource(
  ctx: ServiceContext,
  sourceIdInput: string,
  targetTypeInput: string,
  targetIdInput: string,
  details?: CitationDetails,
) {
  const sourceId = normalizeText(sourceIdInput, 'sourceId');
  const targetType = normalizeText(targetTypeInput, 'targetType');
  const targetId = normalizeText(targetIdInput, 'targetId');
  const citationDetails = normalizeCitationDetails(details);
  return applyAfterCommit(ctx, () => {
    if (sourceId === undefined) {
      throw invalidError('sourceId', 'A citation needs a source.');
    }
    if (targetType === undefined || targetId === undefined) {
      throw invalidError('targetType', 'A citation needs both targetType and targetId.');
    }
    assertSourceExists(ctx, sourceId);
    assertTargetAllowed('citation', targetType);
    assertTargetExists(ctx, targetType, targetId);
    const now = Date.now();
    const citation: CitationRecord = {
      id: crypto.randomUUID(),
      sourceId,
      targetType,
      targetId,
      ...(citationDetails.page !== undefined ? { page: citationDetails.page } : {}),
      ...(citationDetails.text !== undefined ? { text: citationDetails.text } : {}),
      ...(citationDetails.quality !== undefined ? { quality: citationDetails.quality } : {}),
      createdAt: now,
      updatedAt: now,
    };
    return attachCitationOp(citation);
  });
}

/** Attaches one source to several targets with a separate citation per target. */
export function attachSourceToTargets(ctx: ServiceContext, sourceIdInput: string, targetsInput: readonly TargetRef[]) {
  const sourceId = normalizeText(sourceIdInput, 'sourceId');
  const targets = targetsInput.map((target) => normalizeTargetRefInput(target));
  return applyAfterCommit(ctx, () => {
    if (sourceId === undefined) {
      throw invalidError('sourceId', 'A citation needs a source.');
    }
    assertSourceExists(ctx, sourceId);
    const seen = new Set<string>();
    const citations: CitationRecord[] = [];
    const now = Date.now();
    for (const target of targets) {
      assertTargetAllowed('citation', target.targetType);
      assertTargetExists(ctx, target.targetType, target.targetId);
      const key = `${target.targetType}\u0000${target.targetId}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      citations.push({
        id: crypto.randomUUID(),
        sourceId,
        targetType: target.targetType,
        targetId: target.targetId,
        createdAt: now,
        updatedAt: now,
      });
    }
    return citations.length === 0 ? undefined : attachCitationsOp(citations);
  });
}

export function updateCitation(
  ctx: ServiceContext,
  before: NewRecord<CitationRecord>,
  afterInput: NewRecord<CitationRecord>,
) {
  return applyAfterCommit(ctx, () => {
    const after = normalizeCitationInput(afterInput);
    assertSourceExists(ctx, after.sourceId);
    assertTargetAllowed('citation', after.targetType);
    assertTargetExists(ctx, after.targetType, after.targetId);
    const current = ctx.repo.getCitation(before.id) ?? stampStoredRecord<CitationRecord>(before);
    const normalized: CitationRecord = {
      ...after,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updateCitationOp(current, stampRecordEdit(current, normalized, Date.now()));
  });
}

export function detachCitation(ctx: ServiceContext, citationId: string) {
  return applyAfterCommit(ctx, () => {
    const citation = ctx.repo.getCitation(citationId);
    if (!citation) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('citation', citation.id);
    return detachCitationOp(citation, attachments);
  });
}

// --- media -------------------------------------------------------------------

function assertMediaTargetPair(
  ctx: ServiceContext,
  targetType: string | undefined,
  targetId: string | undefined,
): void {
  if ((targetType === undefined) !== (targetId === undefined)) {
    throw invalidError('targetType', 'A media target needs both targetType and targetId.');
  }
  if (targetType !== undefined && targetId !== undefined) {
    assertTargetAllowed('mediaLink', targetType);
    assertTargetExists(ctx, targetType, targetId);
  }
}

export function addMedia(ctx: ServiceContext, mediaInput: NewMediaRecord) {
  const media = normalizeMediaInput(mediaInput);
  return applyAfterCommit(ctx, () => {
    assertMediaTargetPair(ctx, media.targetType, media.targetId);
    for (const link of media.links ?? []) {
      assertTargetAllowed('mediaLink', link.targetType);
      assertTargetExists(ctx, link.targetType, link.targetId);
    }
    const now = Date.now();
    const stamped: NewMediaRecord = { ...media, createdAt: now, updatedAt: now };
    const seenTargets = new Set<string>();
    const links = media.links
      ?.filter((link) => {
        const key = `${link.targetType}\u0000${link.targetId}`;
        if (seenTargets.has(key)) {
          return false;
        }
        seenTargets.add(key);
        return true;
      })
      .map((link) => ({ ...link, createdAt: now, updatedAt: now }));
    return addMediaOp(links === undefined ? stamped : { ...stamped, links });
  });
}

export function updateMedia(ctx: ServiceContext, beforeInput: NewMediaRecord, afterInput: NewMediaRecord) {
  return applyAfterCommit(ctx, () => {
    const now = Date.now();
    const current =
      ctx.repo.getMedia(beforeInput.id) ??
      stampStoredRecord<MediaRecord>(beforeInput as unknown as NewRecord<MediaRecord>);
    // The path is immutable on update; only title and date are editable.
    // Ignore every other field of the draft and validate the final record
    // (including its stored path and links) through the domain normalizer.
    const merged: MediaRecord = { ...current };
    if (JSON.stringify(afterInput.title) !== JSON.stringify(beforeInput.title)) {
      merged.title = afterInput.title;
    }
    if (JSON.stringify(afterInput.date) !== JSON.stringify(beforeInput.date)) {
      merged.date = afterInput.date;
    }
    const validated = normalizeMediaInput(merged);
    // Keep the stored links and their timestamps intact: updateMedia only
    // changes the media row, and the normalizer returns link drafts without
    // operational timestamps.
    const next: MediaRecord = { ...current };
    if (validated.title === undefined) {
      delete next.title;
    } else {
      next.title = validated.title;
    }
    next.path = validated.path;
    if (validated.date === undefined) {
      delete next.date;
    } else {
      next.date = validated.date;
    }
    if (sameRecordContent(current, next)) {
      return undefined;
    }
    return updateMediaOp(current, { ...next, createdAt: current.createdAt, updatedAt: now });
  });
}

export function deleteMedia(ctx: ServiceContext, media: NewMediaRecord) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getMedia(media.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('media', current.id);
    return deleteMediaOp(current, attachments);
  });
}

export function attachMedia(ctx: ServiceContext, linkInput: NewMediaLinkRecord) {
  const link = normalizeMediaLinkInput(linkInput);
  return applyAfterCommit(ctx, () => {
    assertTargetAllowed('mediaLink', link.targetType);
    assertTargetExists(ctx, link.targetType, link.targetId);
    assertMediaExists(ctx, link.mediaId);
    const media = ctx.repo.getMedia(link.mediaId);
    if (
      media?.links?.some((existing) => existing.targetType === link.targetType && existing.targetId === link.targetId)
    ) {
      return undefined;
    }
    const primaryBefore = ctx.repo.listMediaLinksFor(link.targetType, link.targetId).map((entry) => entry.link);
    const now = Date.now();
    return attachMediaOp(stampNewRecord(link, now), primaryBefore);
  });
}

/** Attaches one media record to several targets in a single undo step. */
export function attachMediaToTargets(ctx: ServiceContext, mediaIdInput: string, targetsInput: readonly TargetRef[]) {
  const mediaId = normalizeText(mediaIdInput, 'mediaId');
  const targets = targetsInput.map((target) => normalizeTargetRefInput(target));
  return applyAfterCommit(ctx, () => {
    if (mediaId === undefined) {
      throw invalidError('mediaId', 'A media record is required.');
    }
    const media = ctx.repo.getMedia(mediaId);
    if (media === undefined) {
      throw notFoundError('mediaId', `media ${mediaId} no longer exists`, { mediaId });
    }
    for (const target of targets) {
      assertTargetAllowed('mediaLink', target.targetType);
      assertTargetExists(ctx, target.targetType, target.targetId);
    }
    const existing = new Set(media.links?.map((link) => `${link.targetType}\u0000${link.targetId}`) ?? []);
    const links: MediaLinkRecord[] = [];
    const now = Date.now();
    for (const target of targets) {
      const key = `${target.targetType}\u0000${target.targetId}`;
      if (existing.has(key)) {
        continue;
      }
      existing.add(key);
      links.push({
        id: crypto.randomUUID(),
        mediaId,
        targetType: target.targetType,
        targetId: target.targetId,
        createdAt: now,
        updatedAt: now,
      });
    }
    return links.length === 0 ? undefined : attachMediaLinksOp(links);
  });
}

export function updateMediaLink(
  ctx: ServiceContext,
  beforeInput: NewRecord<MediaLinkRecord>,
  afterInput: NewRecord<MediaLinkRecord>,
) {
  const after = normalizeMediaLinkInput(afterInput);
  return applyAfterCommit(ctx, () => {
    assertTargetAllowed('mediaLink', after.targetType);
    assertTargetExists(ctx, after.targetType, after.targetId);
    const media = ctx.repo.getMedia(beforeInput.mediaId);
    const stored = media?.links?.find((link) => link.id === beforeInput.id);
    if (stored === undefined) {
      return undefined;
    }
    const desired: NewRecord<MediaLinkRecord> = { ...after, id: stored.id, mediaId: stored.mediaId };
    if (
      (stored.targetType !== desired.targetType || stored.targetId !== desired.targetId) &&
      (media?.links ?? []).some(
        (link) => link.id !== stored.id && link.targetType === desired.targetType && link.targetId === desired.targetId,
      )
    ) {
      return undefined;
    }
    if (
      stored.targetType === desired.targetType &&
      stored.targetId === desired.targetId &&
      JSON.stringify(stored.crop) === JSON.stringify(desired.crop) &&
      Boolean(stored.primary) === Boolean(desired.primary)
    ) {
      return undefined;
    }
    const stamped = stampRecordEdit(stored, desired, Date.now());
    if (stored.targetType !== stamped.targetType || stored.targetId !== stamped.targetId) {
      return updateMediaLinkOp(stored, stamped, {
        oldTarget: ctx.repo.listMediaLinksFor(stored.targetType, stored.targetId).map((entry) => entry.link),
        newTarget: ctx.repo.listMediaLinksFor(stamped.targetType, stamped.targetId).map((entry) => entry.link),
      });
    }
    const currentLinks = ctx.repo.listMediaLinksFor(stored.targetType, stored.targetId).map((entry) => entry.link);
    const nextLinks = currentLinks.map((link) => (link.id === stored.id ? { ...stamped } : { ...link }));
    if (desired.primary === true) {
      for (const link of nextLinks) {
        link.primary = link.id === stored.id ? true : false;
      }
    } else {
      const primary = nextLinks.find((link) => link.primary === true);
      if (primary === undefined) {
        const first = nextLinks[0];
        if (first !== undefined) {
          first.primary = true;
        }
      } else {
        for (const link of nextLinks) {
          if (link.id !== primary.id) {
            link.primary = false;
          }
        }
      }
    }
    const nextById = new Map(nextLinks.map((link) => [link.id, link]));
    const pairs = currentLinks.flatMap((link) => {
      const next = nextById.get(link.id);
      return next === undefined || JSON.stringify(next) === JSON.stringify(link) ? [] : [{ before: link, after: next }];
    });
    return pairs.length === 0 ? undefined : updateMediaLinksOp(pairs);
  });
}

export function detachMedia(ctx: ServiceContext, link: NewRecord<MediaLinkRecord>) {
  return applyAfterCommit(ctx, () => {
    const media = ctx.repo.getMedia(link.mediaId);
    const stored = media?.links?.find((entry) => entry.id === link.id);
    if (media === undefined || stored === undefined) {
      return undefined;
    }
    return detachMediaOp(stored);
  });
}

// --- contacts ----------------------------------------------------------------

export function addContact(ctx: ServiceContext, contactInput: NewRecord<ContactRecord>) {
  return applyAfterCommit(ctx, () => {
    const contact = normalizeContactInput(contactInput);
    assertTargetAllowed('contact', contact.targetType);
    assertTargetExists(ctx, contact.targetType, contact.targetId);
    const now = Date.now();
    return addContactOp({ ...contact, createdAt: now, updatedAt: now });
  });
}

export function deleteContact(ctx: ServiceContext, contact: NewRecord<ContactRecord>) {
  const current =
    ctx.repo.listAllContacts().find((entry) => entry.id === contact.id) ?? stampStoredRecord<ContactRecord>(contact);
  return applyAfterCommit(ctx, () => deleteContactOp(current));
}

export function updateContact(
  ctx: ServiceContext,
  before: NewRecord<ContactRecord>,
  afterInput: NewRecord<ContactRecord>,
) {
  return applyAfterCommit(ctx, () => {
    const after = normalizeContactInput(afterInput);
    assertTargetAllowed('contact', after.targetType);
    assertTargetExists(ctx, after.targetType, after.targetId);
    const current =
      ctx.repo.listAllContacts().find((entry) => entry.id === before.id) ?? stampStoredRecord<ContactRecord>(before);
    const normalized: ContactRecord = {
      ...after,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updateContactOp(current, stampRecordEdit(current, normalized, Date.now()));
  });
}
