import { compareIds, compareLabels } from './collation';
import { defaultName, personDisplayName, type FamilyRecord, type NameParts, type PersonRecord } from './types';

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
export type FamilyNameRecord = Pick<FamilyRecord, 'id' | 'partners'> & {
  children?: readonly string[] | undefined;
};

/** Localized placeholders the UI supplies to the family order. */
export interface FamilyNameSortPlaceholders {
  /** Text used as the name key of an existing person with no usable name. */
  person: string;
  /** Text used as the name key of a partner whose record is missing. */
  missingPerson: string;
  /** Text used as the key of a family with no named partners or child. */
  family: string;
}

/** One person's trimmed default-name fields in `PERSON_NAME_SORT_FIELDS` order. */
export type PersonNameSortKey = readonly string[];

/** The sort key of an absent partner slot (no person occupies the slot). */
const EMPTY_PERSON_NAME_SORT_KEY: PersonNameSortKey = PERSON_NAME_SORT_FIELDS.map(() => '');

/**
 * The default name's fields in sidebar sort order; missing fields are empty
 * strings. A person without a usable name (or a missing record) sorts by the
 * localized placeholder alone, placed in the first field.
 */
export function personNameSortKey(person: PersonNameRecord | undefined, placeholder: string): PersonNameSortKey {
  if (person === undefined || personDisplayName(person) === undefined) {
    return [placeholder];
  }
  const name = defaultName(person.names);
  if (name === undefined) {
    return [placeholder];
  }
  return PERSON_NAME_SORT_FIELDS.map((field) => (name[field] ?? '').trim());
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

/**
 * Alphabetical person order: default-name fields (surname, given, …), then
 * id. Unnamed persons sort by the localized placeholder.
 */
export function comparePersonsByName(left: PersonNameRecord, right: PersonNameRecord, placeholder: string): number {
  return (
    comparePersonNameSortKeys(personNameSortKey(left, placeholder), personNameSortKey(right, placeholder)) ||
    compareIds(left.id, right.id)
  );
}

/** One family's partner-slot key, or its child/placeholder key without partners. */
function familyNameSortSlots(
  family: FamilyNameRecord,
  personById: ReadonlyMap<string, PersonNameRecord>,
  placeholders: FamilyNameSortPlaceholders,
): PersonNameSortKey[] {
  if (family.partners.length === 0) {
    for (const childId of family.children ?? []) {
      const child = personById.get(childId);
      if (child !== undefined && personDisplayName(child) !== undefined) {
        return [personNameSortKey(child, placeholders.person)];
      }
    }
    return [[placeholders.family]];
  }
  const partners = family.partners.map((personId) => personById.get(personId));
  if (!partners.some((person) => personDisplayName(person) !== undefined)) {
    return [[placeholders.family]];
  }
  return partners.map((person) =>
    personNameSortKey(person, person === undefined ? placeholders.missingPerson : placeholders.person),
  );
}

/**
 * Alphabetical family order: the partners' default-name keys in their
 * derived slot order, then the family id. A partner without a usable name
 * sorts by the localized person placeholder; a family without partners sorts
 * by its named child fallback or the localized family placeholder.
 */
export function compareFamiliesByPartners(
  left: FamilyNameRecord,
  right: FamilyNameRecord,
  personById: ReadonlyMap<string, PersonNameRecord>,
  placeholders: FamilyNameSortPlaceholders,
): number {
  const leftSlots = familyNameSortSlots(left, personById, placeholders);
  const rightSlots = familyNameSortSlots(right, personById, placeholders);
  const slotCount = Math.max(leftSlots.length, rightSlots.length);
  for (let index = 0; index < slotCount; index += 1) {
    const byName = comparePersonNameSortKeys(
      leftSlots[index] ?? EMPTY_PERSON_NAME_SORT_KEY,
      rightSlots[index] ?? EMPTY_PERSON_NAME_SORT_KEY,
    );
    if (byName !== 0) {
      return byName;
    }
  }
  return compareIds(left.id, right.id);
}
