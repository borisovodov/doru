import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  MediaRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
} from '@doru/domain';
import { compareFamiliesByPartners, compareIds, compareLabels, comparePersonsByName } from '@doru/domain';
import { nls } from '../../nls';
import {
  addressLabel,
  citationLabel,
  contactLabel,
  factLabel,
  mediaLabel,
  placeLabel,
  repositoryLabel,
  sourceLabel,
  taskLabel,
} from './labels';
import { ENTITY_PLACEHOLDERS } from './placeholders';

/** Compares two labeled records by their visible label, then by raw id. */
export function compareEntityLabels<T extends { id: string }>(left: T, right: T, label: (entity: T) => string): number {
  return compareLabels(label(left), label(right)) || compareIds(left.id, right.id);
}

/** Compares two id/label options by their visible label, then by raw id. */
export function compareLabeledOptions<T extends { id: string; label: string }>(left: T, right: T): number {
  return compareLabels(left.label, right.label) || compareIds(left.id, right.id);
}

/** Persons sorted by their structured name key with the localized person placeholder, then id. */
export function comparePersonsByLabel(
  left: Pick<PersonRecord, 'id' | 'names'> & Partial<NewRecord<PersonRecord>>,
  right: Pick<PersonRecord, 'id' | 'names'> & Partial<NewRecord<PersonRecord>>,
): number {
  return comparePersonsByName(left, right, nls.t(ENTITY_PLACEHOLDERS.person.unnamed));
}

/** Families sorted by partner keys with localized placeholders, then id. */
export function compareFamiliesByLabel(
  left: Pick<FamilyRecord, 'id' | 'partners' | 'children'> & Partial<NewRecord<FamilyRecord>>,
  right: Pick<FamilyRecord, 'id' | 'partners' | 'children'> & Partial<NewRecord<FamilyRecord>>,
  personById: ReadonlyMap<string, Pick<PersonRecord, 'id' | 'names'>>,
): number {
  return compareFamiliesByPartners(left, right, personById, {
    person: nls.t(ENTITY_PLACEHOLDERS.person.unnamed),
    missingPerson: nls.t(ENTITY_PLACEHOLDERS.person.missing),
    family: nls.t(ENTITY_PLACEHOLDERS.family.unnamed),
  });
}

export function comparePlacesByLabel(left: NewRecord<PlaceRecord>, right: NewRecord<PlaceRecord>): number {
  return compareEntityLabels(left, right, placeLabel);
}

export function compareSourcesByLabel(
  left: Pick<SourceRecord, 'id' | 'title'> & Partial<NewRecord<SourceRecord>>,
  right: Pick<SourceRecord, 'id' | 'title'> & Partial<NewRecord<SourceRecord>>,
): number {
  return compareEntityLabels(left, right, sourceLabel);
}

export function compareRepositoriesByLabel(
  left: Pick<RepositoryRecord, 'id' | 'name'> & Partial<NewRecord<RepositoryRecord>>,
  right: Pick<RepositoryRecord, 'id' | 'name'> & Partial<NewRecord<RepositoryRecord>>,
): number {
  return compareEntityLabels(left, right, repositoryLabel);
}

export function compareMediaByLabel(
  left: Pick<MediaRecord, 'id' | 'title'> & Partial<NewMediaRecord>,
  right: Pick<MediaRecord, 'id' | 'title'> & Partial<NewMediaRecord>,
): number {
  return compareEntityLabels(left, right, mediaLabel);
}

export function compareTasksByLabel(
  left: Pick<TaskRecord, 'id' | 'text'> & Partial<NewRecord<TaskRecord>>,
  right: Pick<TaskRecord, 'id' | 'text'> & Partial<NewRecord<TaskRecord>>,
): number {
  return compareEntityLabels(left, right, taskLabel);
}

export function compareAddressesByLabel(left: NewRecord<AddressRecord>, right: NewRecord<AddressRecord>): number {
  return compareEntityLabels(left, right, addressLabel);
}

export function compareNotesByLabel(
  left: Pick<NoteRecord, 'id' | 'text'> & Partial<NewRecord<NoteRecord>>,
  right: Pick<NoteRecord, 'id' | 'text'> & Partial<NewRecord<NoteRecord>>,
): number {
  return compareEntityLabels(left, right, (note) => note.text);
}

export function compareContactsByLabel(
  left: Pick<ContactRecord, 'id' | 'kind' | 'value'> & Partial<NewRecord<ContactRecord>>,
  right: Pick<ContactRecord, 'id' | 'kind' | 'value'> & Partial<NewRecord<ContactRecord>>,
): number {
  return compareEntityLabels(left, right, contactLabel);
}

export function compareCitationsByLabel(
  left: NewRecord<CitationRecord>,
  right: NewRecord<CitationRecord>,
  sourceById: ReadonlyMap<string, Pick<SourceRecord, 'title'>>,
): number {
  return compareEntityLabels(left, right, (citation) => citationLabel(citation, sourceById));
}

export function compareFactsByLabel(
  left: FactRecord,
  right: FactRecord,
  personById: ReadonlyMap<string, Pick<PersonRecord, 'names'>>,
  familyById: ReadonlyMap<string, Pick<FamilyRecord, 'partners' | 'children'>>,
): number {
  return compareEntityLabels(left, right, (fact) => factLabel(fact, personById, familyById));
}
