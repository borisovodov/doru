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
import { factYear, formatDateValueText, personDisplayName, placeDisplayName, sortNames } from '@doru/domain';

/** Localized names used in agent tool replies. */
export interface AgentPersonLabels {
  /** Placeholder for an existing person with no usable name. */
  unnamed: string;
  /** Placeholder for a referenced person missing from the tree. */
  missing: string;
}

export interface AgentToolLabels {
  person: AgentPersonLabels;
}

/** English fallback labels for tests and external MCP clients. */
export const DEFAULT_AGENT_TOOL_LABELS: AgentToolLabels = {
  person: {
    unnamed: 'Unnamed person',
    missing: 'Missing person',
  },
};

export interface PersonSummary {
  id: string;
  name: string;
  sex: Sex;
  birthYear?: number;
  deathYear?: number;
}

/** A person mutation result: summary plus structured names with their ids. */
export interface PersonStateView extends PersonSummary {
  names: PersonName[];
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
  place?: string;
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

export function personSummary(
  person: NewRecord<PersonRecord> | undefined,
  fallbackId: string,
  labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
): PersonSummary {
  if (person === undefined) {
    return { id: fallbackId, name: labels.person.missing, sex: 'U' };
  }
  const birthYear = factYear(person, 'BIRT');
  const deathYear = factYear(person, 'DEAT');
  return {
    id: person.id,
    name: personDisplayName(person) ?? labels.person.unnamed,
    sex: person.sex,
    ...(birthYear !== undefined ? { birthYear } : {}),
    ...(deathYear !== undefined ? { deathYear } : {}),
  };
}

/**
 * State returned by person mutations: the display summary plus every stored
 * name in canonical order, so the model can verify what was stored and reuse
 * exact name ids for follow-up edits.
 */
export function personStateView(
  person: NewRecord<PersonRecord> | undefined,
  fallbackId: string,
  labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
): PersonStateView {
  return {
    ...personSummary(person, fallbackId, labels),
    names: person === undefined ? [] : sortNames(person.names),
  };
}

/**
 * Loads the display text for every linked place in one batch and returns a
 * resolver for the given facts, avoiding a place lookup per fact.
 */
export function placeTextLookup(
  service: GenealogyService,
  facts: readonly FactRecord[],
): (fact: FactRecord) => string | undefined {
  const placeIds: string[] = [];
  for (const fact of facts) {
    if (fact.placeId !== undefined) {
      placeIds.push(fact.placeId);
    }
  }
  const names = new Map<string, string>();
  for (const place of service.getPlaces(placeIds)) {
    const name = placeDisplayName(place);
    if (name !== undefined) {
      names.set(place.id, name);
    }
  }
  return (fact) => (fact.placeId === undefined ? undefined : names.get(fact.placeId));
}

/** The display text of one fact's linked place, when the place still exists. */
export function factPlaceText(service: GenealogyService, fact: FactRecord): string | undefined {
  return fact.placeId === undefined ? undefined : placeDisplayName(service.getPlace(fact.placeId));
}

export function factView(fact: FactRecord, place?: string): FactView {
  const date = formatDateValueText(fact.date);
  return {
    id: fact.id,
    type: fact.type,
    ...(fact.value !== undefined ? { value: fact.value } : {}),
    ...(fact.negation === true ? { negation: true } : {}),
    ...(date !== undefined ? { date } : {}),
    ...(place !== undefined ? { place } : {}),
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
  labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
): ChildSummary {
  const summary = personSummary(person, fallbackId, labels);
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
export function familyView(
  service: GenealogyService,
  family: FamilyRecord,
  labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
): FamilyView {
  const partnerLinks = new Map((family.partnerLinks ?? []).map((link) => [link.personId, link]));
  const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
  const facts = service.listFactsFor(undefined, family.id);
  const placeTextFor = placeTextLookup(service, facts);
  return {
    id: family.id,
    partners: family.partners.map((id) => {
      const summary = personSummary(service.getPerson(id), id, labels);
      const link = partnerLinks.get(id);
      return link !== undefined ? { ...summary, linkId: link.id } : summary;
    }),
    children: family.children.map((childId) =>
      childSummary(service.getPerson(childId), childLinks.get(childId), childId, family.partners, labels),
    ),
    facts: facts.map((fact) => factView(fact, placeTextFor(fact))),
  };
}

export function personDetailView(service: GenealogyService, person: PersonRecord): PersonDetailView {
  const placeTextFor = placeTextLookup(service, person.facts);
  return {
    id: person.id,
    sex: person.sex,
    names: sortNames(person.names),
    facts: person.facts.map((fact) => factView(fact, placeTextFor(fact))),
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

export function personRelationsView(
  service: GenealogyService,
  person: PersonRecord,
  labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
): PersonRelationsView {
  const families: PersonFamilyView[] = [];
  for (const family of service.listFamiliesForPerson(person.id)) {
    const view = familyView(service, family, labels);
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
