import type { FactType } from '@doru/domain';
import { GenealogyError, normalizeText, parseDateValueText } from '@doru/domain';
import {
  factView,
  familyView,
  personDetailView,
  personRelationsView,
  personSummary,
  placeTextLookup,
} from '../present';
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

function parseOptionalDateText(
  value: string | undefined,
  field: 'dateBefore' | 'dateAfter',
): ReturnType<typeof parseDateValueText> | undefined {
  const text = normalizeText(value, field);
  if (text === undefined) {
    return undefined;
  }
  try {
    return parseDateValueText(text);
  } catch (error) {
    throw new GenealogyError({ code: 'invalid-date', field }, error instanceof Error ? error.message : String(error));
  }
}

export const queryPersons: Handler<'query_persons'> = (service, args, labels) => {
  const search = normalizeSearch(args.query);
  const limit = args.limit ?? 20;
  const offset = args.offset ?? 0;
  const dateBefore = parseOptionalDateText(args.dateBefore, 'dateBefore');
  const dateAfter = parseOptionalDateText(args.dateAfter, 'dateAfter');
  const factType = normalizeText(args.factType, 'factType');
  const factValue = normalizeText(args.factValue, 'factValue');
  const hasFactFilters =
    factType !== undefined || factValue !== undefined || dateBefore !== undefined || dateAfter !== undefined;
  const result = service.searchPersons({
    ...(search !== undefined ? { search } : {}),
    ...(args.sex !== undefined ? { sex: args.sex } : {}),
    ...(factType !== undefined ? { factType: factType as FactType } : {}),
    ...(factValue !== undefined ? { factValue } : {}),
    ...(dateBefore !== undefined ? { dateBefore } : {}),
    ...(dateAfter !== undefined ? { dateAfter } : {}),
    limit,
    offset,
  });
  const placeTextFor = placeTextLookup(
    service,
    result.matches.flatMap(({ facts }) => facts),
  );
  return {
    items: result.matches.map(({ person, facts }) => ({
      ...personSummary(person, person.id, labels),
      ...(hasFactFilters ? { matchedFacts: facts.map((fact) => factView(fact, placeTextFor(fact))) } : {}),
    })),
    offset,
    limit,
    hasMore: result.hasMore,
  };
};

export const getPerson: Handler<'get_person'> = (service, args, labels) => {
  const person = service.getPerson(args.personId);
  if (person === undefined) {
    throw new GenealogyError(
      { code: 'not-found', field: 'personId', params: { personId: args.personId } },
      `Person not found: ${args.personId}`,
    );
  }
  return {
    person: personDetailView(service, person),
    ...personRelationsView(service, person, labels),
  };
};

export const getStats: Handler<'get_stats'> = (service) => service.stats();

export const getFamily: Handler<'get_family'> = (service, args, labels) => {
  const family = service.getFamily(args.familyId);
  if (family === undefined) {
    throw new GenealogyError(
      { code: 'not-found', field: 'familyId', params: { familyId: args.familyId } },
      `Family not found: ${args.familyId}`,
    );
  }
  return { family: familyView(service, family, labels) };
};
