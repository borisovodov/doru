import type { CitationDetails, CitationQuality, SourceRecord } from '@doru/domain';
import { normalizeText } from '../present';
import type { Handler } from './types';

function assertExistingTarget(
  service: { targetExists(type: string, id: string): boolean },
  targetType: string,
  targetId: string,
): void {
  if (!service.targetExists(targetType, targetId)) {
    throw new Error(`Target not found: ${targetType} ${targetId}`);
  }
}

export const sourcesAdd: Handler<'sources_add'> = (service, args) => {
  const title = normalizeText(args.title);
  if (title === undefined) {
    throw new Error('sources_add requires a non-empty "title"');
  }
  const targetId = normalizeText(args.targetId);
  if ((args.targetType !== undefined) !== (targetId !== undefined)) {
    throw new Error('sources_add requires "targetType" and "targetId" together');
  }
  const details: CitationDetails = {
    ...(normalizeText(args.page) !== undefined ? { page: normalizeText(args.page) } : {}),
    ...(normalizeText(args.text) !== undefined ? { text: normalizeText(args.text) } : {}),
    ...(args.quality !== undefined ? { quality: args.quality as CitationQuality } : {}),
  };
  const hasDetails = Object.keys(details).length > 0;
  if (args.targetType === undefined && hasDetails) {
    throw new Error('sources_add page, text and quality require targetType and targetId');
  }
  if (args.targetType !== undefined && targetId !== undefined) {
    assertExistingTarget(service, args.targetType, targetId);
  }
  const author = normalizeText(args.author);
  const publication = normalizeText(args.publication);
  const source: SourceRecord = {
    id: crypto.randomUUID(),
    title,
    ...(author !== undefined ? { author } : {}),
    ...(publication !== undefined ? { publication } : {}),
  };
  if (args.targetType !== undefined && targetId !== undefined) {
    service.addSource(source, args.targetType, targetId, hasDetails ? details : undefined);
    const citation = service
      .listCitationRecordsFor(args.targetType, targetId)
      .find((entry) => entry.sourceId === source.id);
    return { ok: true, id: source.id, ...(citation !== undefined ? { citationId: citation.id } : {}) };
  }
  service.addSource(source);
  return { ok: true, id: source.id };
};

export const notesWrite: Handler<'notes_write'> = (service, args) => {
  const text = normalizeText(args.text);
  if (text === undefined) {
    throw new Error('notes_write requires a non-empty "text"');
  }
  const targetId = args.targetId.trim();
  if (targetId === '') {
    throw new Error('notes_write requires a non-empty "targetId"');
  }
  assertExistingTarget(service, args.targetType, targetId);
  const note = {
    id: crypto.randomUUID(),
    text,
    targetType: args.targetType,
    targetId,
  };
  service.addNote(note);
  return { ok: true, id: note.id };
};
