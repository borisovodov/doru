import { foldCase, mediaDisplayName, placeName } from '@doru/domain';
import type { PlaceRecord } from '@doru/domain';
import { childSummary, citationView, factView, personSummary, type FamilyView } from '../present';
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

function placesById(service: { listPlaces(): PlaceRecord[] }): Map<string, PlaceRecord> {
  return new Map(service.listPlaces().map((place) => [place.id, place]));
}

export const treeQuery: Handler<'tree_query'> = (service, args) => {
  const search = normalizeSearch(args.query);
  const limit = args.limit ?? 20;
  const offset = args.offset ?? 0;
  const persons = service.listPersons({
    ...(search !== undefined ? { search } : {}),
    ...(args.sex !== undefined ? { sex: args.sex } : {}),
    limit: limit + 1,
    offset,
  });
  const hasMore = persons.length > limit;
  return {
    items: persons.slice(0, limit).map((person) => personSummary(person, person.id)),
    offset,
    limit,
    hasMore,
  };
};

export const treeGet: Handler<'tree_get'> = (service, args) => {
  const person = service.getPerson(args.personId);
  if (person === undefined) {
    throw new Error(`Person not found: ${args.personId}`);
  }
  const places = placesById(service);
  const families: FamilyView[] = service.listFamiliesForPerson(person.id).map((family) => {
    const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
    return {
      id: family.id,
      partners: family.partners.map((id) => personSummary(service.getPerson(id), id)),
      children: family.children.map((childId) =>
        childSummary(service.getPerson(childId), childLinks.get(childId), childId),
      ),
      facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact, places)),
    };
  });
  const sourceTitles = new Map(service.listSources().map((source) => [source.id, source.title]));
  const citations = service
    .listCitationRecordsFor('person', person.id)
    .map((citation) => citationView(citation, sourceTitles.get(citation.sourceId)));
  const notes = service.listNotesFor('person', person.id).map((note) => ({ id: note.id, text: note.text }));
  const media = service.listMediaFor('person', person.id).map((entry) => ({
    id: entry.id,
    title: mediaDisplayName(entry) ?? entry.id,
  }));
  const tasks = service.listTasksFor('person', person.id).map((task) => ({
    id: task.id,
    text: task.text,
    status: task.status,
    priority: task.priority,
  }));
  return {
    person: {
      id: person.id,
      sex: person.sex,
      names: person.names,
      facts: person.facts.map((fact) => factView(fact, places)),
    },
    families,
    notes,
    citations,
    media,
    tasks,
  };
};

export const treeStats: Handler<'tree_stats'> = (service) => service.stats();

export const familyGet: Handler<'family_get'> = (service, args) => {
  const family = service.getFamily(args.familyId);
  if (family === undefined) {
    throw new Error(`Family not found: ${args.familyId}`);
  }
  const places = placesById(service);
  const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
  return {
    family: {
      id: family.id,
      partners: family.partners.map((id) => personSummary(service.getPerson(id), id)),
      children: family.children.map((childId) =>
        childSummary(service.getPerson(childId), childLinks.get(childId), childId),
      ),
      facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact, places)),
    },
  };
};

export const placesQuery: Handler<'places_query'> = (service, args) => {
  const terms = (args.query ?? '')
    .trim()
    .split(/\s+/)
    .filter((term) => term !== '')
    .map((term) => foldCase(term));
  const limit = args.limit ?? 20;
  const matches = service.listPlaces().filter((place) => {
    if (terms.length === 0) {
      return true;
    }
    const haystack = foldCase(placeName(place));
    return terms.every((term) => haystack.includes(term));
  });
  return {
    items: matches.slice(0, limit).map((place) => ({ id: place.id, name: placeName(place) })),
    hasMore: matches.length > limit,
  };
};
