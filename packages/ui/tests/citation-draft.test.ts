import { describe, expect, it } from 'vitest';
import type { CitationRecord, NewRecord } from '@doru/domain';
import { citationDraftToRecord, citationToDraft } from '../src/domain/citation/citationDraft';

const citation = (overrides: Partial<CitationRecord> = {}): NewRecord<CitationRecord> => ({
  id: 'C1',
  sourceId: 'S1',
  targetType: 'person',
  targetId: 'P1',
  ...overrides,
});

describe('citationToDraft / citationDraftToRecord', () => {
  it('round-trips every field', () => {
    const stored: NewRecord<CitationRecord> = {
      id: 'C1',
      sourceId: 'S1',
      targetType: 'person',
      targetId: 'P1',
      page: 'l. 14',
      quality: 3,
      text: 'extract',
    };
    const draft = citationToDraft(stored);
    expect(draft).toMatchObject({
      id: 'C1',
      sourceId: 'S1',
      targetType: 'person',
      targetId: 'P1',
      page: 'l. 14',
      text: 'extract',
      quality: 3,
    });
    expect(citationDraftToRecord(draft)).toEqual(stored);
  });

  it('preserves timestamps from the existing record', () => {
    const stored = citation({ createdAt: 10, updatedAt: 20 });
    expect(citationDraftToRecord(citationToDraft(stored), stored)).toMatchObject({
      createdAt: 10,
      updatedAt: 20,
    });
  });

  it('drops empty optional fields', () => {
    const record = citationDraftToRecord({
      ...citationToDraft(citation()),
      page: '   ',
      text: '  ',
    });
    expect(record.page).toBeUndefined();
    expect(record.text).toBeUndefined();
  });
});
