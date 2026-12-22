import { FAMILY_RELATION_TYPES } from '../familyOrder';
import { isEventFactType, isFactTypeForOwner } from '../factTypes';
import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactAdoptedBy,
  FactRecord,
  FamilyChildLink,
  FamilyPartnerLink,
  FamilyRecord,
  MediaLinkRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonName,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  Sex,
  SourceRecord,
  TaskRecord,
  TaskTargetLink,
  TargetRef,
} from '../types';
import {
  isExternalMediaPath,
  isProjectMediaPath,
  normalizeTaskPriority,
  normalizeTaskStatus,
  placeLines,
} from '../types';
import { duplicateError, FamilyPartnerLimitError, invalidError, requiredError } from './errors';
import {
  asObject,
  isPlainObject,
  normalizeAdoptedBy,
  normalizeBoolean,
  normalizeCitationQuality,
  normalizeDateValue,
  normalizeFiniteCoordinate,
  normalizeMultilineText,
  normalizeNameType,
  normalizeOptionalId,
  normalizeRelation,
  normalizeRemindAt,
  normalizeRequiredId,
  normalizeRequiredMultilineText,
  normalizeRequiredText,
  normalizeSex,
  normalizeText,
  validatePlaceCoordinatesPair,
  NAME_FIELDS,
} from './normalize';

function optionalText(object: Record<string, unknown>, key: string, field: string): string | undefined {
  return normalizeText(object[key], field);
}

function optionalMultiline(object: Record<string, unknown>, key: string, field: string): string | undefined {
  return normalizeMultilineText(object[key], field);
}

function optionalId(object: Record<string, unknown>, key: string, field: string): string | undefined {
  return normalizeOptionalId(object[key], field);
}

function readArray(value: unknown, field: string): unknown[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw invalidError(field, `${field} must be an array.`);
  }
  return value;
}

function duplicateIdCheck(ids: readonly string[], field: string, label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      throw duplicateError(field, `Duplicate ${label} ${id}.`);
    }
    seen.add(id);
  }
}

// ---------------------------------------------------------------------------
// Names and persons
// ---------------------------------------------------------------------------

export function normalizePersonName(input: unknown, fieldPrefix = 'name'): PersonName | undefined {
  const object = asObject(input, fieldPrefix);
  const type = normalizeNameType(object['type']);
  const fields: Partial<Record<(typeof NAME_FIELDS)[number], string>> = {};
  for (const field of NAME_FIELDS) {
    const value = normalizeText(object[field], `${fieldPrefix}.${field}`);
    if (value !== undefined) {
      fields[field] = value;
    }
  }
  // A fully empty name row is an editor placeholder, never a stored name.
  if (Object.keys(fields).length === 0) {
    return undefined;
  }
  const id = normalizeRequiredId(object['id'], `${fieldPrefix}.id`);
  return { id, ...(type !== undefined ? { type } : {}), ...fields };
}

export interface PersonNormalizeOptions {
  /** The stored aggregate for update merges (adoption metadata stripping). */
  previous?: PersonRecord | undefined;
}

export function normalizePersonInput(input: unknown, options: PersonNormalizeOptions = {}): NewRecord<PersonRecord> {
  const object = asObject(input, 'person');
  const id = normalizeRequiredId(object['id'], 'id');
  const sex = normalizeSex(object['sex']);
  const names: PersonName[] = [];
  const rawNames = readArray(object['names'], 'names');
  for (let index = 0; index < rawNames.length; index += 1) {
    const normalized = normalizePersonName(rawNames[index], `names.${index}`);
    if (normalized === undefined) {
      continue;
    }
    names.push(normalized);
  }
  duplicateIdCheck(
    names.map((name) => name.id),
    'names',
    'name id',
  );

  const previousFactsById = new Map((options.previous?.facts ?? []).map((fact) => [fact.id, fact]));
  const facts: FactRecord[] = [];
  const rawFacts = readArray(object['facts'], 'facts');
  for (let index = 0; index < rawFacts.length; index += 1) {
    const raw = rawFacts[index];
    const rawId = isPlainObject(raw) && typeof raw['id'] === 'string' ? raw['id'].trim() : undefined;
    const fact = normalizeFactInput(raw, {
      owner: { kind: 'person', id },
      ...(rawId !== undefined && previousFactsById.has(rawId) ? { previous: previousFactsById.get(rawId) } : {}),
    });
    facts.push(fact);
  }
  duplicateIdCheck(
    facts.map((fact) => fact.id),
    'facts',
    'fact id',
  );
  for (const fact of facts) {
    if (fact.personId !== id) {
      throw invalidError('personId', `Fact ${fact.id} must belong to person ${id}.`);
    }
  }
  return { id, sex, names, facts };
}

// ---------------------------------------------------------------------------
// Facts
// ---------------------------------------------------------------------------

export interface FactNormalizeOptions {
  owner?: { kind: 'person' | 'family'; id: string } | undefined;
  previous?: FactRecord | undefined;
}

export function normalizeFactInput(input: unknown, options: FactNormalizeOptions = {}): FactRecord {
  const object = asObject(input, 'fact');
  const id = normalizeRequiredId(object['id'], 'id');
  const personId = optionalId(object, 'personId', 'personId');
  const familyId = optionalId(object, 'familyId', 'familyId');
  if (options.owner !== undefined) {
    if (options.owner.kind === 'person') {
      if (personId !== options.owner.id || familyId !== undefined) {
        throw invalidError('personId', `Fact ${id} must belong to person ${options.owner.id}.`);
      }
    } else if (familyId !== options.owner.id || personId !== undefined) {
      throw invalidError('familyId', `Fact ${id} must belong to family ${options.owner.id}.`);
    }
  } else {
    if ((personId === undefined) === (familyId === undefined)) {
      throw invalidError('personId', 'fact must have exactly one owner');
    }
  }
  const ownerKind = personId !== undefined ? 'person' : 'family';
  const type = normalizeRequiredText(object['type'], 'type', 'Fact type is required.');
  const negated = normalizeBoolean(object['negation'], 'negation') === true;
  const negatedEvent = negated && isEventFactType(type);
  if (!isFactTypeForOwner(type, ownerKind) && !negatedEvent) {
    throw invalidError('type', `fact type ${type} is not valid for ${ownerKind} facts`);
  }
  if (negated && !isEventFactType(type)) {
    throw invalidError('negation', `fact type ${type} cannot carry a negation`);
  }

  const date = normalizeDateValue(object['date'], 'date');
  let eventFamilyId = optionalId(object, 'eventFamilyId', 'eventFamilyId');
  let adoptedBy: FactAdoptedBy | undefined = normalizeAdoptedBy(object['adoptedBy']);
  let adoptionPhrase = optionalText(object, 'adoptionPhrase', 'adoptionPhrase');

  const previous = options.previous;
  const unchanged = (key: 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'): boolean =>
    previous !== undefined &&
    previous[key] === (key === 'eventFamilyId' ? eventFamilyId : key === 'adoptedBy' ? adoptedBy : adoptionPhrase);

  if (eventFamilyId !== undefined) {
    const allowed = ownerKind === 'person' && (type === 'ADOP' || type === 'BIRT' || type === 'CHR');
    if (!allowed && !unchanged('eventFamilyId')) {
      throw invalidError('eventFamilyId', 'eventFamilyId is only valid for a person ADOP, BIRT or CHR fact');
    }
  }
  const adoptionOnly = ownerKind === 'person' && type === 'ADOP' && eventFamilyId !== undefined;
  if (adoptedBy !== undefined && !adoptionOnly && !unchanged('adoptedBy')) {
    throw invalidError('adoptedBy', 'adoptedBy is only valid for a person ADOP fact with an eventFamilyId');
  }
  if (adoptionPhrase !== undefined && !adoptionOnly && !unchanged('adoptionPhrase')) {
    throw invalidError('adoptionPhrase', 'adoptionPhrase is only valid for a person ADOP fact with an eventFamilyId');
  }
  // Drop incompatible metadata (a changed type or a cleared event family).
  if (personId === undefined || (type !== 'ADOP' && type !== 'BIRT' && type !== 'CHR')) {
    eventFamilyId = undefined;
  }
  if (personId === undefined || type !== 'ADOP' || eventFamilyId === undefined) {
    adoptedBy = undefined;
    adoptionPhrase = undefined;
  }

  const value = optionalText(object, 'value', 'value');
  const agency = optionalText(object, 'agency', 'agency');
  const religiousAffiliation = optionalText(object, 'religiousAffiliation', 'religiousAffiliation');
  const cause = optionalText(object, 'cause', 'cause');
  const placeId = optionalId(object, 'placeId', 'placeId');
  const addressId = optionalId(object, 'addressId', 'addressId');

  return {
    id,
    ...(personId !== undefined ? { personId } : {}),
    ...(familyId !== undefined ? { familyId } : {}),
    ...(eventFamilyId !== undefined ? { eventFamilyId } : {}),
    ...(adoptedBy !== undefined ? { adoptedBy } : {}),
    ...(adoptionPhrase !== undefined ? { adoptionPhrase } : {}),
    type,
    ...(value !== undefined ? { value } : {}),
    ...(negated ? { negation: true } : {}),
    ...(date !== undefined ? { date } : {}),
    ...(placeId !== undefined ? { placeId } : {}),
    ...(addressId !== undefined ? { addressId } : {}),
    ...(agency !== undefined ? { agency } : {}),
    ...(religiousAffiliation !== undefined ? { religiousAffiliation } : {}),
    ...(cause !== undefined ? { cause } : {}),
  };
}

// ---------------------------------------------------------------------------
// Families
// ---------------------------------------------------------------------------

function normalizePartnerLink(input: unknown, field: string): FamilyPartnerLink {
  const object = asObject(input, field);
  return {
    id: normalizeRequiredId(object['id'], `${field}.id`),
    personId: normalizeRequiredId(object['personId'], `${field}.personId`),
  };
}

function normalizeChildLink(input: unknown, field: string): FamilyChildLink {
  const object = asObject(input, field);
  const id = normalizeRequiredId(object['id'], `${field}.id`);
  const childId = normalizeRequiredId(object['childId'], `${field}.childId`);
  const parent1Relation = normalizeRelation(object['parent1Relation'], `${field}.parent1Relation`);
  const parent2Relation = normalizeRelation(object['parent2Relation'], `${field}.parent2Relation`);
  return {
    id,
    childId,
    ...(parent1Relation !== undefined ? { parent1Relation } : {}),
    ...(parent2Relation !== undefined ? { parent2Relation } : {}),
  };
}

export function normalizeFamilyInput(input: unknown): NewRecord<FamilyRecord> {
  const object = asObject(input, 'family');
  const id = normalizeRequiredId(object['id'], 'id');
  const rawPartners = readArray(object['partners'], 'partners');
  const rawChildren = readArray(object['children'], 'children');
  const partners = rawPartners.map((value, index) => normalizeRequiredText(value, `partners.${index}`));
  const children = rawChildren.map((value, index) => normalizeRequiredText(value, `children.${index}`));
  duplicateIdCheck(partners, 'partners', 'partner');
  duplicateIdCheck(children, 'children', 'child');

  const rawPartnerLinks = object['partnerLinks'];
  let partnerLinks: FamilyPartnerLink[] | undefined;
  if (rawPartnerLinks !== undefined && rawPartnerLinks !== null) {
    if (!Array.isArray(rawPartnerLinks)) {
      throw invalidError('partnerLinks', 'partnerLinks must be an array.');
    }
    partnerLinks = rawPartnerLinks.map((value, index) => normalizePartnerLink(value, `partnerLinks.${index}`));
    duplicateIdCheck(
      partnerLinks.map((link) => link.id),
      'partnerLinks',
      'partner link id',
    );
    duplicateIdCheck(
      partnerLinks.map((link) => link.personId),
      'partnerLinks',
      'partner link person id',
    );
  }
  const rawChildLinks = object['childLinks'];
  let childLinks: FamilyChildLink[] | undefined;
  if (rawChildLinks !== undefined && rawChildLinks !== null) {
    if (!Array.isArray(rawChildLinks)) {
      throw invalidError('childLinks', 'childLinks must be an array.');
    }
    childLinks = rawChildLinks.map((value, index) => normalizeChildLink(value, `childLinks.${index}`));
    duplicateIdCheck(
      childLinks.map((link) => link.id),
      'childLinks',
      'child link id',
    );
    duplicateIdCheck(
      childLinks.map((link) => link.childId),
      'childLinks',
      'child link child id',
    );
  }
  const effectivePartnerCount = Math.max(partners.length, partnerLinks?.length ?? 0);
  if (effectivePartnerCount > 2) {
    throw new FamilyPartnerLimitError(id);
  }
  return {
    id,
    partners,
    children,
    ...(partnerLinks !== undefined ? { partnerLinks } : {}),
    ...(childLinks !== undefined ? { childLinks } : {}),
  };
}

/** Every person id a family refers to through either the flat lists or links. */
export function familyMemberIds(
  family: Pick<FamilyRecord, 'partners' | 'children' | 'partnerLinks' | 'childLinks'>,
): string[] {
  return [
    ...new Set([
      ...family.partners,
      ...family.children,
      ...(family.partnerLinks ?? []).map((link) => link.personId),
      ...(family.childLinks ?? []).map((link) => link.childId),
    ]),
  ];
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

export function normalizePlaceInput(input: unknown): NewRecord<PlaceRecord> {
  const object = asObject(input, 'place');
  const id = normalizeRequiredId(object['id'], 'id');
  const place = normalizeText(object['place'], 'place') ?? '';
  const municipality = optionalText(object, 'municipality', 'municipality');
  const county = optionalText(object, 'county', 'county');
  const state = optionalText(object, 'state', 'state');
  const country = optionalText(object, 'country', 'country');
  if (placeLines({ id, place, municipality, county, state, country }).length === 0) {
    throw requiredError('place', 'A place needs at least one name field.');
  }
  const rawLatitude = object['latitude'];
  const rawLongitude = object['longitude'];
  validatePlaceCoordinatesPair(rawLatitude, rawLongitude);
  const latitude = normalizeFiniteCoordinate(rawLatitude, 'latitude');
  const longitude = normalizeFiniteCoordinate(rawLongitude, 'longitude');
  return {
    id,
    place,
    ...(municipality !== undefined ? { municipality } : {}),
    ...(county !== undefined ? { county } : {}),
    ...(state !== undefined ? { state } : {}),
    ...(country !== undefined ? { country } : {}),
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
  };
}

// ---------------------------------------------------------------------------
// Sources, repositories, addresses, citations
// ---------------------------------------------------------------------------

export function normalizeSourceInput(input: unknown): NewRecord<SourceRecord> {
  const object = asObject(input, 'source');
  const id = normalizeRequiredId(object['id'], 'id');
  const title = optionalText(object, 'title', 'title');
  const abbreviation = optionalText(object, 'abbreviation', 'abbreviation');
  const author = optionalText(object, 'author', 'author');
  const publication = optionalMultiline(object, 'publication', 'publication');
  const publicationPlace = optionalText(object, 'publicationPlace', 'publicationPlace');
  const agency = optionalText(object, 'agency', 'agency');
  const repositoryId = optionalId(object, 'repositoryId', 'repositoryId');
  const text = optionalMultiline(object, 'text', 'text');
  const publicationDate = normalizeDateValue(object['publicationDate'], 'publicationDate');
  return {
    id,
    ...(title !== undefined ? { title } : {}),
    ...(abbreviation !== undefined ? { abbreviation } : {}),
    ...(author !== undefined ? { author } : {}),
    ...(publication !== undefined ? { publication } : {}),
    ...(publicationDate !== undefined ? { publicationDate } : {}),
    ...(publicationPlace !== undefined ? { publicationPlace } : {}),
    ...(agency !== undefined ? { agency } : {}),
    ...(repositoryId !== undefined ? { repositoryId } : {}),
    ...(text !== undefined ? { text } : {}),
  };
}

export function normalizeRepositoryInput(input: unknown): NewRecord<RepositoryRecord> {
  const object = asObject(input, 'repository');
  const id = normalizeRequiredId(object['id'], 'id');
  const name = normalizeRequiredText(object['name'], 'name', 'A repository name is required.');
  const addressId = optionalId(object, 'addressId', 'addressId');
  return { id, name, ...(addressId !== undefined ? { addressId } : {}) };
}

export function normalizeAddressInput(input: unknown): NewRecord<AddressRecord> {
  const object = asObject(input, 'address');
  const id = normalizeRequiredId(object['id'], 'id');
  const address = optionalMultiline(object, 'address', 'address');
  const city = optionalText(object, 'city', 'city');
  const state = optionalText(object, 'state', 'state');
  const postalCode = optionalText(object, 'postalCode', 'postalCode');
  const country = optionalText(object, 'country', 'country');
  if (
    address === undefined &&
    city === undefined &&
    state === undefined &&
    postalCode === undefined &&
    country === undefined
  ) {
    throw requiredError('address', 'An address needs at least one field.');
  }
  return {
    id,
    ...(address !== undefined ? { address } : {}),
    ...(city !== undefined ? { city } : {}),
    ...(state !== undefined ? { state } : {}),
    ...(postalCode !== undefined ? { postalCode } : {}),
    ...(country !== undefined ? { country } : {}),
  };
}

export function normalizeCitationInput(input: unknown): NewRecord<CitationRecord> {
  const object = asObject(input, 'citation');
  const id = normalizeRequiredId(object['id'], 'id');
  const sourceId = normalizeRequiredId(object['sourceId'], 'sourceId');
  const targetType = normalizeRequiredText(object['targetType'], 'targetType');
  const targetId = normalizeRequiredId(object['targetId'], 'targetId');
  const page = optionalText(object, 'page', 'page');
  const text = optionalMultiline(object, 'text', 'text');
  const quality = normalizeCitationQuality(object['quality']);
  return {
    id,
    sourceId,
    targetType,
    targetId,
    ...(page !== undefined ? { page } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(quality !== undefined ? { quality: quality as CitationRecord['quality'] } : {}),
  };
}

export function normalizeNoteInput(input: unknown): NewRecord<NoteRecord> {
  const object = asObject(input, 'note');
  const id = normalizeRequiredId(object['id'], 'id');
  const text = normalizeRequiredMultilineText(object['text'], 'text', 'A note needs text.');
  const targetType = normalizeRequiredText(object['targetType'], 'targetType');
  const targetId = normalizeRequiredId(object['targetId'], 'targetId');
  return { id, text, targetType, targetId };
}

export function normalizeContactInput(input: unknown): NewRecord<ContactRecord> {
  const object = asObject(input, 'contact');
  const id = normalizeRequiredId(object['id'], 'id');
  const targetType = normalizeRequiredText(object['targetType'], 'targetType');
  const targetId = normalizeRequiredId(object['targetId'], 'targetId');
  const kind = normalizeRequiredText(object['kind'], 'kind');
  const value = normalizeRequiredText(object['value'], 'value');
  return { id, targetType, targetId, kind, value };
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

export interface MediaLinkNormalizeOptions {
  /** Media id to apply when the caller omits the nested link's mediaId. */
  mediaId?: string | undefined;
  /** Whether mediaId is required from the input (attach/update paths). */
  requireMediaId?: boolean | undefined;
}

function normalizeCrop(input: unknown): MediaLinkRecord['crop'] | undefined {
  if (input === undefined || input === null) {
    return undefined;
  }
  if (!isPlainObject(input)) {
    throw invalidError('crop', 'crop must be an object.');
  }
  const crop: NonNullable<MediaLinkRecord['crop']> = {};
  for (const key of ['top', 'left', 'height', 'width'] as const) {
    const value = input[key];
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw invalidError(`crop.${key}`, 'crop values must be non-negative integers.');
    }
    crop[key] = value;
  }
  return Object.keys(crop).length > 0 ? crop : undefined;
}

export function normalizeMediaLinkInput(input: unknown, options: MediaLinkNormalizeOptions = {}): NewMediaLinkRecord {
  const object = asObject(input, 'mediaLink');
  const id = normalizeRequiredId(object['id'], 'id');
  const inputMediaId = optionalId(object, 'mediaId', 'mediaId');
  const mediaId = inputMediaId ?? options.mediaId;
  if (mediaId === undefined && (options.requireMediaId === true || options.mediaId === undefined)) {
    throw requiredError('mediaId', 'A media link needs a mediaId.');
  }
  if (mediaId === undefined) {
    throw requiredError('mediaId', 'A media link needs a mediaId.');
  }
  const targetType = normalizeRequiredText(object['targetType'], 'targetType');
  const targetId = normalizeRequiredId(object['targetId'], 'targetId');
  const crop = normalizeCrop(object['crop']);
  const primary = normalizeBoolean(object['primary'], 'primary');
  return {
    id,
    mediaId,
    targetType,
    targetId,
    ...(crop !== undefined ? { crop } : {}),
    ...(primary === true ? { primary: true } : {}),
  };
}

export function normalizeMediaInput(input: unknown): NewMediaRecord {
  const object = asObject(input, 'media');
  const id = normalizeRequiredId(object['id'], 'id');
  const title = optionalText(object, 'title', 'title');
  const date = normalizeDateValue(object['date'], 'date');
  const path = normalizeRequiredText(object['path'], 'path', 'A media record needs a path.');
  if (!isProjectMediaPath(path) && !isExternalMediaPath(path)) {
    throw invalidError('path', 'Media path must be a project media path or an external URL.');
  }
  const targetType = optionalText(object, 'targetType', 'targetType');
  const targetId = optionalId(object, 'targetId', 'targetId');
  const rawLinks = object['links'];
  let links: NewMediaLinkRecord[] | undefined;
  if (rawLinks !== undefined && rawLinks !== null) {
    if (!Array.isArray(rawLinks)) {
      throw invalidError('links', 'links must be an array.');
    }
    links = rawLinks.map((value) => ({ ...normalizeMediaLinkInput(value, { mediaId: id }), mediaId: id }));
    duplicateIdCheck(
      links.map((link) => link.id),
      'links',
      'media link id',
    );
  }
  return {
    id,
    ...(title !== undefined ? { title } : {}),
    path,
    ...(date !== undefined ? { date } : {}),
    ...(targetType !== undefined ? { targetType } : {}),
    ...(targetId !== undefined ? { targetId } : {}),
    ...(links !== undefined ? { links } : {}),
  };
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export function normalizeTaskLinkInput(input: unknown, expectedTaskId?: string): TaskTargetLink {
  const object = asObject(input, 'taskLink');
  const id = normalizeRequiredId(object['id'], 'id');
  const taskId = normalizeRequiredId(object['taskId'], 'taskId');
  if (expectedTaskId !== undefined && taskId !== expectedTaskId) {
    throw invalidError('taskId', `task link ${id} belongs to ${taskId}, not ${expectedTaskId}`);
  }
  const targetType = normalizeRequiredText(object['targetType'], 'targetType');
  const targetId = normalizeRequiredId(object['targetId'], 'targetId');
  return { id, taskId, targetType, targetId };
}

export function normalizeTaskInput(input: unknown): NewRecord<TaskRecord> {
  const object = asObject(input, 'task');
  const id = normalizeRequiredId(object['id'], 'id');
  const text = normalizeRequiredMultilineText(object['text'], 'text', 'A task needs text.');
  const rawTargets = readArray(object['targets'], 'targets');
  const targets: TaskTargetLink[] = [];
  const seenLinkIds = new Set<string>();
  const seenTargets = new Set<string>();
  for (const raw of rawTargets) {
    const link = normalizeTaskLinkInput(raw, id);
    if (seenLinkIds.has(link.id)) {
      throw duplicateError('targets', `Duplicate task link id ${link.id}.`);
    }
    seenLinkIds.add(link.id);
    const targetKey = `${link.targetType}\u0000${link.targetId}`;
    if (seenTargets.has(targetKey)) {
      continue;
    }
    seenTargets.add(targetKey);
    targets.push(link);
  }
  // Status and priority are forward-compatible string fields: unknown, empty
  // or non-string values normalize to the defaults (open/medium) deliberately
  // rather than failing validation.
  const priority = normalizeTaskPriority(typeof object['priority'] === 'string' ? object['priority'] : undefined);
  const status = normalizeTaskStatus(typeof object['status'] === 'string' ? object['status'] : undefined);
  const remindAt = normalizeRemindAt(object['remindAt']);
  return {
    id,
    text,
    targets,
    priority,
    status,
    ...(remindAt !== undefined ? { remindAt } : {}),
  };
}

export function normalizeTargetRefInput(input: unknown): TargetRef {
  const object = asObject(input, 'target');
  return {
    targetType: normalizeRequiredText(object['targetType'], 'targetType'),
    targetId: normalizeRequiredId(object['targetId'], 'targetId'),
  };
}

export function normalizeSexValue(value: unknown): Sex {
  return normalizeSex(value);
}

/** Checks that a relation value is in the closed relation vocabulary. */
export function isAllowedRelation(value: string): boolean {
  return (FAMILY_RELATION_TYPES as readonly string[]).includes(value);
}
