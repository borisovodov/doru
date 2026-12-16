import { describe, expect, it } from 'vitest';
import type { PersonRecord, NewRecord } from '@doru/domain';
import {
  familyAddPartnerKey,
  familyPartnerKind,
  familyPartnerSectionTitleKey,
  parentRelationLabel,
} from '../src/domain/family/familyTerms';

function person(id: string, sex: NewRecord<PersonRecord>['sex'], givenName: string): NewRecord<PersonRecord> {
  return { id, sex, names: [{ id: `name-${id}`, givenName }], facts: [] };
}

const alan = person('P1', 'M', 'Alan');
const ada = person('P2', 'F', 'Ada');
const sam = person('P3', 'U', 'Sam');
const alex = person('P4', 'X', 'Alex');
const grace = person('P5', 'F', 'Grace');
const unnamed: NewRecord<PersonRecord> = { id: 'P6', sex: 'U', names: [], facts: [] };
const people = new Map([alan, ada, sam, alex, grace, unnamed].map((entry) => [entry.id, entry]));

describe('family terminology', () => {
  it('classifies opposite-sex pairs and single M/F parents as traditional', () => {
    expect(familyPartnerKind([alan.id, ada.id], people)).toBe('husband-wife');
    expect(familyPartnerKind([alan.id], people)).toBe('husband');
    expect(familyPartnerKind([ada.id], people)).toBe('wife');
    expect(familyPartnerSectionTitleKey('husband-wife')).toBe('features.tree.families.husbandAndWife');
    expect(familyPartnerSectionTitleKey('husband')).toBe('features.tree.families.husband');
    expect(familyPartnerSectionTitleKey('wife')).toBe('features.tree.families.wife');
    expect(familyAddPartnerKey('husband')).toBe('features.tree.families.addWife');
    expect(familyAddPartnerKey('wife')).toBe('features.tree.families.addHusband');
  });

  it('keeps same-sex, unknown-sex and empty families neutral', () => {
    expect(familyPartnerKind([], people)).toBe('partners');
    expect(familyPartnerKind([ada.id, grace.id], people)).toBe('partners');
    expect(familyPartnerKind([sam.id], people)).toBe('partners');
    expect(familyPartnerKind([alex.id], people)).toBe('partners');
    expect(familyPartnerKind([alan.id, sam.id], people)).toBe('partners');
    expect(familyPartnerKind([ada.id, alex.id], people)).toBe('partners');
    expect(familyPartnerSectionTitleKey('partners')).toBe('features.tree.families.partners');
    expect(familyAddPartnerKey('partners')).toBe('features.tree.families.addPartner');
  });

  it('labels relation selects by role for traditional families and by name otherwise', () => {
    expect(parentRelationLabel(0, alan.id, people, 'husband-wife')).toEqual({
      key: 'features.tree.family.fatherRelation',
    });
    expect(parentRelationLabel(1, ada.id, people, 'husband-wife')).toEqual({
      key: 'features.tree.family.motherRelation',
    });
    expect(parentRelationLabel(0, ada.id, people, 'wife')).toEqual({
      key: 'features.tree.family.motherRelation',
    });
    expect(parentRelationLabel(1, undefined, people, 'wife')).toEqual({
      key: 'features.tree.family.parent2Relation',
    });
    expect(parentRelationLabel(0, alan.id, people, 'partners')).toEqual({
      key: 'features.tree.family.parentRelation',
      name: 'Alan',
    });
    expect(parentRelationLabel(1, undefined, people, 'partners')).toEqual({
      key: 'features.tree.family.parent2Relation',
    });
    expect(parentRelationLabel(0, unnamed.id, people, 'partners')).toEqual({
      key: 'features.tree.family.parent1Relation',
    });
    expect(parentRelationLabel(1, unnamed.id, people, 'partners')).toEqual({
      key: 'features.tree.family.parent2Relation',
    });
  });
});
