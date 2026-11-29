import { describe, expect, it } from 'vitest';
import type { SourceRecord } from '@doru/core';
import { emptyDate } from '../src/domain/person/draft';
import {
  emptySourceDraft,
  sourceDraftEmpty,
  sourceDraftMatches,
  sourceDraftToRecord,
  sourceToDraft,
} from '../src/domain/source/sourceDraft';

const source = (overrides: Partial<SourceRecord> = {}): SourceRecord => ({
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
      text: '',
      repositories: [],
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
    const stored: SourceRecord = {
      id: 'S1',
      title: 'Metric book, 1923',
      abbreviation: 'MB23',
      author: 'State Archive',
      publication: 'Tula',
      agency: 'Archive',
      publicationDate: { quality: 'exact', component: { year: 1923 } },
      publicationPlace: 'Tula',
      titleId: 'T1',
      text: 'entry 14',
      repositories: [
        {
          id: 'R1',
          repositoryId: 'REP1',
          callNumbers: [
            { id: 'C1', value: '47-3-14', medium: 'paper' },
            { id: 'C2', value: '47-3-15' },
          ],
        },
      ],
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
      titleId: 'T1',
      text: 'entry 14',
    });
    expect(sourceDraftToRecord(draft)).toEqual(stored);
  });

  it('drops empty sub-rows and empty fields', () => {
    const draft = emptySourceDraft();
    const record = sourceDraftToRecord({
      ...draft,
      title: '  Title  ',
      text: '  real text  ',
      repositories: [{ id: 'R1', repositoryId: '', callNumbers: [{ id: 'C1', value: '  ', medium: '' }] }],
    });
    expect(record.title).toBe('Title');
    expect(record.text).toBe('real text');
    expect(record.repositories).toEqual([]);
  });

  it('keeps repositories with only a call number value', () => {
    const draft = emptySourceDraft();
    const record = sourceDraftToRecord({
      ...draft,
      repositories: [
        {
          id: 'R1',
          repositoryId: 'REP1',
          callNumbers: [
            { id: 'C1', value: '  ', medium: '' },
            { id: 'C2', value: ' 47-3-14 ', medium: 'paper' },
          ],
        },
      ],
    });
    expect(record.repositories).toEqual([
      { id: 'R1', repositoryId: 'REP1', callNumbers: [{ id: 'C2', value: '47-3-14', medium: 'paper' }] },
    ]);
  });
});

describe('sourceDraftMatches', () => {
  it('matches a draft built from the source', () => {
    const stored = source({
      text: 'entry',
      publicationDate: { quality: 'exact', component: { year: 1923 } },
    });
    expect(sourceDraftMatches(sourceToDraft(stored), stored)).toBe(true);
  });

  it('detects field, sub-row and date changes', () => {
    const stored = source({ author: 'A', text: 'entry' });
    const base = sourceToDraft(stored);
    expect(sourceDraftMatches({ ...base, author: 'B' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, publicationPlace: 'Tula' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, text: 'other' }, stored)).toBe(false);
    expect(sourceDraftMatches({ ...base, publicationDate: { ...emptyDate(), year: '1930' } }, stored)).toBe(false);
  });

  it('detects the date refinements: modifier, calendar, era and time', () => {
    const stored = source({
      publicationDate: { quality: 'about', modifier: 'ABT', component: { calendar: 'julian', year: 1923 } },
    });
    const base = sourceToDraft(stored);
    expect(sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, modifier: 'EST' } }, stored)).toBe(
      false,
    );
    expect(
      sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, calendar: 'gregorian' } }, stored),
    ).toBe(false);
    expect(sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, epoch: 'BCE' } }, stored)).toBe(
      false,
    );
    expect(sourceDraftMatches({ ...base, publicationDate: { ...base.publicationDate, timeHour: '9' } }, stored)).toBe(
      false,
    );
  });
});
