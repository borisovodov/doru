import type { FactType } from '@doru/domain';
import { isFactType } from '@doru/domain';
import { parseAgentDate } from '../dates';
import { childSummary, factView, personSummary, type FamilyView } from '../present';
import { familyView } from './family';
import type { Handler } from './types';

function normalizeSearch(query: string | undefined): string | undefined {
  if (!query) {
    return undefined;
  }
  const trimmed = query.trim();
  if (trimmed === '' || /^[\s*?%]*$/.test(trimmed)) {
    return undefined;
  }
  return trimmed.replace(/[*?%]/g, ' ').trim() || undefined;
}

function normalizedFactType(value: string | undefined): FactType | undefined {
  const trimmed = value?.trim();
  if (trimmed === undefined || trimmed === '') {
    return undefined;
  }
  const upper = trimmed.toUpperCase();
  if (!isFactType(upper)) {
    throw new Error(`Unknown fact type: ${trimmed}`);
  }
  return upper;
}

export const treeQuery: Handler<'tree_query'> = (service, args) => {
  const search = normalizeSearch(args.query);
  const limit = args.limit ?? 20;
  const offset = args.offset ?? 0;
  const factType = normalizedFactType(args.factType);
  const factValue = args.factValue?.trim();
  const dateBeforeText = args.dateBefore?.trim();
  const dateAfterText = args.dateAfter?.trim();
  const dateBefore = dateBeforeText ? parseAgentDate(dateBeforeText) : undefined;
  const dateAfter = dateAfterText ? parseAgentDate(dateAfterText) : undefined;
  const hasFactFilters =
    factType !== undefined ||
    (factValue !== undefined && factValue !== '') ||
    dateBefore !== undefined ||
    dateAfter !== undefined;
  const result = service.searchPersons({
    ...(search !== undefined ? { search } : {}),
    ...(args.sex !== undefined ? { sex: args.sex } : {}),
    ...(factType !== undefined ? { factType } : {}),
    ...(factValue !== undefined && factValue !== '' ? { factValue } : {}),
    ...(dateBefore !== undefined ? { dateBefore } : {}),
    ...(dateAfter !== undefined ? { dateAfter } : {}),
    limit,
    offset,
  });
  return {
    items: result.matches.map(({ person, facts }) => ({
      ...personSummary(person, person.id),
      ...(hasFactFilters ? { matchedFacts: facts.map((fact) => factView(fact)) } : {}),
    })),
    offset,
    limit,
    hasMore: result.hasMore,
  };
};

export const treeGet: Handler<'tree_get'> = (service, args) => {
  const person = service.getPerson(args.personId);
  if (person === undefined) {
    throw new Error(`Person not found: ${args.personId}`);
  }
  const families: FamilyView[] = service.listFamiliesForPerson(person.id).map((family) => {
    const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
    return {
      id: family.id,
      partners: family.partners.map((id) => personSummary(service.getPerson(id), id)),
      children: family.children.map((childId) =>
        childSummary(service.getPerson(childId), childLinks.get(childId), childId),
      ),
      facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact)),
    };
  });
  return {
    person: {
      id: person.id,
      sex: person.sex,
      names: person.names,
      facts: person.facts.map((fact) => factView(fact)),
    },
    families,
  };
};

export const treeStats: Handler<'tree_stats'> = (service) => service.stats();

export const familyGet: Handler<'family_get'> = (service, args) => {
  const family = service.getFamily(args.familyId);
  if (family === undefined) {
    throw new Error(`Family not found: ${args.familyId}`);
  }
  return { family: familyView(service, family) };
};
