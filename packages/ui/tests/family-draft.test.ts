import { describe, expect, it } from 'vitest';
import type { FamilyRecord } from '@doru/domain';
import {
  emptyFamilyDraft,
  emptyPartnerLinkDraft,
  familyDraftMatches,
  familyDraftToRecord,
  familyToDraft,
} from '../src/domain/family/familyDraft';

const family = (overrides: Partial<FamilyRecord> = {}): FamilyRecord => ({
  id: 'F1',
  partners: ['P1', 'P2'],
  children: ['P3'],
  ...overrides,
});

describe('emptyFamilyDraft', () => {
  it('builds an empty draft with a fresh id', () => {
    const draft = emptyFamilyDraft();
    expect(draft.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(draft).toMatchObject({ partnerLinks: [], childLinks: [] });
  });
});

describe('familyToDraft / familyDraftToRecord', () => {
  it('round-trips every link field', () => {
    const stored: FamilyRecord = {
      id: 'F1',
      partners: ['P1', 'P2'],
      children: ['P3', 'P4'],
      partnerLinks: [
        { id: 'PL1', personId: 'P1' },
        { id: 'PL2', personId: 'P2' },
      ],
      childLinks: [
        {
          id: 'CL1',
          childId: 'P3',
          parent1Relation: 'step',
          parent2Relation: 'birth',
        },
        { id: 'CL2', childId: 'P4', parent1Relation: 'adopted', parent2Relation: 'adopted' },
      ],
    };
    const draft = familyToDraft(stored);
    expect(draft.partnerLinks[0]).toMatchObject({
      id: 'PL1',
      personId: 'P1',
    });
    expect(draft.childLinks[0]).toMatchObject({
      id: 'CL1',
      parent1Relation: 'step',
      parent2Relation: 'birth',
    });
    expect(familyDraftToRecord(draft)).toEqual(stored);
  });

  it('derives link drafts from the bare partner/child lists with birth defaults', () => {
    const draft = familyToDraft(family());
    expect(draft.partnerLinks.map((link) => link.personId)).toEqual(['P1', 'P2']);
    expect(draft.childLinks.map((link) => link.childId)).toEqual(['P3']);
    expect(draft.childLinks[0]).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'birth' });
    const record = familyDraftToRecord(draft);
    expect(record.partners).toEqual(['P1', 'P2']);
    expect(record.children).toEqual(['P3']);
    expect(record.childLinks?.[0]).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'birth' });
  });

  it('drops slots without a person and empty link fields', () => {
    const draft = familyToDraft(family());
    draft.partnerLinks.push({ ...emptyPartnerLinkDraft(''), id: 'PLX' });
    draft.childLinks[0]!.parent1Relation = '   ';
    draft.childLinks[0]!.parent2Relation = '   ';
    const record = familyDraftToRecord(draft);
    expect(record.partnerLinks).toHaveLength(2);
    expect(record.childLinks![0]!.parent1Relation).toBeUndefined();
    expect(record.childLinks![0]!.parent2Relation).toBeUndefined();
  });
});

describe('familyDraftMatches', () => {
  it('matches a draft built from the family', () => {
    const stored = family({
      partnerLinks: [{ id: 'PL1', personId: 'P1' }],
      childLinks: [{ id: 'CL1', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'birth' }],
    });
    expect(familyDraftMatches(familyToDraft(stored), stored)).toBe(true);
  });

  it('detects link and membership changes', () => {
    const stored = family();
    const base = familyToDraft(stored);
    expect(familyDraftMatches({ ...base, childLinks: [] }, stored)).toBe(false);
    expect(
      familyDraftMatches(
        {
          ...base,
          childLinks: [{ ...base.childLinks[0]!, parent1Relation: 'step' }],
        },
        stored,
      ),
    ).toBe(false);
  });

  it('matches reordered links with unchanged content', () => {
    const stored = family({
      partnerLinks: [
        { id: 'PL1', personId: 'P1' },
        { id: 'PL2', personId: 'P2' },
      ],
      childLinks: [
        { id: 'CL1', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'birth' },
        { id: 'CL2', childId: 'P4', parent1Relation: 'adopted', parent2Relation: 'adopted' },
      ],
    });
    const draft = familyToDraft(stored);
    draft.partnerLinks = [...draft.partnerLinks].reverse();
    draft.childLinks = [...draft.childLinks].reverse();

    expect(familyDraftMatches(draft, stored)).toBe(true);
  });
});
