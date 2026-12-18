import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, MapPin, Users } from 'lucide-react';
import type { FactRecord, FamilyRecord, NewRecord, PersonRecord, PlaceRecord, SourceRecord } from '@doru/domain';
import {
  compareFamiliesByPartners,
  compareLabels,
  comparePersonsByName,
  compareText,
  foldCase,
  namePayload,
  placeName,
} from '@doru/domain';
import { Avatar } from '@doru/ui';
import { Chip, EntityRow, SearchField, SideBarEmpty, SideBarLayout, SideBarList } from '@doru/ui';
import { nls } from '../nls';
import { displayName, familyLabel, formatDate, initials, lifeSpan } from '@doru/ui/domain';
import { factTypeLabel } from '@doru/ui/domain/fact';
import './sidebar.css';

const MAX_PER_GROUP = 6;

/** A nonempty label for a place. */
function placeLabel(place: NewRecord<PlaceRecord>): string {
  return placeName(place) || place.id;
}

/** The person or family shown as the owner of a fact. */
function factOwner(
  fact: FactRecord,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  familyById: ReadonlyMap<string, NewRecord<FamilyRecord>>,
): string {
  if (fact.personId !== undefined) {
    return displayName(personById.get(fact.personId));
  }
  const family = fact.familyId !== undefined ? familyById.get(fact.familyId) : undefined;
  return family ? familyLabel(family, personById) : '?';
}

/**
 * The Search sidebar: a free-text query over persons, families, sources,
 * facts and places, grouped by entity kind. Person-family-fact results
 * open their person when clicked.
 */
export function SidebarSearch({
  persons,
  families,
  sources,
  facts,
  places,
  focusNonce,
  selected,
  onOpenPerson,
  onOpenFamily,
  onOpenSource,
  onOpenPlace,
}: {
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  sources: NewRecord<SourceRecord>[];
  facts: FactRecord[];
  places: NewRecord<PlaceRecord>[];
  /** Bumped by the shell when the Search view is selected; focuses the query field. */
  focusNonce: number;
  /** Entity ids whose tabs are active, highlighted in the result list. */
  selected?: { person?: string | undefined; family?: string | undefined; source?: string | undefined } | undefined;
  onOpenPerson: (personId: string) => void;
  onOpenFamily: (familyId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onOpenPlace: (placeId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const needle = foldCase(query.trim());

  useEffect(() => {
    if (focusNonce > 0) {
      inputRef.current?.focus();
    }
  }, [focusNonce]);

  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);
  const familyById = useMemo(() => new Map(families.map((family) => [family.id, family])), [families]);
  const placeById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);

  const result = useMemo(() => {
    if (needle === '') {
      return null;
    }
    const matches = (text: string | undefined): boolean => text !== undefined && foldCase(text).includes(needle);

    const matchedPersons = persons
      .filter((person) => person.names.some((name) => matches(namePayload(name)) || matches(name.nickname)))
      .sort(comparePersonsByName);

    const matchedFamilies = families
      .filter((family) =>
        [...family.partners, ...family.children].some((id) => matchedPersons.some((person) => person.id === id)),
      )
      .sort((left, right) => compareFamiliesByPartners(left, right, personById));

    const matchedSources = sources
      .filter(
        (source) =>
          matches(source.title) ||
          matches(source.author) ||
          matches(source.publication) ||
          matches(source.abbreviation),
      )
      .sort((left, right) => compareLabels(left.title ?? '', right.title ?? '') || compareText(left.id, right.id));

    const matchedFacts = facts
      .filter(
        (fact) =>
          matches(fact.type) ||
          matches(factTypeLabel(fact.type)) ||
          matches(fact.value) ||
          (fact.placeId !== undefined && matches(placeName(placeById.get(fact.placeId)))),
      )
      .sort(
        (left, right) =>
          compareLabels(
            left.value ?? factOwner(left, personById, familyById),
            right.value ?? factOwner(right, personById, familyById),
          ) || compareText(left.id, right.id),
      );

    const matchedPlaces = places
      .filter((place) => matches(placeName(place)))
      .sort((left, right) => compareLabels(placeName(left), placeName(right)) || compareText(left.id, right.id));

    return { matchedPersons, matchedFamilies, matchedSources, matchedFacts, matchedPlaces };
  }, [needle, persons, families, sources, facts, places, placeById, personById, familyById]);

  const empty =
    result !== null &&
    result.matchedPersons.length === 0 &&
    result.matchedFamilies.length === 0 &&
    result.matchedSources.length === 0 &&
    result.matchedFacts.length === 0 &&
    result.matchedPlaces.length === 0;

  const group = (title: string) => <p className="side-search-group">{title}</p>;

  const ownerOf = (fact: FactRecord): string | undefined => {
    if (fact.personId !== undefined) {
      return fact.personId;
    }
    return families.find((family) => family.id === fact.familyId)?.partners[0];
  };

  return (
    <SideBarLayout
      title={nls.t('workbench.activityBar.search')}
      subheader={
        <SearchField label={nls.t('features.search.field')} value={query} onChange={setQuery} inputRef={inputRef} />
      }
    >
      {result !== null && (
        <>
          {result.matchedPersons.length > 0 && (
            <>
              {group(nls.t('workbench.activityBar.people'))}
              <SideBarList>
                {result.matchedPersons.slice(0, MAX_PER_GROUP).map((person) => (
                  <li key={person.id}>
                    <EntityRow
                      selected={person.id === selected?.person}
                      iconVariant="plain"
                      icon={
                        <Avatar
                          initials={initials(person)}
                          tone={person.sex === 'M' ? 'male' : person.sex === 'F' ? 'female' : 'neutral'}
                          size="sm"
                          shape="circle"
                        />
                      }
                      title={displayName(person)}
                      subtitle={lifeSpan(person) !== '' ? lifeSpan(person) : null}
                      onClick={() => onOpenPerson(person.id)}
                    />
                  </li>
                ))}
              </SideBarList>
            </>
          )}
          {result.matchedFamilies.length > 0 && (
            <>
              {group(nls.t('workbench.activityBar.families'))}
              <SideBarList>
                {result.matchedFamilies.slice(0, MAX_PER_GROUP).map((family) => (
                  <li key={family.id}>
                    <EntityRow
                      selected={family.id === selected?.family}
                      icon={<Users size={15} aria-hidden="true" />}
                      title={familyLabel(family, personById)}
                      subtitle={nls.t('features.sidebar.children', family.children.length)}
                      onClick={() => onOpenFamily(family.id)}
                    />
                  </li>
                ))}
              </SideBarList>
            </>
          )}
          {result.matchedSources.length > 0 && (
            <>
              {group(nls.t('workbench.activityBar.sources'))}
              <SideBarList>
                {result.matchedSources.slice(0, MAX_PER_GROUP).map((source) => (
                  <li key={source.id}>
                    <EntityRow
                      selected={source.id === selected?.source}
                      icon={<BookOpenText size={15} aria-hidden="true" />}
                      title={source.title}
                      subtitle={source.author !== undefined ? source.author : null}
                      onClick={() => onOpenSource(source.id)}
                    />
                  </li>
                ))}
              </SideBarList>
            </>
          )}
          {result.matchedFacts.length > 0 && (
            <>
              {group(nls.t('workbench.activityBar.events'))}
              <SideBarList>
                {result.matchedFacts.slice(0, MAX_PER_GROUP).map((fact) => {
                  const ownerId = ownerOf(fact);
                  return (
                    <li key={fact.id}>
                      <EntityRow
                        icon={<Chip variant="neutral">{factTypeLabel(fact.type)}</Chip>}
                        title={fact.value ?? factOwner(fact, personById, familyById)}
                        subtitle={[
                          fact.date ? formatDate(fact.date) : undefined,
                          fact.placeId !== undefined ? placeName(placeById.get(fact.placeId)) : undefined,
                        ]
                          .filter((part): part is string => part !== undefined && part !== '')
                          .join(' · ')}
                        {...(ownerId !== undefined ? { onClick: () => onOpenPerson(ownerId) } : {})}
                      />
                    </li>
                  );
                })}
              </SideBarList>
            </>
          )}
          {result.matchedPlaces.length > 0 && (
            <>
              {group(nls.t('workbench.activityBar.places'))}
              <SideBarList>
                {result.matchedPlaces.slice(0, MAX_PER_GROUP).map((place) => (
                  <li key={place.id}>
                    <EntityRow
                      icon={<MapPin size={15} aria-hidden="true" />}
                      title={placeLabel(place)}
                      onClick={() => onOpenPlace(place.id)}
                    />
                  </li>
                ))}
              </SideBarList>
            </>
          )}
          {empty && <SideBarEmpty>{nls.t('features.search.empty')}</SideBarEmpty>}
        </>
      )}
    </SideBarLayout>
  );
}
