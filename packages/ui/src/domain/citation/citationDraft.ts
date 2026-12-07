import type { CitationQuality, CitationRecord } from '@doru/domain';

/**
 * The editable form of a citation (a source cited at some target). The
 * target pair is fixed — citations are edited in place, never re-attached
 * here.
 */
export interface CitationDraft {
  id: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  page: string;
  text: string;
  quality: CitationQuality | '';
}

export function citationToDraft(citation: CitationRecord): CitationDraft {
  return {
    id: citation.id,
    sourceId: citation.sourceId,
    targetType: citation.targetType,
    targetId: citation.targetId,
    page: citation.page ?? '',
    text: citation.text ?? '',
    quality: citation.quality ?? '',
  };
}

/** Builds the citation record for a save; an empty text is dropped. */
export function citationDraftToRecord(draft: CitationDraft, existing?: CitationRecord): CitationRecord {
  return {
    id: draft.id,
    sourceId: draft.sourceId,
    targetType: draft.targetType,
    targetId: draft.targetId,
    page: draft.page.trim() || undefined,
    text: draft.text.trim() || undefined,
    quality: draft.quality === '' ? undefined : draft.quality,
    createdAt: existing?.createdAt,
    updatedAt: existing?.updatedAt,
  };
}
