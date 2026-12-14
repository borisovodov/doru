/**
 * The closed set of fact types the application stores.
 *
 * A fact type is a GEDCOM 7 event or attribute tag. `EVEN` and `FACT` are
 * deliberately absent: they are generic containers that require a `TYPE`
 * subtype, and the application does not store subtypes. `IDNO` is absent
 * because GEDCOM 7 requires a `TYPE` for it and `SSN` covers the common
 * social-security case.
 */

/** GEDCOM 7 individual events, in the specification order. */
export const PERSON_EVENT_TYPES = [
  'ADOP',
  'BAPM',
  'BARM',
  'BASM',
  'BIRT',
  'BLES',
  'BURI',
  'CENS',
  'CHR',
  'CHRA',
  'CONF',
  'CREM',
  'DEAT',
  'EMIG',
  'FCOM',
  'GRAD',
  'IMMI',
  'NATU',
  'ORDN',
  'PROB',
  'RETI',
  'WILL',
] as const;

/** GEDCOM 7 individual attributes, excluding `IDNO` (it requires a TYPE). */
export const PERSON_ATTRIBUTE_TYPES = [
  'CAST',
  'DSCR',
  'EDUC',
  'NATI',
  'NCHI',
  'NMR',
  'OCCU',
  'PROP',
  'RELI',
  'RESI',
  'SSN',
  'TITL',
] as const;

/** GEDCOM 7 family events; `CENS` also exists on a person. */
export const FAMILY_EVENT_TYPES = [
  'ANUL',
  'CENS',
  'DIV',
  'DIVF',
  'ENGA',
  'MARB',
  'MARC',
  'MARL',
  'MARR',
  'MARS',
] as const;

/** GEDCOM 7 family attributes; both also exist on a person. */
export const FAMILY_ATTRIBUTE_TYPES = ['NCHI', 'RESI'] as const;

export const PERSON_FACT_TYPES = [...PERSON_EVENT_TYPES, ...PERSON_ATTRIBUTE_TYPES] as const;
export const FAMILY_FACT_TYPES = [...FAMILY_EVENT_TYPES, ...FAMILY_ATTRIBUTE_TYPES] as const;

export type PersonEventType = (typeof PERSON_EVENT_TYPES)[number];
export type PersonAttributeType = (typeof PERSON_ATTRIBUTE_TYPES)[number];
export type FamilyEventType = (typeof FAMILY_EVENT_TYPES)[number];
export type FamilyAttributeType = (typeof FAMILY_ATTRIBUTE_TYPES)[number];
export type PersonFactType = PersonEventType | PersonAttributeType;
export type FamilyFactType = FamilyEventType | FamilyAttributeType;
export type FactType = PersonFactType | FamilyFactType;
export type EventFactType = PersonEventType | FamilyEventType;
export type AttributeFactType = PersonAttributeType | FamilyAttributeType;
export type FactOwnerKind = 'person' | 'family';

/** Every stored fact type, unique, in the person-list order. */
export const FACT_TYPES: readonly FactType[] = Array.from(
  new Set<string>([...PERSON_FACT_TYPES, ...FAMILY_FACT_TYPES]),
) as FactType[];

/** Every fact type that can carry a GEDCOM `NO` negation. */
export const EVENT_FACT_TYPES: readonly EventFactType[] = Array.from(
  new Set<string>([...PERSON_EVENT_TYPES, ...FAMILY_EVENT_TYPES]),
) as EventFactType[];

const FACT_TYPE_SET: ReadonlySet<string> = new Set(FACT_TYPES);
const EVENT_FACT_TYPE_SET: ReadonlySet<string> = new Set(EVENT_FACT_TYPES);
const PERSON_FACT_TYPE_SET: ReadonlySet<string> = new Set(PERSON_FACT_TYPES);
const FAMILY_FACT_TYPE_SET: ReadonlySet<string> = new Set(FAMILY_FACT_TYPES);
const PERSON_EVENT_TYPE_SET: ReadonlySet<string> = new Set(PERSON_EVENT_TYPES);
const FAMILY_EVENT_TYPE_SET: ReadonlySet<string> = new Set(FAMILY_EVENT_TYPES);

export function isFactType(value: string): value is FactType {
  return FACT_TYPE_SET.has(value);
}

export function isFactTypeForOwner(value: string, owner: FactOwnerKind): value is FactType {
  return (owner === 'person' ? PERSON_FACT_TYPE_SET : FAMILY_FACT_TYPE_SET).has(value);
}

export function isEventFactType(value: string): value is EventFactType {
  return EVENT_FACT_TYPE_SET.has(value);
}

export function isEventFactTypeForOwner(value: string, owner: FactOwnerKind): value is EventFactType {
  return (owner === 'person' ? PERSON_EVENT_TYPE_SET : FAMILY_EVENT_TYPE_SET).has(value);
}

export function factTypesForOwner(owner: FactOwnerKind): readonly FactType[] {
  return owner === 'person' ? PERSON_FACT_TYPES : FAMILY_FACT_TYPES;
}

/** The events a new event can use for the given owner. */
export function eventTypesForOwner(owner: FactOwnerKind): readonly EventFactType[] {
  return owner === 'person' ? PERSON_EVENT_TYPES : FAMILY_EVENT_TYPES;
}

/** The attributes a new fact can use for the given owner. */
export function attributeTypesForOwner(owner: FactOwnerKind): readonly AttributeFactType[] {
  return owner === 'person' ? PERSON_ATTRIBUTE_TYPES : FAMILY_ATTRIBUTE_TYPES;
}

/** The type a new fact starts with when the owner or an invalid type changes. */
export function defaultFactTypeForOwner(owner: FactOwnerKind): FactType {
  return owner === 'person' ? 'BIRT' : 'MARR';
}
