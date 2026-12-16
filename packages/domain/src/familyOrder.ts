import type { DateSortKey } from './dateOrder';
import { compareDateSortKeys, dateSortKey } from './dateOrder';
import { FAMILY_EVENT_TYPES } from './factTypes';
import type {
  FactRecord,
  FamilyChildLink,
  FamilyPartnerLink,
  FamilyRecord,
  NewRecord,
  PersonRecord,
  Sex,
} from './types';
import { defaultName, factOf, foldCase, namePayload } from './types';

const SEX_RANK: Record<Sex, number> = { M: 0, F: 1, X: 2, U: 3 };

/** The canonical child-to-parent relation types offered by the UI. */
export const FAMILY_RELATION_TYPES = ['birth', 'adopted', 'foster', 'step'] as const;

export type FamilyRelationType = (typeof FAMILY_RELATION_TYPES)[number];

const RELATION_RANK = new Map<string, number>([
  ['birth', 0],
  ['adopted', 1],
  ['foster', 2],
  ['step', 3],
]);

function relationRank(relation: string | undefined): number | undefined {
  if (relation === undefined || relation === '') {
    return undefined;
  }
  return RELATION_RANK.get(relation) ?? 4;
}

/**
 * The rank of a child link for ordering parent families: the best (lowest)
 * relation of the two parents. Links without any relation rank like an
 * unspecified birth family, matching the old PEDI default.
 */
export function parentFamilyRank(family: NewRecord<FamilyRecord>, childId: string): number {
  const link = family.childLinks?.find((entry) => entry.childId === childId);
  const ranks = [relationRank(link?.parent1Relation), relationRank(link?.parent2Relation)].filter(
    (rank): rank is number => rank !== undefined,
  );
  return ranks.length === 0 ? 0 : Math.min(...ranks);
}

/** GEDCOM family events that can position a union; NCHI/RESI are attributes. */
const FAMILY_ORDER_EVENT_TYPES: ReadonlySet<string> = new Set(FAMILY_EVENT_TYPES);

function sexRank(person: NewRecord<PersonRecord> | undefined): number {
  return SEX_RANK[person?.sex ?? 'U'];
}

function canonicalName(person: NewRecord<PersonRecord> | undefined): string {
  const name = person === undefined ? undefined : defaultName(person.names);
  return foldCase(name === undefined ? '' : namePayload(name));
}

function effectiveFactDate(fact: FactRecord | undefined): { date: FactRecord['date']; hint: boolean } {
  return { date: fact?.date, hint: false };
}

function birthSortKey(person: NewRecord<PersonRecord> | undefined): DateSortKey | undefined {
  if (person === undefined) {
    return undefined;
  }
  const effective = effectiveFactDate(factOf(person, 'BIRT'));
  return dateSortKey(effective.date, effective.hint);
}

function childBirthSortKey(person: NewRecord<PersonRecord> | undefined): DateSortKey | undefined {
  if (person === undefined) {
    return undefined;
  }
  for (const type of ['BIRT', 'CHR', 'BAPM'] as const) {
    const effective = effectiveFactDate(factOf(person, type));
    const key = dateSortKey(effective.date, effective.hint);
    if (key !== undefined) {
      return key;
    }
  }
  return undefined;
}

/**
 * The derived order of a family's partner slots: sex, birth date, canonical
 * name, person id. The first partner is parent slot 0 (HUSB on export) and the
 * second is slot 1 (WIFE); for opposite-sex couples this puts M before F, and
 * for same-sex or unknown couples the remaining keys make the order stable.
 */
export function compareFamilyPartners(
  left: FamilyPartnerLink,
  right: FamilyPartnerLink,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): number {
  const a = personById.get(left.personId);
  const b = personById.get(right.personId);
  const bySex = sexRank(a) - sexRank(b);
  if (bySex !== 0) {
    return bySex;
  }
  const byBirth = compareDateSortKeys(birthSortKey(a), birthSortKey(b));
  if (byBirth !== 0) {
    return byBirth;
  }
  const aName = canonicalName(a);
  const bName = canonicalName(b);
  if (aName !== bName) {
    return aName < bName ? -1 : 1;
  }
  return left.personId.localeCompare(right.personId);
}

/**
 * The derived order of a family's child slots: birth date (with baptism as
 * the fallback), canonical name, child id. Unknown birth dates sort last.
 */
export function compareFamilyChildren(
  left: FamilyChildLink,
  right: FamilyChildLink,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): number {
  const a = personById.get(left.childId);
  const b = personById.get(right.childId);
  const byBirth = compareDateSortKeys(childBirthSortKey(a), childBirthSortKey(b));
  if (byBirth !== 0) {
    return byBirth;
  }
  const aName = canonicalName(a);
  const bName = canonicalName(b);
  if (aName !== bName) {
    return aName < bName ? -1 : 1;
  }
  return left.childId.localeCompare(right.childId);
}

/**
 * Returns the family with its links in the derived display/export order and
 * its flat `partners`/`children` projections rebuilt from them. Nothing is
 * stored: every read applies this function so the UI, canvas and export all
 * see the same order.
 */
export function sortFamilyLinks<
  T extends Pick<FamilyRecord, 'id' | 'partners' | 'children' | 'partnerLinks' | 'childLinks'>,
>(family: T, personById: ReadonlyMap<string, NewRecord<PersonRecord>>): T {
  const partnerLinks =
    family.partnerLinks === undefined
      ? undefined
      : [...family.partnerLinks].sort((left, right) => compareFamilyPartners(left, right, personById));
  const childLinks =
    family.childLinks === undefined
      ? undefined
      : [...family.childLinks].sort((left, right) => compareFamilyChildren(left, right, personById));
  const partners =
    partnerLinks !== undefined
      ? partnerLinks.map((link) => link.personId)
      : [...family.partners].sort((left, right) =>
          compareFamilyPartners({ id: left, personId: left }, { id: right, personId: right }, personById),
        );
  const children =
    childLinks !== undefined
      ? childLinks.map((link) => link.childId)
      : [...family.children].sort((left, right) =>
          compareFamilyChildren({ id: left, childId: left }, { id: right, childId: right }, personById),
        );
  return {
    ...family,
    partners,
    children,
    ...(partnerLinks !== undefined ? { partnerLinks } : {}),
    ...(childLinks !== undefined ? { childLinks } : {}),
  };
}

/** The earliest dated positive fact of a union; MARR is preferred when dated. */
export function familyUnionSortKey(
  family: NewRecord<FamilyRecord>,
  facts: readonly FactRecord[],
): DateSortKey | undefined {
  const dated = facts.filter(
    (fact) =>
      fact.familyId === family.id &&
      fact.negation !== true &&
      FAMILY_ORDER_EVENT_TYPES.has(fact.type) &&
      fact.date !== undefined,
  );
  let earliestMarriage: DateSortKey | undefined;
  for (const fact of dated) {
    if (fact.type !== 'MARR') {
      continue;
    }
    const effective = effectiveFactDate(fact);
    const key = dateSortKey(effective.date, effective.hint);
    if (key !== undefined && (earliestMarriage === undefined || compareDateSortKeys(key, earliestMarriage) < 0)) {
      earliestMarriage = key;
    }
  }
  if (earliestMarriage !== undefined) {
    return earliestMarriage;
  }
  let earliest: DateSortKey | undefined;
  for (const fact of dated) {
    const effective = effectiveFactDate(fact);
    const key = dateSortKey(effective.date, effective.hint);
    if (key !== undefined && (earliest === undefined || compareDateSortKeys(key, earliest) < 0)) {
      earliest = key;
    }
  }
  return earliest;
}

/**
 * Orders a person's unions by the earliest dated family event, then by the
 * family's creation instant, then by id. Unions without a dated event come
 * after dated ones.
 */
export function compareFamilyUnions(
  left: NewRecord<FamilyRecord>,
  right: NewRecord<FamilyRecord>,
  factsByFamily: ReadonlyMap<string, readonly FactRecord[]>,
): number {
  const leftKey = familyUnionSortKey(left, factsByFamily.get(left.id) ?? []);
  const rightKey = familyUnionSortKey(right, factsByFamily.get(right.id) ?? []);
  const byDate = compareDateSortKeys(leftKey, rightKey);
  if (byDate !== 0) {
    return byDate;
  }
  const leftCreated = left.createdAt ?? Number.MAX_SAFE_INTEGER;
  const rightCreated = right.createdAt ?? Number.MAX_SAFE_INTEGER;
  if (leftCreated !== rightCreated) {
    return leftCreated - rightCreated;
  }
  return left.id.localeCompare(right.id);
}
