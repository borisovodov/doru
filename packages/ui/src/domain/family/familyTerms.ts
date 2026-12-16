import type { NewRecord, PersonRecord } from '@doru/domain';
import { defaultName, namePayload } from '@doru/domain';
import type { MessageKey } from '@doru/platform';

/**
 * How the UI names the partner block of a family. The terms follow the sexes
 * of the partners currently in the family: an opposite-sex pair (or a single
 * M/F parent) keeps the traditional husband/wife wording, everything else
 * stays neutral.
 */
export type FamilyPartnerKind = 'partners' | 'husband' | 'wife' | 'husband-wife';

export type ParentRelationLabel = {
  key: MessageKey;
  name?: string | undefined;
};

export function familyPartnerKind(
  partnerIds: readonly string[],
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): FamilyPartnerKind {
  if (partnerIds.length === 1) {
    const sex = personById.get(partnerIds[0] ?? '')?.sex ?? 'U';
    if (sex === 'M') {
      return 'husband';
    }
    if (sex === 'F') {
      return 'wife';
    }
    return 'partners';
  }
  if (partnerIds.length === 2) {
    const first = personById.get(partnerIds[0] ?? '')?.sex ?? 'U';
    const second = personById.get(partnerIds[1] ?? '')?.sex ?? 'U';
    if ((first === 'M' && second === 'F') || (first === 'F' && second === 'M')) {
      return 'husband-wife';
    }
  }
  return 'partners';
}

export function familyPartnerSectionTitleKey(kind: FamilyPartnerKind): MessageKey {
  switch (kind) {
    case 'husband-wife':
      return 'features.tree.families.husbandAndWife';
    case 'husband':
      return 'features.tree.families.husband';
    case 'wife':
      return 'features.tree.families.wife';
    case 'partners':
      return 'features.tree.families.partners';
  }
}

/** The add-partner control assumes the opposite-sex counterpart for a lone M/F parent. */
export function familyAddPartnerKey(kind: FamilyPartnerKind): MessageKey {
  switch (kind) {
    case 'husband':
      return 'features.tree.families.addWife';
    case 'wife':
      return 'features.tree.families.addHusband';
    case 'husband-wife':
    case 'partners':
      return 'features.tree.families.addPartner';
  }
}

/**
 * The label of a child-to-parent relation select. Traditional terms are used
 * only when the family is an opposite-sex pair or a single M/F parent; same-sex
 * and unknown-sex families label the slot with the partner's name or a
 * neutral numbered parent fallback.
 */
export function parentRelationLabel(
  slot: 0 | 1,
  partnerId: string | undefined,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  familyKind: FamilyPartnerKind,
): ParentRelationLabel {
  const person = partnerId === undefined ? undefined : personById.get(partnerId);
  if (familyKind !== 'partners') {
    if (person?.sex === 'M') {
      return { key: 'features.tree.family.fatherRelation' };
    }
    if (person?.sex === 'F') {
      return { key: 'features.tree.family.motherRelation' };
    }
  }
  if (person !== undefined) {
    const name = defaultName(person.names);
    const payload = name === undefined ? '' : namePayload(name);
    if (payload !== '') {
      return { key: 'features.tree.family.parentRelation', name: payload };
    }
  }
  return { key: slot === 0 ? 'features.tree.family.parent1Relation' : 'features.tree.family.parent2Relation' };
}
