import { describe, expect, it } from 'vitest';
import type { SourceRecord, NewRecord } from '@doru/domain';
import { emptyDate } from '../src/domain/person/draft';
import {
  emptySourceDraft,
  sourceDraftEmpty,
  sourceDraftMatches,
  sourceDraftToRecord,
  sourceToDraft,
} from '../src/domain/source/sourceDraft';

const source = (overrides: Partial<SourceRecord> = {}): NewRecord<SourceRecord> => ({
  id: 'S1',
  title: 'Metric book',
  ...overrides,
});

describe('emptySourceDraft', () => {
  it('builds an empty draft with a fresh id', () => {
    const draft = emptySourceDraft();
    expect(draft.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(draft).toMatchObject({
      title: '',
      abbreviation: '',
      author: '',
      publication: '',
      agency: '',
      publicationDate: emptyDate(),
      publicationPlace: '',
      repositoryId: '',
      text: '',
    });
  });

  it('treats a publication date or place as content', () => {
    expect(sourceDraftEmpty(emptySourceDraft())).toBe(true);
    expect(sourceDraftEmpty({ ...emptySourceDraft(), publicationDate: { ...emptyDate(), year: '1900' } })).toBe(false);
    expect(sourceDraftEmpty({ ...emptySourceDraft(), publicationPlace: 'Tver' })).toBe(false);
  });
});

describe('sourceToDraft / sourceDraftToRecord', () => {
  it('round-trips every field', () => {
    const stored: NewRecord<SourceRecord> = {
      id: 'S1',
      title: 'Metric book, 1923',
      abbreviation: 'MB23',
      author: 'State Archive',
      publication: 'Tula',
      agency: 'Archive',
      publicationDate: { kind: 'exact', component: { year: 1923 } },
      publicationPlace: 'Tula',
      repositoryId: 'REP1',
      text: 'entry 14',
    };
    const draft = sourceToDraft(stored);
    expect(draft).toMatchObject({
      id: 'S1',
      title: 'Metric book, 1923',
      abbreviation: 'MB23',
      author: 'State Archive',
      publication: 'Tula',
      agency: 'Archive',
      publicationDate: { ...emptyDate(), year: '1923' },
      publicationPlace: 'Tula',
      repositoryId: 'REP1',
      text: 'entry 14',
    });
    expect(sourceDraftToRecord(draft)).toEqual(stored);
  });

  it('drops empty fields', () => {
    const draft = emptySourceDraft();
    const record = sourceDraftToRecord({
      ...draft,
      title: '  Title  ',
      text: '  real text  ',
    });
    expect(record.title).toBe('Title');
    expect(record.text).toBe('real text');
    expect(record.repositoryId).toBeUndefined();
  });

  it('keeps a repository id', () => {
    const record = sourceDraftToRecord({
      ...emptySourceDraft(),
      repositoryId: 'REP1',
    });
    expect(record.repositoryId).toBe('REP1');
  });
});

describe('sourceDraftMatches', () => {
  it('matches a draft built from the source', () => {
    const stored = source({
      text: 'entry',
      publicationDate: { kind: 'exact', component: { year: 1923 } },
    });
    expect(sourceDraftMatches(sourceToDraft(stored), stored)).toBe(true);
  });

  it('detects field, repository and date changes', () => {
    const stored = source({ author: 'A', text: 'entry' });
    const base = sourceToDraft(stored);
    expect(sourceDraftMatches({ ...base, author: 'B' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, publicationPlace: 'Tula' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, repositoryId: 'R1' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, text: 'other' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, publicationDate: { ...emptyDate(), year: '1930' } }, stored)).toBe(false);
  });

  it('detects the date refinements: kind and calendar', () => {
    const stored = source({
      publicationDate: { kind: 'about', calendar: 'julian', component: { year: 1923 } },
    });
    const base = sourceToDraft(stored);
    expect(
      sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, kind: 'estimated' } }, stored),
    ).toBe(false);
    expect(
      sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, calendar: 'gregorian' } }, stored),
    ).toBe(false);
  });
});
