import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  MediaRecord,
  NewMediaRecord,
  NewRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
} from '@doru/domain';
import {
  addressDisplayName,
  citationDisplayName,
  familyDisplayNameParts,
  mediaDisplayName,
  personDisplayName,
  placeDisplayName,
  repositoryDisplayName,
  sourceDisplayName,
  taskDisplayName,
} from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../../nls';
import { factTypeLabel } from '../fact/factTypeLabels';
import { formatDate } from '../format/format';
import { entityMissingLabel, entityUnnamedLabel } from './placeholders';

export type PersonLabelRecord = Pick<PersonRecord, 'names'> & Partial<NewRecord<PersonRecord>>;

export type FamilyLabelRecord = Pick<FamilyRecord, 'partners' | 'children'> & Partial<NewRecord<FamilyRecord>>;

export type SourceLabelRecord = Pick<SourceRecord, 'title'> & Partial<NewRecord<SourceRecord>>;

export type RepositoryLabelRecord = Pick<RepositoryRecord, 'name'> & Partial<NewRecord<RepositoryRecord>>;

export type MediaLabelRecord = Pick<MediaRecord, 'title'> & Partial<NewMediaRecord>;

export type TaskLabelRecord = Pick<TaskRecord, 'text'> & Partial<NewRecord<TaskRecord>>;

/** A person's localized display label: name, unnamed placeholder, or missing placeholder. */
export function personLabel(person: PersonLabelRecord | undefined): string {
  if (person === undefined) {
    return entityMissingLabel('person');
  }
  return personDisplayName(person) ?? entityUnnamedLabel('person');
}

/**
 * A family's localized display label. Named partners are joined with " & "
 * and unnamed or missing partners get their placeholders; a family with no
 * named partner shows the family placeholder, unless it has no partners and a
 * named child fallback (`Name …`). A missing family shows the missing-family
 * placeholder.
 */
export function familyLabel(
  family: FamilyLabelRecord | undefined,
  personById: ReadonlyMap<string, PersonLabelRecord>,
): string {
  if (family === undefined) {
    return entityMissingLabel('family');
  }
  const parts = familyDisplayNameParts(family, personById);
  if (parts.partners.length > 0) {
    if (!parts.partners.some((partner) => partner.name !== undefined)) {
      return entityUnnamedLabel('family');
    }
    return parts.partners
      .map((partner) => partner.name ?? (partner.present ? entityUnnamedLabel('person') : entityMissingLabel('person')))
      .join(' & ');
  }
  if (parts.childName !== undefined) {
    return `${parts.childName} …`;
  }
  return entityUnnamedLabel('family');
}

export function placeLabel(place: NewRecord<PlaceRecord> | undefined): string {
  if (place === undefined) {
    return entityMissingLabel('place');
  }
  return placeDisplayName(place) ?? entityUnnamedLabel('place');
}

export function sourceLabel(source: SourceLabelRecord | undefined): string {
  if (source === undefined) {
    return entityMissingLabel('source');
  }
  return sourceDisplayName(source) ?? entityUnnamedLabel('source');
}

export function repositoryLabel(repository: RepositoryLabelRecord | undefined): string {
  if (repository === undefined) {
    return entityMissingLabel('repository');
  }
  return repositoryDisplayName(repository) ?? entityUnnamedLabel('repository');
}

export function mediaLabel(media: MediaLabelRecord | undefined): string {
  if (media === undefined) {
    return entityMissingLabel('media');
  }
  return mediaDisplayName(media) ?? entityUnnamedLabel('media');
}

export function taskLabel(task: TaskLabelRecord | undefined): string {
  if (task === undefined) {
    return entityMissingLabel('task');
  }
  return taskDisplayName(task) ?? entityUnnamedLabel('task');
}

/** A task option label for compact pickers: the task label, truncated visually. */
export function taskOptionLabel(task: TaskLabelRecord | undefined): string {
  const label = taskLabel(task);
  const maxLength = 60;
  return label.length > maxLength ? `${label.slice(0, maxLength)}…` : label;
}

export function addressLabel(address: NewRecord<AddressRecord> | undefined): string {
  if (address === undefined) {
    return entityUnnamedLabel('address');
  }
  return addressDisplayName(address) ?? entityUnnamedLabel('address');
}

/**
 * A citation's label is its source's label (including the unnamed-source
 * placeholder). A citation whose source record is missing shows the missing
 * citation placeholder; no target type is appended.
 */
export function citationLabel(
  citation: NewRecord<CitationRecord> | undefined,
  sourceById: ReadonlyMap<string, SourceLabelRecord>,
): string {
  if (citation === undefined) {
    return entityMissingLabel('citation');
  }
  const source = sourceById.get(citation.sourceId);
  if (source === undefined) {
    return entityMissingLabel('citation');
  }
  return citationDisplayName(citation, source) ?? entityUnnamedLabel('source');
}

/** The localized label of a fact's owner: person or family placeholders apply. */
export function factOwnerLabel(
  fact: Pick<FactRecord, 'personId' | 'familyId'> & Partial<FactRecord>,
  personById: ReadonlyMap<string, PersonLabelRecord>,
  familyById: ReadonlyMap<string, FamilyLabelRecord>,
): string {
  if (fact.personId !== undefined) {
    return personLabel(personById.get(fact.personId));
  }
  if (fact.familyId !== undefined) {
    return familyLabel(familyById.get(fact.familyId), personById);
  }
  return entityMissingLabel('fact');
}

/**
 * The composed label of a fact used in target pickers and search: its
 * localized type, value, date and owner. A missing fact shows the missing
 * fact placeholder.
 */
export function factLabel(
  fact: FactRecord | undefined,
  personById: ReadonlyMap<string, PersonLabelRecord>,
  familyById: ReadonlyMap<string, FamilyLabelRecord>,
): string {
  if (fact === undefined) {
    return entityMissingLabel('fact');
  }
  const parts: string[] = [factTypeLabel(fact.type)];
  if (fact.value !== undefined && fact.value !== '') {
    parts.push(fact.value);
  }
  if (fact.date !== undefined) {
    const date = formatDate(fact.date);
    if (date !== '') {
      parts.push(date);
    }
  }
  parts.push(factOwnerLabel(fact, personById, familyById));
  return parts.join(' · ');
}

const LABEL_SEPARATOR = ' · ';

/**
 * Disambiguates menu or picker labels that would otherwise be identical.
 *
 * Families with the same partners produce the same base label. A first pass
 * appends the named children when they exist; a second pass appends a
 * localized numeric suffix (`· 1`, `· 2`, …) to labels that still collide.
 * Records ids never appear in labels.
 */
export function disambiguateLabels(
  families: readonly (Pick<FamilyRecord, 'children'> & Partial<NewRecord<FamilyRecord>>)[],
  baseLabels: readonly string[],
  personById: ReadonlyMap<string, PersonLabelRecord>,
): string[] {
  const baseCounts = new Map<string, number>();
  for (const label of baseLabels) {
    baseCounts.set(label, (baseCounts.get(label) ?? 0) + 1);
  }

  const withChildren = families.map((family, index) => {
    const base = baseLabels[index] ?? '';
    if ((baseCounts.get(base) ?? 0) < 2) {
      return base;
    }
    const childNames = family.children
      .map((childId) => personDisplayName(personById.get(childId)))
      .filter((name): name is string => name !== undefined);
    return childNames.length > 0 ? `${base}${LABEL_SEPARATOR}${childNames.join(', ')}` : base;
  });

  const candidateCounts = new Map<string, number>();
  for (const label of withChildren) {
    candidateCounts.set(label, (candidateCounts.get(label) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return withChildren.map((label) => {
    if ((candidateCounts.get(label) ?? 0) < 2) {
      return label;
    }
    const rank = (seen.get(label) ?? 0) + 1;
    seen.set(label, rank);
    return `${label}${LABEL_SEPARATOR}${rank}`;
  });
}

const CONTACT_KIND_LABEL_KEYS: Record<string, MessageKey> = {
  email: 'features.tree.contacts.kind.email',
  phone: 'features.tree.contacts.kind.phone',
  fax: 'features.tree.contacts.kind.fax',
  www: 'features.tree.contacts.kind.www',
  skype: 'features.tree.contacts.kind.skype',
  jabber: 'features.tree.contacts.kind.jabber',
};

/** Localized labels for the known contact kinds (unknown kinds show verbatim). */
export function contactKindLabel(kind: string): string {
  if (!Object.hasOwn(CONTACT_KIND_LABEL_KEYS, kind)) {
    return kind;
  }
  return nls.t(CONTACT_KIND_LABEL_KEYS[kind] as MessageKey);
}

/** The visible sort label of a contact: its localized kind followed by its value. */
export function contactLabel(contact: Pick<ContactRecord, 'kind' | 'value'>): string {
  return `${contactKindLabel(contact.kind)} ${contact.value}`;
}
