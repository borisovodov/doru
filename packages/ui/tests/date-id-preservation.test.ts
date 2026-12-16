import { describe, expect, it } from 'vitest';
import type { SourceRecord, NewRecord } from '@doru/domain';
import { emptyDate, fromDateDraft } from '../src/domain/person/draft';
import { sourceDraftToRecord, sourceToDraft } from '../src/domain/source/sourceDraft';

describe('DateValue ids outside facts', () => {
  it('keeps the stored date id when the draft value is rebuilt', () => {
    const date = { id: 'D1', kind: 'exact' as const, component: { year: 1900 } };
    expect(fromDateDraft({ ...emptyDate(), year: '1900' }, date)).toEqual(date);
    expect(fromDateDraft({ ...emptyDate(), kind: 'range', year: '1900', endYear: '1910' }, date)).toEqual({
      ...date,
      kind: 'range',
      end: { year: 1910 },
    });
  });

  it('keeps source date ids', () => {
    const source: NewRecord<SourceRecord> = {
      id: 'S1',
      title: 'Book',
      publicationDate: { id: 'SD1', kind: 'exact', component: { year: 1900 } },
    };
    const sourceAfter = sourceDraftToRecord(sourceToDraft(source), source);
    expect(sourceAfter.publicationDate?.id).toBe('SD1');
  });
});
