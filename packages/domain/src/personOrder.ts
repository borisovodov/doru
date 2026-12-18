import { compareLabels } from './collation';
import { defaultName, type FamilyRecord, type NameParts, type PersonRecord } from './types';

/** The default-name fields in sidebar sort order: surname and given name first. */
const PERSON_NAME_SORT_FIELDS = [
  'surname',
  'givenName',
  'patronymic',
  'middleName',
  'surnamePrefix',
  'namePrefix',
  'nameSuffix',
  'nickname',
] as const satisfies ReadonlyArray<keyof NameParts>;

/** The minimal person shape the sidebar name order needs. */
export type PersonNameRecord = Pick<PersonRecord, 'id' | 'names'>;

/** The minimal family shape the sidebar order needs. */
export type FamilyNameRecord = Pick<FamilyRecord, 'id' | 'partners'>;

/** One person's trimmed default-name fields in `PERSON_NAME_SORT_FIELDS` order. */
export type PersonNameSortKey = readonly string[];

/** The default name's fields in sidebar sort order; missing fields are empty strings. */
export function personNameSortKey(person: PersonNameRecord | undefined): PersonNameSortKey {
  const name = person === undefined ? undefined : defaultName(person.names);
  return PERSON_NAME_SORT_FIELDS.map((field) => (name?.[field] ?? '').trim());
}

/**
 * Lexicographic comparison of two person name keys. Each field compares in
 * turn; an empty field sorts after every non-empty value.
 */
export function comparePersonNameSortKeys(left: PersonNameSortKey, right: PersonNameSortKey): number {
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const byField = compareLabels(left[index] ?? '', right[index] ?? '');
    if (byField !== 0) {
      return byField;
    }
  }
  return 0;
}

function compareIds(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Alphabetical person order: default-name fields (surname, given, …), then id. */
export function comparePersonsByName(left: PersonNameRecord, right: PersonNameRecord): number {
  return comparePersonNameSortKeys(personNameSortKey(left), personNameSortKey(right)) || compareIds(left.id, right.id);
}

/**
 * Alphabetical family order: the partners' default-name keys in their
 * derived slot order, then the family id. Families without named partners
 * sort after the named ones.
 */
export function compareFamiliesByPartners(
  left: FamilyNameRecord,
  right: FamilyNameRecord,
  personById: ReadonlyMap<string, PersonNameRecord>,
): number {
  const slotCount = Math.max(left.partners.length, right.partners.length);
  for (let index = 0; index < slotCount; index += 1) {
    const leftPartnerId = left.partners[index];
    const rightPartnerId = right.partners[index];
    const byName = comparePersonNameSortKeys(
      personNameSortKey(leftPartnerId === undefined ? undefined : personById.get(leftPartnerId)),
      personNameSortKey(rightPartnerId === undefined ? undefined : personById.get(rightPartnerId)),
    );
    if (byName !== 0) {
      return byName;
    }
  }
  return compareIds(left.id, right.id);
}
