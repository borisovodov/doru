import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  GenealogyDocument,
  MediaLinkRecord,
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
import {
  GenealogyError,
  duplicateError,
  emptyDocument,
  familyMemberIds,
  detectParentCycles,
  invalidError,
  isAttachmentTargetAllowed,
  notFoundError,
  normalizeAddressInput,
  normalizeCitationInput,
  normalizeContactInput,
  normalizeFactInput,
  normalizeFamilyInput,
  normalizeMediaInput,
  normalizeNoteInput,
  normalizePersonInput,
  normalizePlaceInput,
  normalizeRepositoryInput,
  normalizeSourceInput,
  normalizeTaskInput,
  normalizeTimestamps,
  requiredError,
} from '@doru/domain';
import type { ServiceContext } from './context';
import { transactionally } from './context';

/** One complete tree snapshot written by the bulk import command. */
export interface GenealogyImportData {
  addresses?: readonly NewRecord<AddressRecord>[] | undefined;
  repositories?: readonly NewRecord<RepositoryRecord>[] | undefined;
  places?: readonly NewRecord<PlaceRecord>[] | undefined;
  sources?: readonly NewRecord<SourceRecord>[] | undefined;
  persons?: readonly NewRecord<PersonRecord>[] | undefined;
  families?: readonly NewRecord<FamilyRecord>[] | undefined;
  familyFacts?: readonly FactRecord[] | undefined;
  media?: readonly NewMediaRecord[] | undefined;
  citations?: readonly NewRecord<CitationRecord>[] | undefined;
  notes?: readonly NewRecord<NoteRecord>[] | undefined;
  contacts?: readonly NewRecord<ContactRecord>[] | undefined;
  tasks?: readonly NewRecord<TaskRecord>[] | undefined;
}

interface RecordTimestamps {
  createdAt: number;
  updatedAt: number;
}

interface PreparedImport {
  addresses: AddressRecord[];
  repositories: RepositoryRecord[];
  places: PlaceRecord[];
  sources: SourceRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  familyFacts: FactRecord[];
  media: Array<MediaRecord & { links?: MediaLinkRecord[] | undefined }>;
  citations: CitationRecord[];
  notes: NoteRecord[];
  contacts: ContactRecord[];
  tasks: TaskRecord[];
}

function requireImportTimes(input: unknown, field: string): RecordTimestamps {
  const object =
    typeof input === 'object' && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const times = normalizeTimestamps(object);
  if (times.createdAt === undefined || times.updatedAt === undefined) {
    throw requiredError(`${field}.createdAt`, 'Imported records need explicit createdAt and updatedAt.');
  }
  return { createdAt: times.createdAt, updatedAt: times.updatedAt };
}

function withTimes<T extends object>(content: T, input: unknown, field: string): T & RecordTimestamps {
  return { ...content, ...requireImportTimes(input, field) };
}

function readImportArray(value: unknown, field: string): readonly unknown[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw invalidError(field, `${field} must be an array.`);
  }
  return value as readonly unknown[];
}

function checkUnique(ids: readonly string[], field: string, label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      throw duplicateError(field, `Duplicate ${label} ${id}.`);
    }
    seen.add(id);
  }
}

function checkAddressUsage(
  entries: ReadonlyArray<{ addressId?: string | undefined; ownerType: 'fact' | 'repository'; ownerId: string }>,
  existing: ReadonlyMap<string, Array<{ ownerType: string; ownerId: string }>>,
): void {
  const usage = new Map<string, string>();
  for (const [addressId, consumers] of existing) {
    for (const consumer of consumers) {
      usage.set(addressId, `${consumer.ownerType} ${consumer.ownerId}`);
    }
  }
  for (const entry of entries) {
    if (entry.addressId === undefined) {
      continue;
    }
    const current = usage.get(entry.addressId);
    if (current !== undefined && current !== `${entry.ownerType} ${entry.ownerId}`) {
      throw new GenealogyError(
        { code: 'address-in-use', field: 'addressId', params: { addressId: entry.addressId } },
        `address ${entry.addressId} is already used by ${current}`,
      );
    }
    usage.set(entry.addressId, `${entry.ownerType} ${entry.ownerId}`);
  }
}

function prepareImport(data: GenealogyImportData): PreparedImport {
  const rawData: unknown = data;
  if (typeof rawData !== 'object' || rawData === null || Array.isArray(rawData)) {
    throw invalidError('data', 'Import data must be an object.');
  }
  const addresses = readImportArray(data.addresses, 'addresses').map((raw, index) => {
    const normalized = normalizeAddressInput(raw);
    return withTimes(normalized, raw, `addresses.${index}`);
  });
  const repositories = readImportArray(data.repositories, 'repositories').map((raw, index) => {
    const normalized = normalizeRepositoryInput(raw);
    return withTimes(normalized, raw, `repositories.${index}`);
  });
  const places = readImportArray(data.places, 'places').map((raw, index) => {
    const normalized = normalizePlaceInput(raw);
    return withTimes(normalized, raw, `places.${index}`);
  });
  const sources = readImportArray(data.sources, 'sources').map((raw, index) => {
    const normalized = normalizeSourceInput(raw);
    return withTimes(normalized, raw, `sources.${index}`);
  });
  const persons = readImportArray(data.persons, 'persons').map((raw, index) => {
    const normalized = normalizePersonInput(raw);
    return withTimes(normalized, raw, `persons.${index}`);
  });
  const families = readImportArray(data.families, 'families').map((raw, index) => {
    const normalized = normalizeFamilyInput(raw);
    return withTimes(normalized, raw, `families.${index}`);
  });
  const familyFacts = readImportArray(data.familyFacts, 'familyFacts').map((raw) => normalizeFactInput(raw));

  const media: Array<MediaRecord & { links?: MediaLinkRecord[] | undefined }> = [];
  for (const [index, raw] of readImportArray(data.media, 'media').entries()) {
    const normalized = normalizeMediaInput(raw);
    const times = requireImportTimes(raw, `media.${index}`);
    const rawObject: Record<string, unknown> =
      typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const rawLinks: readonly unknown[] = Array.isArray(rawObject['links']) ? rawObject['links'] : [];
    const links: MediaLinkRecord[] = [];
    for (const [linkIndex, link] of (normalized.links ?? []).entries()) {
      const rawLink = rawLinks[linkIndex];
      const linkTimes = requireImportTimes(rawLink, `media.${index}.links.${linkIndex}`);
      links.push({ ...link, ...linkTimes, mediaId: normalized.id });
    }
    const { links: normalizedLinks, targetType, targetId, ...mediaBase } = normalized;
    const linkList = [...links];
    if (normalizedLinks !== undefined) {
      const seenTargets = new Set<string>();
      const kept: MediaLinkRecord[] = [];
      for (const link of linkList) {
        const key = `${link.targetType}\u0000${link.targetId}`;
        if (seenTargets.has(key)) {
          continue;
        }
        seenTargets.add(key);
        kept.push(link);
      }
      linkList.length = 0;
      linkList.push(...kept);
    } else if (targetType !== undefined && targetId !== undefined) {
      linkList.push({
        id: crypto.randomUUID(),
        mediaId: normalized.id,
        targetType,
        targetId,
        createdAt: times.createdAt,
        updatedAt: times.updatedAt,
      });
    }
    media.push({
      ...mediaBase,
      ...times,
      ...(normalizedLinks !== undefined || linkList.length > 0 ? { links: linkList } : {}),
      ...(targetType !== undefined ? { targetType } : {}),
      ...(targetId !== undefined ? { targetId } : {}),
    });
  }
  const citations = readImportArray(data.citations, 'citations').map((raw, index) => {
    const normalized = normalizeCitationInput(raw);
    return withTimes(normalized, raw, `citations.${index}`);
  });
  const notes = readImportArray(data.notes, 'notes').map((raw, index) => {
    const normalized = normalizeNoteInput(raw);
    return withTimes(normalized, raw, `notes.${index}`);
  });
  const contacts = readImportArray(data.contacts, 'contacts').map((raw, index) => {
    const normalized = normalizeContactInput(raw);
    return withTimes(normalized, raw, `contacts.${index}`);
  });
  const tasks = readImportArray(data.tasks, 'tasks').map((raw, index) => {
    const normalized = normalizeTaskInput(raw);
    return withTimes(normalized, raw, `tasks.${index}`);
  });

  checkUnique(
    addresses.map((record) => record.id),
    'addresses',
    'address id',
  );
  checkUnique(
    repositories.map((record) => record.id),
    'repositories',
    'repository id',
  );
  checkUnique(
    places.map((record) => record.id),
    'places',
    'place id',
  );
  checkUnique(
    sources.map((record) => record.id),
    'sources',
    'source id',
  );
  checkUnique(
    persons.map((record) => record.id),
    'persons',
    'person id',
  );
  checkUnique(
    families.map((record) => record.id),
    'families',
    'family id',
  );
  const allPersonNames = persons.flatMap((person) => person.names);
  checkUnique(
    allPersonNames.map((name) => name.id),
    'names',
    'name id',
  );
  const allFacts = [...persons.flatMap((person) => person.facts), ...familyFacts];
  checkUnique(
    allFacts.map((fact) => fact.id),
    'facts',
    'fact id',
  );
  checkUnique(
    families.flatMap((family) => (family.partnerLinks ?? []).map((link) => link.id)),
    'partnerLinks',
    'partner link id',
  );
  checkUnique(
    families.flatMap((family) => (family.childLinks ?? []).map((link) => link.id)),
    'childLinks',
    'child link id',
  );
  checkUnique(
    media.map((record) => record.id),
    'media',
    'media id',
  );
  checkUnique(
    media.flatMap((record) => (record.links ?? []).map((link) => link.id)),
    'mediaLinks',
    'media link id',
  );
  checkUnique(
    citations.map((record) => record.id),
    'citations',
    'citation id',
  );
  checkUnique(
    notes.map((record) => record.id),
    'notes',
    'note id',
  );
  checkUnique(
    contacts.map((record) => record.id),
    'contacts',
    'contact id',
  );
  checkUnique(
    tasks.map((record) => record.id),
    'tasks',
    'task id',
  );
  checkUnique(
    tasks.flatMap((record) => record.targets.map((link) => link.id)),
    'taskLinks',
    'task link id',
  );

  const addressIds = new Set(addresses.map((record) => record.id));
  const repositoryIds = new Set(repositories.map((record) => record.id));
  const placeIds = new Set(places.map((record) => record.id));
  const sourceIds = new Set(sources.map((record) => record.id));
  const personIds = new Set(persons.map((record) => record.id));
  const familyIds = new Set(families.map((record) => record.id));
  const factIds = new Set(allFacts.map((fact) => fact.id));
  const mediaIds = new Set(media.map((record) => record.id));
  const citationIds = new Set(citations.map((record) => record.id));
  const taskIds = new Set(tasks.map((record) => record.id));

  for (const repository of repositories) {
    if (repository.addressId !== undefined && !addressIds.has(repository.addressId)) {
      throw notFoundError('addressId', `address ${repository.addressId} no longer exists`, {
        addressId: repository.addressId,
      });
    }
  }
  for (const source of sources) {
    if (source.repositoryId !== undefined && !repositoryIds.has(source.repositoryId)) {
      throw notFoundError('repositoryId', `Repository not found: ${source.repositoryId}`, {
        repositoryId: source.repositoryId,
      });
    }
  }
  for (const person of persons) {
    for (const fact of person.facts) {
      if (fact.placeId !== undefined && !placeIds.has(fact.placeId)) {
        throw notFoundError('placeId', `Place not found: ${fact.placeId}`, { placeId: fact.placeId });
      }
      if (fact.eventFamilyId !== undefined && !familyIds.has(fact.eventFamilyId)) {
        throw notFoundError('eventFamilyId', `Family not found: ${fact.eventFamilyId}`, {
          familyId: fact.eventFamilyId,
        });
      }
    }
  }
  for (const fact of familyFacts) {
    if (fact.familyId === undefined) {
      throw invalidError('familyId', 'Family facts must belong to a family.');
    }
    if (!familyIds.has(fact.familyId)) {
      throw notFoundError('familyId', `Family not found: ${fact.familyId}`, {
        familyId: fact.familyId,
      });
    }
    if (fact.placeId !== undefined && !placeIds.has(fact.placeId)) {
      throw notFoundError('placeId', `Place not found: ${fact.placeId}`, { placeId: fact.placeId });
    }
    if (fact.eventFamilyId !== undefined && !familyIds.has(fact.eventFamilyId)) {
      throw notFoundError('eventFamilyId', `Family not found: ${fact.eventFamilyId}`, {
        familyId: fact.eventFamilyId,
      });
    }
  }
  for (const family of families) {
    for (const personId of familyMemberIds(family)) {
      if (!personIds.has(personId)) {
        throw notFoundError('personId', `Person not found: ${personId}`, { personId });
      }
    }
  }
  for (const fact of allFacts) {
    if (fact.addressId !== undefined && !addressIds.has(fact.addressId)) {
      throw notFoundError('addressId', `address ${fact.addressId} no longer exists`, {
        addressId: fact.addressId,
      });
    }
  }
  checkAddressUsage(
    [
      ...repositories.flatMap((repository) =>
        repository.addressId === undefined
          ? []
          : [{ addressId: repository.addressId, ownerType: 'repository' as const, ownerId: repository.id }],
      ),
      ...allFacts.flatMap((fact) =>
        fact.addressId === undefined
          ? []
          : [{ addressId: fact.addressId, ownerType: 'fact' as const, ownerId: fact.id }],
      ),
    ],
    new Map(),
  );

  const mediaLinkTargetExists = (targetType: string, targetId: string): boolean => {
    switch (targetType) {
      case 'person':
        return personIds.has(targetId);
      case 'family':
        return familyIds.has(targetId);
      case 'fact':
        return factIds.has(targetId);
      case 'source':
        return sourceIds.has(targetId);
      case 'place':
        return placeIds.has(targetId);
      case 'task':
        return taskIds.has(targetId);
      default:
        return false;
    }
  };
  for (const record of media) {
    if ((record.targetType === undefined) !== (record.targetId === undefined)) {
      throw invalidError('targetType', 'A media target needs both targetType and targetId.');
    }
    if (record.targetType !== undefined && record.targetId !== undefined) {
      if (!isAttachmentTargetAllowed('mediaLink', record.targetType)) {
        throw new GenealogyError(
          { code: 'target-not-allowed', field: 'targetType' },
          `A mediaLink cannot target a ${record.targetType}.`,
        );
      }
      if (!mediaLinkTargetExists(record.targetType, record.targetId)) {
        throw notFoundError('targetId', `Target ${record.targetType} ${record.targetId} does not exist.`, {
          targetType: record.targetType,
          targetId: record.targetId,
        });
      }
    }
    for (const link of record.links ?? []) {
      if (!isAttachmentTargetAllowed('mediaLink', link.targetType)) {
        throw new GenealogyError(
          { code: 'target-not-allowed', field: 'targetType' },
          `A mediaLink cannot target a ${link.targetType}.`,
        );
      }
      if (!mediaLinkTargetExists(link.targetType, link.targetId)) {
        throw notFoundError('targetId', `Target ${link.targetType} ${link.targetId} does not exist.`, {
          targetType: link.targetType,
          targetId: link.targetId,
        });
      }
    }
  }
  for (const citation of citations) {
    if (!sourceIds.has(citation.sourceId)) {
      throw notFoundError('sourceId', `Source not found: ${citation.sourceId}`, { sourceId: citation.sourceId });
    }
    if (!isAttachmentTargetAllowed('citation', citation.targetType)) {
      throw new GenealogyError(
        { code: 'target-not-allowed', field: 'targetType' },
        `A citation cannot target a ${citation.targetType}.`,
      );
    }
    const exists =
      citation.targetType === 'person'
        ? personIds.has(citation.targetId)
        : citation.targetType === 'family'
          ? familyIds.has(citation.targetId)
          : citation.targetType === 'fact'
            ? factIds.has(citation.targetId)
            : citation.targetType === 'media'
              ? mediaIds.has(citation.targetId)
              : placeIds.has(citation.targetId);
    if (!exists) {
      throw notFoundError('targetId', `Target ${citation.targetType} ${citation.targetId} does not exist.`, {
        targetType: citation.targetType,
        targetId: citation.targetId,
      });
    }
  }
  const noteTargetExists = (targetType: string, targetId: string): boolean => {
    switch (targetType) {
      case 'person':
        return personIds.has(targetId);
      case 'family':
        return familyIds.has(targetId);
      case 'fact':
        return factIds.has(targetId);
      case 'source':
        return sourceIds.has(targetId);
      case 'citation':
        return citationIds.has(targetId);
      case 'media':
        return mediaIds.has(targetId);
      case 'place':
        return placeIds.has(targetId);
      case 'repository':
        return repositoryIds.has(targetId);
      case 'task':
        return taskIds.has(targetId);
      default:
        return false;
    }
  };
  for (const note of notes) {
    if (!isAttachmentTargetAllowed('note', note.targetType)) {
      throw new GenealogyError(
        { code: 'target-not-allowed', field: 'targetType' },
        `A note cannot target a ${note.targetType}.`,
      );
    }
    if (!noteTargetExists(note.targetType, note.targetId)) {
      throw notFoundError('targetId', `Target ${note.targetType} ${note.targetId} does not exist.`, {
        targetType: note.targetType,
        targetId: note.targetId,
      });
    }
  }
  const contactTargetExists = (targetType: string, targetId: string): boolean => {
    if (targetType === 'person') {
      return personIds.has(targetId);
    }
    if (targetType === 'fact') {
      return factIds.has(targetId);
    }
    if (targetType === 'repository') {
      return repositoryIds.has(targetId);
    }
    return false;
  };
  for (const contact of contacts) {
    if (!isAttachmentTargetAllowed('contact', contact.targetType)) {
      throw new GenealogyError(
        { code: 'target-not-allowed', field: 'targetType' },
        `A contact cannot target a ${contact.targetType}.`,
      );
    }
    if (!contactTargetExists(contact.targetType, contact.targetId)) {
      throw notFoundError('targetId', `Target ${contact.targetType} ${contact.targetId} does not exist.`, {
        targetType: contact.targetType,
        targetId: contact.targetId,
      });
    }
  }
  for (const task of tasks) {
    for (const target of task.targets) {
      if (!isAttachmentTargetAllowed('taskLink', target.targetType)) {
        throw new GenealogyError(
          { code: 'target-not-allowed', field: 'targetType' },
          `A taskLink cannot target a ${target.targetType}.`,
        );
      }
      const exists = noteTargetExists(target.targetType, target.targetId);
      if (!exists) {
        throw notFoundError('targetId', `Target ${target.targetType} ${target.targetId} does not exist.`, {
          targetType: target.targetType,
          targetId: target.targetId,
        });
      }
    }
  }

  const doc: GenealogyDocument = emptyDocument();
  for (const person of persons) {
    doc.persons.set(person.id, person);
  }
  for (const family of families) {
    doc.families.set(family.id, family);
  }
  const cycles = detectParentCycles(doc);
  if (cycles.length > 0) {
    throw new GenealogyError(
      { code: 'cycle', field: 'families' },
      `Import contains a parent cycle: ${cycles[0]?.message ?? 'unknown cycle'}`,
    );
  }

  return {
    addresses,
    repositories,
    places,
    sources,
    persons,
    families,
    familyFacts,
    media,
    citations,
    notes,
    contacts,
    tasks,
  };
}

export function importTree(ctx: ServiceContext, data: GenealogyImportData) {
  const prepared = prepareImport(data);
  transactionally(ctx, () => {
    for (const address of prepared.addresses) {
      ctx.repo.insertAddress(address);
    }
    for (const repository of prepared.repositories) {
      ctx.repo.insertRepository(repository);
    }
    for (const place of prepared.places) {
      ctx.repo.insertPlace(place);
    }
    for (const source of prepared.sources) {
      ctx.repo.insertSource(source);
    }
    const pendingFamilies: Array<{
      factId: string;
      fields: Pick<FactRecord, 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'>;
    }> = [];
    for (const person of prepared.persons) {
      const facts = person.facts.map((fact) => {
        if (fact.eventFamilyId === undefined) {
          return fact;
        }
        pendingFamilies.push({
          factId: fact.id,
          fields: {
            eventFamilyId: fact.eventFamilyId,
            adoptedBy: fact.adoptedBy,
            adoptionPhrase: fact.adoptionPhrase,
          },
        });
        const stripped: FactRecord = { ...fact };
        delete stripped.eventFamilyId;
        delete stripped.adoptedBy;
        delete stripped.adoptionPhrase;
        return stripped;
      });
      ctx.repo.insertPerson({ ...person, facts });
    }
    for (const family of prepared.families) {
      ctx.repo.insertFamily(family);
    }
    for (const pending of pendingFamilies) {
      ctx.repo.setFactEventFamily(pending.factId, pending.fields);
    }
    for (const fact of prepared.familyFacts) {
      ctx.repo.insertFact(fact);
    }
    for (const record of prepared.media) {
      const mediaForInsert: MediaRecord = {
        id: record.id,
        ...(record.title !== undefined ? { title: record.title } : {}),
        path: record.path,
        ...(record.date !== undefined ? { date: record.date } : {}),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
      ctx.repo.insertMedia(mediaForInsert);
    }
    for (const task of prepared.tasks) {
      ctx.repo.insertTask(task);
    }
    for (const record of prepared.media) {
      for (const link of record.links ?? []) {
        ctx.repo.addMediaLink(record.id, link);
      }
    }
    for (const citation of prepared.citations) {
      ctx.repo.insertCitation(citation);
    }
    for (const note of prepared.notes) {
      ctx.repo.insertNote(note);
    }
    for (const contact of prepared.contacts) {
      ctx.repo.insertContact(contact);
    }
  });
  ctx.queue.markWritten();
  return { persons: ctx.repo.countPersons(), families: ctx.repo.countFamilies() };
}
