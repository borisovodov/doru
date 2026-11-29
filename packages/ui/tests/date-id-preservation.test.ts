import { describe, expect, it } from 'vitest';
import type { FamilyRecord, SourceRecord } from '@doru/core';
import { emptyDate, fromDateDraft } from '../src/domain/person/draft';
import { familyDraftToRecord, familyToDraft } from '../src/domain/family/familyDraft';
import { sourceDraftToRecord, sourceToDraft } from '../src/domain/source/sourceDraft';

describe('DateValue ids outside facts', () => {
  it('keeps the stored date id when the draft value is rebuilt', () => {
    const date = { id: 'D1', quality: 'exact' as const, component: { year: 1900 } };
    expect(fromDateDraft({ ...emptyDate(), year: '1900' }, date)).toEqual(date);
    expect(
      fromDateDraft({ ...emptyDate(), quality: 'range', year: '1900', endYear: '1910', modifier: 'CAL' }, date),
    ).toEqual({ ...date, quality: 'range', end: { year: 1910 }, modifier: 'CAL' });
  });

  it('keeps source and family date ids', () => {
    const source: SourceRecord = {
      id: 'S1',
      title: 'Book',
      publicationDate: { id: 'SD1', quality: 'exact', component: { year: 1900 } },
    };
    const sourceAfter = sourceDraftToRecord(sourceToDraft(source), source);
    expect(sourceAfter.publicationDate?.id).toBe('SD1');

    const family: FamilyRecord = {
      id: 'F1',
      partners: ['P1'],
      children: [],
      partnerLinks: [{ id: 'PL1', personId: 'P1', date: { id: 'FD1', quality: 'exact', component: { year: 1948 } } }],
      marriageStatuses: [
        { id: 'MS1', status: 'married', date: { id: 'FD2', quality: 'exact', component: { year: 1948 } } },
      ],
    };
    const familyAfter = familyDraftToRecord(familyToDraft(family), family);
    expect(familyAfter.partnerLinks?.[0]?.date?.id).toBe('FD1');
    expect(familyAfter.marriageStatuses?.[0]?.date?.id).toBe('FD2');
  });
});
