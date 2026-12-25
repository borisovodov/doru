import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  DateComponent,
  DateSortKey,
  DateValue,
  FactRecord,
  FactType,
  FamilyRecord,
  MediaLinkRecord,
  MediaRecord,
  NoteRecord,
  PersonCounts,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  Sex,
  SourceRecord,
  TaskRecord,
  TaskTargetLink,
  GenealogyStats,
} from '@doru/domain';
import { compareDateSortKeys, dateSortKey, foldCase, invalidError, isFactType, isVisibleMedia } from '@doru/domain';
import type { PersonQuery } from '@doru/store/internal';
import type { ServiceContext } from './context';
import { targetExists } from './context';

export interface PersonFactQuery {
  search?: string | undefined;
  sex?: Sex | undefined;
  factType?: FactType | undefined;
  factValue?: string | undefined;
  dateBefore?: DateValue | undefined;
  dateAfter?: DateValue | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

interface PersonFactMatch {
  person: PersonRecord;
  /** Matching person facts in storage order (empty when no fact filters were applied). */
  facts: FactRecord[];
}

export interface PersonFactSearchResult {
  matches: PersonFactMatch[];
  hasMore: boolean;
}

const JULIAN_MONTH_LENGTHS: Readonly<Record<string, number>> = {
  JAN: 31,
  FEB: 28,
  MAR: 31,
  APR: 30,
  MAY: 31,
  JUN: 30,
  JUL: 31,
  AUG: 31,
  SEP: 30,
  OCT: 31,
  NOV: 30,
  DEC: 31,
};

/**
 * A partial Julian date compares on its native fields for display order, but
 * filters compare it on the Gregorian chronology like full Julian dates.
 */
function julianPartialBoundary(
  component: DateComponent,
  kind: DateValue['kind'],
  side: 'start' | 'end',
): DateSortKey | undefined {
  if (component.year === undefined || component.day !== undefined || kind === 'after') {
    return undefined;
  }
  let month: string;
  let day: number;
  if (component.month === undefined) {
    month = side === 'start' ? 'JAN' : 'DEC';
    day = side === 'start' ? 1 : 31;
  } else {
    const upper = component.month.toUpperCase();
    const base = JULIAN_MONTH_LENGTHS[upper];
    if (base === undefined) {
      return undefined;
    }
    const max = upper === 'FEB' && component.year % 4 === 0 ? 29 : base;
    month = upper;
    day = side === 'start' ? 1 : max;
  }
  return dateSortKey({
    kind,
    calendar: 'julian',
    component: { year: component.year, month, day },
  });
}

function factDateRange(date: DateValue | undefined): { start?: DateSortKey; end?: DateSortKey } {
  if (date === undefined) {
    return {};
  }
  const primary = date.component?.year !== undefined ? date.component : date.end !== undefined ? date.end : undefined;
  let start = dateSortKey(date);
  if (date.calendar === 'julian' && primary !== undefined) {
    const boundary = julianPartialBoundary(primary, date.kind, 'start');
    if (boundary !== undefined) {
      start = boundary;
    }
  }
  let end = start;
  if (date.end !== undefined) {
    let endKey = dateSortKey({
      kind: 'exact',
      component: date.end,
      ...(date.calendar !== undefined ? { calendar: date.calendar } : {}),
    });
    if (date.calendar === 'julian') {
      const boundary = julianPartialBoundary(date.end, 'exact', 'end');
      if (boundary !== undefined) {
        endKey = boundary;
      }
    }
    if (endKey !== undefined) {
      end = endKey;
    }
  } else if (
    date.calendar === 'julian' &&
    primary !== undefined &&
    (date.kind === 'exact' || date.kind === 'about' || date.kind === 'calculated' || date.kind === 'estimated')
  ) {
    const boundary = julianPartialBoundary(primary, date.kind, 'end');
    if (boundary !== undefined) {
      end = boundary;
    }
  }
  return {
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  };
}

/** A bare-year filter bound covers the whole year: start for "before", end for "after". */
function dateFilterBound(date: DateValue, side: 'before' | 'after'): DateSortKey | undefined {
  const component = date.component ?? date.end;
  if (component === undefined || component.year === undefined) {
    return undefined;
  }
  if (component.month === undefined) {
    const calendar = date.calendar;
    if (calendar === undefined || calendar === '' || calendar === 'gregorian') {
      return side === 'before'
        ? { year: component.year, month: 1, day: 1, bound: 1 }
        : { year: component.year, month: 12, day: 31, bound: 1 };
    }
    const boundary =
      calendar === 'french_republican'
        ? side === 'before'
          ? { month: 'VEND', day: 1 }
          : { month: 'COMP', day: 6 }
        : calendar === 'hebrew'
          ? side === 'before'
            ? { month: 'TSH', day: 1 }
            : { month: 'ELL', day: 30 }
          : side === 'before'
            ? { month: 'JAN', day: 1 }
            : { month: 'DEC', day: 31 };
    return dateSortKey({ kind: 'exact', calendar, component: { year: component.year, ...boundary } });
  }
  if (date.calendar === 'julian' && component.day === undefined) {
    const boundary = julianPartialBoundary(component, date.kind, side === 'before' ? 'start' : 'end');
    if (boundary !== undefined) {
      return boundary;
    }
  }
  return dateSortKey(date);
}

export function listPersons(ctx: ServiceContext, options: PersonQuery = {}): PersonRecord[] {
  return ctx.repo.listPersons(options);
}

export function listAllPersons(ctx: ServiceContext): PersonRecord[] {
  return ctx.repo.listAllPersons();
}

export function getPerson(ctx: ServiceContext, id: string): PersonRecord | undefined {
  return ctx.repo.getPerson(id);
}

export function getFamily(ctx: ServiceContext, id: string): FamilyRecord | undefined {
  return ctx.repo.getFamily(id);
}

export function getFact(ctx: ServiceContext, id: string): FactRecord | undefined {
  return ctx.repo.getFact(id);
}

export function getSource(ctx: ServiceContext, id: string): SourceRecord | undefined {
  return ctx.repo.getSource(id);
}

export function getPlace(ctx: ServiceContext, id: string): PlaceRecord | undefined {
  return ctx.repo.getPlace(id);
}

export function getMedia(ctx: ServiceContext, id: string): MediaRecord | undefined {
  return ctx.repo.getMedia(id);
}

export function getRepository(ctx: ServiceContext, id: string): RepositoryRecord | undefined {
  return ctx.repo.getRepository(id);
}

export function getAddress(ctx: ServiceContext, id: string): AddressRecord | undefined {
  return ctx.repo.getAddress(id);
}

/**
 * Searches persons by name/sex and optionally by their person facts: type,
 * value text and date bounds. Fact filters are inclusive of the date text;
 * a bare year bound means before the start of that year for dateBefore and
 * after the end of that year for dateAfter. Negated facts are not matched.
 */
export function searchPersons(ctx: ServiceContext, options: PersonFactQuery = {}): PersonFactSearchResult {
  const limit = options.limit ?? 20;
  const offset = options.offset ?? 0;
  let factType = options.factType as string | undefined;
  if (factType !== undefined) {
    const trimmed = factType.trim();
    if (trimmed === '') {
      factType = undefined;
    } else {
      const upper = trimmed.toUpperCase();
      if (!isFactType(upper)) {
        throw invalidError('factType', `Unknown fact type: ${trimmed}`);
      }
      factType = upper;
    }
  }
  const valueTerms = (options.factValue ?? '')
    .trim()
    .split(/\s+/)
    .filter((term) => term !== '')
    .map((term) => foldCase(term));
  const hasFactFilters =
    factType !== undefined ||
    valueTerms.length > 0 ||
    options.dateBefore !== undefined ||
    options.dateAfter !== undefined;
  if (!hasFactFilters) {
    const persons = listPersons(ctx, {
      ...(options.search !== undefined ? { search: options.search } : {}),
      ...(options.sex !== undefined ? { sex: options.sex } : {}),
      limit: limit + 1,
      offset,
    });
    return {
      matches: persons.slice(0, limit).map((person) => ({ person, facts: [] })),
      hasMore: persons.length > limit,
    };
  }

  const beforeKey = options.dateBefore !== undefined ? dateFilterBound(options.dateBefore, 'before') : undefined;
  if (options.dateBefore !== undefined && beforeKey === undefined) {
    throw invalidError('dateBefore', 'dateBefore needs a date with a year');
  }
  const afterKey = options.dateAfter !== undefined ? dateFilterBound(options.dateAfter, 'after') : undefined;
  if (options.dateAfter !== undefined && afterKey === undefined) {
    throw invalidError('dateAfter', 'dateAfter needs a date with a year');
  }
  const matchedFacts = new Map<string, FactRecord[]>();
  const earliestByPerson = new Map<string, DateSortKey>();
  for (const fact of ctx.repo.listPersonFactsForSearch(factType as FactType | undefined)) {
    if (fact.personId === undefined || fact.negation === true) {
      continue;
    }
    if (factType !== undefined && fact.type !== factType) {
      continue;
    }
    if (valueTerms.length > 0) {
      const haystack = fact.value !== undefined ? foldCase(fact.value) : '';
      if (!valueTerms.every((term) => haystack.includes(term))) {
        continue;
      }
    }
    const { start: startKey, end: endKey } = factDateRange(fact.date);
    if (beforeKey !== undefined && (startKey === undefined || compareDateSortKeys(startKey, beforeKey) >= 0)) {
      continue;
    }
    if (afterKey !== undefined && (endKey === undefined || compareDateSortKeys(endKey, afterKey) <= 0)) {
      continue;
    }
    if (startKey !== undefined) {
      const currentEarliest = earliestByPerson.get(fact.personId);
      if (currentEarliest === undefined || compareDateSortKeys(startKey, currentEarliest) < 0) {
        earliestByPerson.set(fact.personId, startKey);
      }
    }
    const list = matchedFacts.get(fact.personId) ?? [];
    list.push(fact);
    matchedFacts.set(fact.personId, list);
  }
  if (matchedFacts.size === 0) {
    return { matches: [], hasMore: false };
  }
  const eligibleIds = ctx.repo.filterPersonIds([...matchedFacts.keys()], {
    ...(options.search !== undefined ? { search: options.search } : {}),
    ...(options.sex !== undefined ? { sex: options.sex } : {}),
  });
  const candidates = eligibleIds
    .flatMap((personId) => {
      const facts = matchedFacts.get(personId);
      return facts === undefined ? [] : [{ personId, facts, dateKey: earliestByPerson.get(personId) }];
    })
    .sort((left, right) => {
      const byDate = compareDateSortKeys(left.dateKey, right.dateKey);
      return byDate !== 0 ? byDate : left.personId.localeCompare(right.personId);
    });
  const page = candidates.slice(offset, offset + limit);
  const personById = new Map(
    ctx.repo.listPersonsByIds(page.map((entry) => entry.personId)).map((person) => [person.id, person]),
  );
  return {
    matches: page.flatMap(({ personId, facts }) => {
      const person = personById.get(personId);
      return person === undefined ? [] : [{ person, facts }];
    }),
    hasMore: candidates.length > offset + limit,
  };
}

export function listFamilies(ctx: ServiceContext): FamilyRecord[] {
  return ctx.repo.listFamilies();
}

/** Every family the person belongs to, as a partner or a child. */
export function listFamiliesForPerson(ctx: ServiceContext, personId: string): FamilyRecord[] {
  return ctx.repo.listFamiliesForPerson(personId);
}

export function stats(ctx: ServiceContext): GenealogyStats {
  return { persons: ctx.repo.countPersons(), families: ctx.repo.countFamilies() };
}

export function listNotes(ctx: ServiceContext): NoteRecord[] {
  return ctx.repo.listNotes();
}

export function listNotesFor(ctx: ServiceContext, targetType: string, targetId: string): NoteRecord[] {
  return ctx.repo.listNotesFor(targetType, targetId);
}

export function listSources(ctx: ServiceContext): SourceRecord[] {
  return ctx.repo.listSources();
}

export function listCitationsFor(
  ctx: ServiceContext,
  targetType: string,
  targetId: string,
): Array<{ id: string; source: SourceRecord }> {
  return ctx.repo.listCitationsFor(targetType, targetId);
}

export function listCitationRecordsFor(ctx: ServiceContext, targetType: string, targetId: string): CitationRecord[] {
  return ctx.repo.listCitationRecordsFor(targetType, targetId);
}

export function listAllCitations(ctx: ServiceContext): CitationRecord[] {
  return ctx.repo.listAllCitations();
}

export function listFactsFor(ctx: ServiceContext, personId?: string, familyId?: string): FactRecord[] {
  if (personId) {
    return ctx.repo.listFactsForPerson(personId);
  }
  if (familyId) {
    return ctx.repo.listFactsForFamily(familyId);
  }
  return [];
}

export function listAllFacts(ctx: ServiceContext): FactRecord[] {
  return ctx.repo.listAllFacts();
}

export function listMediaFor(ctx: ServiceContext, targetType: string, targetId: string): MediaRecord[] {
  return ctx.repo.listMediaFor(targetType, targetId);
}

export function listAllMedia(ctx: ServiceContext): MediaRecord[] {
  return ctx.repo.listAllMedia();
}

export function listMediaLinksFor(
  ctx: ServiceContext,
  targetType: string,
  targetId: string,
): Array<{ media: MediaRecord; link: MediaLinkRecord }> {
  return ctx.repo.listMediaLinksFor(targetType, targetId);
}

/** Badge counts (notes, citations, media) for a batch of persons. */
export function personCounts(ctx: ServiceContext, personIds: string[]): Record<string, PersonCounts> {
  const counts: Record<string, PersonCounts> = {};
  for (const personId of personIds) {
    counts[personId] = {
      notes: ctx.repo.listNotesFor('person', personId).length,
      sources: ctx.repo.listCitationsFor('person', personId).length,
      media: ctx.repo.listMediaFor('person', personId).filter(isVisibleMedia).length,
    };
  }
  return counts;
}

export function listPlaces(ctx: ServiceContext): PlaceRecord[] {
  return ctx.repo.listPlaces();
}

export function listPlacesByIds(ctx: ServiceContext, ids: readonly string[]): PlaceRecord[] {
  return ctx.repo.listPlacesByIds(ids);
}

export function listFactsForPlace(ctx: ServiceContext, placeId: string): FactRecord[] {
  return ctx.repo.listFactsForPlace(placeId);
}

export function listContactsFor(ctx: ServiceContext, targetType: string, targetId: string): ContactRecord[] {
  return ctx.repo.listContactsFor(targetType, targetId);
}

export function listAllContacts(ctx: ServiceContext): ContactRecord[] {
  return ctx.repo.listAllContacts();
}

export function listRepositories(ctx: ServiceContext): RepositoryRecord[] {
  return ctx.repo.listRepositories();
}

export function listAddresses(ctx: ServiceContext): AddressRecord[] {
  return ctx.repo.listAddresses();
}

export function listTasks(ctx: ServiceContext): TaskRecord[] {
  return ctx.repo.listTasks();
}

export function listTasksFor(ctx: ServiceContext, targetType: string, targetId: string): TaskRecord[] {
  return ctx.repo.listTasksFor(targetType, targetId);
}

export function listTaskLinksFor(ctx: ServiceContext, targetType: string, targetId: string): TaskTargetLink[] {
  return ctx.repo.listTaskLinksFor(targetType, targetId);
}

export function targetExistsQuery(ctx: ServiceContext, targetType: string, targetId: string): boolean {
  return targetExists(ctx, targetType, targetId);
}
