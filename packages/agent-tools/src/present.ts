import type {
  CitationRecord,
  FactRecord,
  FamilyChildLink,
  PersonName,
  PersonRecord,
  PlaceRecord,
  Sex,
} from '@doru/domain';
import { defaultName, factYear, namePayload, placeName } from '@doru/domain';
import { formatAgentDate } from './dates';

export interface PersonSummary {
  id: string;
  name: string;
  sex: Sex;
  birthYear?: number;
  deathYear?: number;
}

export interface FactView {
  id: string;
  type: string;
  value?: string;
  negation?: boolean;
  date?: string;
  place?: string;
  agency?: string;
  religiousAffiliation?: string;
  cause?: string;
}

function displayNameOf(person: PersonRecord | undefined): string {
  if (person === undefined) {
    return '?';
  }
  const name = defaultName(person.names);
  if (name === undefined) {
    return person.id;
  }
  const payload = namePayload(name);
  return payload !== '' ? payload : person.id;
}

export function personSummary(person: PersonRecord | undefined, fallbackId: string): PersonSummary {
  if (person === undefined) {
    return { id: fallbackId, name: fallbackId, sex: 'U' };
  }
  const birthYear = factYear(person, 'BIRT');
  const deathYear = factYear(person, 'DEAT');
  return {
    id: person.id,
    name: displayNameOf(person),
    sex: person.sex,
    ...(birthYear !== undefined ? { birthYear } : {}),
    ...(deathYear !== undefined ? { deathYear } : {}),
  };
}

export function factView(fact: FactRecord, placeById: ReadonlyMap<string, PlaceRecord>): FactView {
  const date = formatAgentDate(fact.date);
  const place = fact.placeId !== undefined ? placeName(placeById.get(fact.placeId)) : '';
  return {
    id: fact.id,
    type: fact.type,
    ...(fact.value !== undefined ? { value: fact.value } : {}),
    ...(fact.negation === true ? { negation: true } : {}),
    ...(date !== undefined ? { date } : {}),
    ...(place !== '' ? { place } : {}),
    ...(fact.agency !== undefined ? { agency: fact.agency } : {}),
    ...(fact.religiousAffiliation !== undefined ? { religiousAffiliation: fact.religiousAffiliation } : {}),
    ...(fact.cause !== undefined ? { cause: fact.cause } : {}),
  };
}

export interface ChildSummary extends PersonSummary {
  parent1Relation?: string;
  parent2Relation?: string;
}

export interface FamilyView {
  id: string;
  partners: PersonSummary[];
  children: ChildSummary[];
  facts: FactView[];
}

export interface CitationView {
  id: string;
  sourceId: string;
  sourceTitle?: string;
  page?: string;
  text?: string;
  quality?: number;
}

export function citationView(citation: CitationRecord, sourceTitle: string | undefined): CitationView {
  return {
    id: citation.id,
    sourceId: citation.sourceId,
    ...(sourceTitle !== undefined ? { sourceTitle } : {}),
    ...(citation.page !== undefined ? { page: citation.page } : {}),
    ...(citation.text !== undefined ? { text: citation.text } : {}),
    ...(citation.quality !== undefined ? { quality: citation.quality } : {}),
  };
}

export function childSummary(
  person: PersonRecord | undefined,
  link: FamilyChildLink | undefined,
  fallbackId: string,
): ChildSummary {
  const summary = personSummary(person, fallbackId);
  return {
    ...summary,
    ...(link?.parent1Relation !== undefined ? { parent1Relation: link.parent1Relation } : {}),
    ...(link?.parent2Relation !== undefined ? { parent2Relation: link.parent2Relation } : {}),
  };
}

export function normalizeText(value: string | null | undefined): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

const NAME_FIELDS = [
  'namePrefix',
  'givenName',
  'middleName',
  'patronymic',
  'surnamePrefix',
  'surname',
  'nameSuffix',
  'nickname',
] as const;

type NameField = (typeof NAME_FIELDS)[number];

export type NameFields = Partial<Pick<PersonName, NameField | 'type'>>;

/** Builds a fresh stored name, generating the addressable id. */
export function newPersonName(input: NameFields): PersonName {
  const name: PersonName = { id: crypto.randomUUID() };
  if (input.type !== undefined) {
    name.type = input.type;
  }
  for (const field of NAME_FIELDS) {
    const value = normalizeText(input[field]);
    if (value !== undefined) {
      name[field] = value;
    }
  }
  return name;
}

/**
 * Applies an input name patch to a stored name. Only keys present in the
 * input change; an empty string clears an optional field. The stored id and
 * type survive unless the input names a type.
 */
export function patchPersonName(existing: PersonName, input: NameFields): PersonName {
  const next: PersonName = { id: existing.id };
  const type = input.type !== undefined ? input.type : existing.type;
  if (type !== undefined) {
    next.type = type;
  }
  for (const field of NAME_FIELDS) {
    const value = input[field] !== undefined ? normalizeText(input[field]) : existing[field];
    if (value !== undefined) {
      next[field] = value;
    }
  }
  return next;
}

/** Whether a name carries at least one non-empty text field. */
export function nameHasContent(name: PersonName): boolean {
  return namePayload(name) !== '' || normalizeText(name.nickname) !== undefined;
}
