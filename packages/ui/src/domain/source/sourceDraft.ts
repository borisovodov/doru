import type { NewRecord, SourceRecord } from '@doru/domain';
import { dateDraftsEqual, emptyDate, fromDateDraft, toDateDraft, type DateDraft } from '../person/draft';

/** The editable form of a source record. */
export interface SourceDraft {
  id: string;
  title: string;
  abbreviation: string;
  author: string;
  publication: string;
  agency: string;
  publicationDate: DateDraft;
  publicationPlace: string;
  repositoryId: string;
  text: string;
}

export function emptySourceDraft(): SourceDraft {
  return {
    id: crypto.randomUUID(),
    title: '',
    abbreviation: '',
    author: '',
    publication: '',
    agency: '',
    publicationDate: emptyDate(),
    publicationPlace: '',
    repositoryId: '',
    text: '',
  };
}

export function sourceToDraft(source: NewRecord<SourceRecord>): SourceDraft {
  return {
    id: source.id,
    title: source.title ?? '',
    abbreviation: source.abbreviation ?? '',
    author: source.author ?? '',
    publication: source.publication ?? '',
    agency: source.agency ?? '',
    publicationDate: toDateDraft(source.publicationDate),
    publicationPlace: source.publicationPlace ?? '',
    repositoryId: source.repositoryId ?? '',
    text: source.text ?? '',
  };
}

/** Merges refreshed stored fields into a dirty draft, keeping user edits. */
export function mergeSourceDraft(current: SourceDraft, base: SourceDraft, refreshed: SourceDraft): SourceDraft {
  const merged = { ...current };
  for (const key of Object.keys(refreshed) as Array<keyof SourceDraft>) {
    if (key === 'id') {
      continue;
    }
    if (JSON.stringify(current[key]) === JSON.stringify(base[key])) {
      (merged as unknown as Record<string, unknown>)[key] = refreshed[key];
    }
  }
  return merged;
}

/** Builds the source record for a save. */
export function sourceDraftToRecord(draft: SourceDraft, existing?: NewRecord<SourceRecord>): NewRecord<SourceRecord> {
  return {
    id: draft.id,
    title: draft.title.trim() || undefined,
    abbreviation: draft.abbreviation.trim() || undefined,
    author: draft.author.trim() || undefined,
    publication: draft.publication.trim() || undefined,
    agency: draft.agency.trim() || undefined,
    publicationDate: fromDateDraft(draft.publicationDate, existing?.publicationDate),
    publicationPlace: draft.publicationPlace.trim() || undefined,
    repositoryId: draft.repositoryId === '' ? undefined : draft.repositoryId,
    text: draft.text.trim() || undefined,
  };
}

/** True when the source carries nothing beyond its id (an abandoned new source). */
export function sourceDraftEmpty(draft: SourceDraft): boolean {
  const base =
    draft.title.trim() === '' &&
    draft.abbreviation.trim() === '' &&
    draft.author.trim() === '' &&
    draft.publication.trim() === '' &&
    draft.agency.trim() === '';
  return (
    base &&
    dateDraftsEqual(draft.publicationDate, emptyDate()) &&
    draft.publicationPlace.trim() === '' &&
    draft.repositoryId === '' &&
    draft.text.trim() === ''
  );
}

/** True when the draft still equals the stored source (no external rewrite). */
export function sourceDraftMatches(draft: SourceDraft, source: NewRecord<SourceRecord>): boolean {
  const other = sourceToDraft(source);
  return (
    draft.id === other.id &&
    draft.title === other.title &&
    draft.abbreviation === other.abbreviation &&
    draft.author === other.author &&
    draft.publication === other.publication &&
    draft.agency === other.agency &&
    dateDraftsEqual(draft.publicationDate, other.publicationDate) &&
    draft.publicationPlace === other.publicationPlace &&
    draft.repositoryId === other.repositoryId &&
    draft.text === other.text
  );
}
