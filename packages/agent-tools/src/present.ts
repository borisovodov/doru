import type { FactAdoptedBy, FactRecord, FamilyChildLink, NewRecord, PersonRecord, Sex } from '@doru/domain';
import { displayPersonName, factYear, formatDateValueText } from '@doru/domain';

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
  agency?: string;
  religiousAffiliation?: string;
  cause?: string;
  eventFamilyId?: string;
  adoptedBy?: FactAdoptedBy;
  adoptionPhrase?: string;
}

export function personSummary(person: NewRecord<PersonRecord> | undefined, fallbackId: string): PersonSummary {
  if (person === undefined) {
    return { id: fallbackId, name: fallbackId, sex: 'U' };
  }
  const birthYear = factYear(person, 'BIRT');
  const deathYear = factYear(person, 'DEAT');
  return {
    id: person.id,
    name: displayPersonName(person),
    sex: person.sex,
    ...(birthYear !== undefined ? { birthYear } : {}),
    ...(deathYear !== undefined ? { deathYear } : {}),
  };
}

export function factView(fact: FactRecord): FactView {
  const date = formatDateValueText(fact.date);
  return {
    id: fact.id,
    type: fact.type,
    ...(fact.value !== undefined ? { value: fact.value } : {}),
    ...(fact.negation === true ? { negation: true } : {}),
    ...(date !== undefined ? { date } : {}),
    ...(fact.agency !== undefined ? { agency: fact.agency } : {}),
    ...(fact.religiousAffiliation !== undefined ? { religiousAffiliation: fact.religiousAffiliation } : {}),
    ...(fact.cause !== undefined ? { cause: fact.cause } : {}),
    ...(fact.eventFamilyId !== undefined ? { eventFamilyId: fact.eventFamilyId } : {}),
    ...(fact.adoptedBy !== undefined ? { adoptedBy: fact.adoptedBy } : {}),
    ...(fact.adoptionPhrase !== undefined ? { adoptionPhrase: fact.adoptionPhrase } : {}),
  };
}

interface PartnerSummary extends PersonSummary {
  linkId?: string;
}

export interface ChildSummary extends PersonSummary {
  linkId?: string;
  parent1Relation?: string;
  parent2Relation?: string;
}

export interface FamilyView {
  id: string;
  partners: PartnerSummary[];
  children: ChildSummary[];
  facts: FactView[];
}

export function childSummary(
  person: PersonRecord | undefined,
  link: FamilyChildLink | undefined,
  fallbackId: string,
): ChildSummary {
  const summary = personSummary(person, fallbackId);
  return {
    ...summary,
    ...(link?.id !== undefined ? { linkId: link.id } : {}),
    ...(link?.parent1Relation !== undefined ? { parent1Relation: link.parent1Relation } : {}),
    ...(link?.parent2Relation !== undefined ? { parent2Relation: link.parent2Relation } : {}),
  };
}
