import type { GenealogyService } from '@doru/core';
import type {
  FactAdoptedBy,
  FactRecord,
  FamilyChildLink,
  FamilyRecord,
  NewRecord,
  PersonName,
  PersonRecord,
  Sex,
} from '@doru/domain';
import { displayPersonName, factYear, formatDateValueText } from '@doru/domain';

export interface PersonSummary {
  id: string;
  name: string;
  sex: Sex;
  birthYear?: number;
  deathYear?: number;
}

export interface PartnerSummary extends PersonSummary {
  linkId?: string;
}

export interface ParentRelationView {
  parentId: string;
  relation?: string;
}

export interface ChildSummary extends PersonSummary {
  linkId?: string;
  parentRelations?: ParentRelationView[];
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

export interface FamilyView {
  id: string;
  partners: PartnerSummary[];
  children: ChildSummary[];
  facts: FactView[];
}

export type PersonFamilyView =
  | {
      id: string;
      personRole: 'child';
      linkId?: string;
      parentRelations: ParentRelationView[];
      parents: PartnerSummary[];
      siblings: ChildSummary[];
      facts: FactView[];
    }
  | {
      id: string;
      personRole: 'partner';
      spouses: PartnerSummary[];
      children: ChildSummary[];
      facts: FactView[];
    };

export interface PersonDetailView {
  id: string;
  sex: Sex;
  names: PersonName[];
  facts: FactView[];
}

export interface PersonRelationsView {
  parents: PartnerSummary[];
  siblings: ChildSummary[];
  spouses: PartnerSummary[];
  children: ChildSummary[];
  families: PersonFamilyView[];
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

export function childSummary(
  person: NewRecord<PersonRecord> | undefined,
  link: FamilyChildLink | undefined,
  fallbackId: string,
  parentIds: readonly string[],
): ChildSummary {
  const summary = personSummary(person, fallbackId);
  const parentRelations: ParentRelationView[] = parentIds.map((parentId, index) => {
    const relation = index === 0 ? link?.parent1Relation : index === 1 ? link?.parent2Relation : undefined;
    return relation !== undefined ? { parentId, relation } : { parentId };
  });
  return {
    ...summary,
    ...(link?.id !== undefined ? { linkId: link.id } : {}),
    ...(parentRelations.length > 0 ? { parentRelations } : {}),
  };
}

/** Builds the shared family reply used by get_family, update_family and get_person. */
export function familyView(service: GenealogyService, family: FamilyRecord): FamilyView {
  const partnerLinks = new Map((family.partnerLinks ?? []).map((link) => [link.personId, link]));
  const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
  return {
    id: family.id,
    partners: family.partners.map((id) => {
      const summary = personSummary(service.getPerson(id), id);
      const link = partnerLinks.get(id);
      return link !== undefined ? { ...summary, linkId: link.id } : summary;
    }),
    children: family.children.map((childId) =>
      childSummary(service.getPerson(childId), childLinks.get(childId), childId, family.partners),
    ),
    facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact)),
  };
}

export function personDetailView(person: PersonRecord): PersonDetailView {
  return {
    id: person.id,
    sex: person.sex,
    names: person.names,
    facts: person.facts.map((fact) => factView(fact)),
  };
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) {
      return false;
    }
    seen.add(item.id);
    return true;
  });
}

export function personRelationsView(service: GenealogyService, person: PersonRecord): PersonRelationsView {
  const families: PersonFamilyView[] = [];
  for (const family of service.listFamiliesForPerson(person.id)) {
    const view = familyView(service, family);
    if (family.children.includes(person.id)) {
      const ownEntry = view.children.find((child) => child.id === person.id);
      families.push({
        id: family.id,
        personRole: 'child',
        ...(ownEntry?.linkId !== undefined ? { linkId: ownEntry.linkId } : {}),
        parentRelations: ownEntry?.parentRelations ?? [],
        parents: view.partners,
        siblings: view.children.filter((child) => child.id !== person.id),
        facts: view.facts,
      });
    }
    if (family.partners.includes(person.id)) {
      families.push({
        id: family.id,
        personRole: 'partner',
        spouses: view.partners.filter((partner) => partner.id !== person.id),
        children: view.children,
        facts: view.facts,
      });
    }
  }
  const parents: PartnerSummary[] = [];
  const siblings: ChildSummary[] = [];
  const spouses: PartnerSummary[] = [];
  const children: ChildSummary[] = [];
  for (const family of families) {
    if (family.personRole === 'child') {
      parents.push(...family.parents);
      siblings.push(...family.siblings);
    } else {
      spouses.push(...family.spouses);
      children.push(...family.children);
    }
  }
  return {
    parents: uniqueById(parents),
    siblings: uniqueById(siblings),
    spouses: uniqueById(spouses),
    children: uniqueById(children),
    families,
  };
}
