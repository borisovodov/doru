import type {
  AddressRecord,
  CitationDetails,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  FamilyTarget,
  GenealogyStats,
  MediaLinkRecord,
  MediaRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonCounts,
  PersonRecord,
  PlaceRecord,
  RelativeRelation,
  RepositoryRecord,
  SourceRecord,
  TargetRef,
  TaskRecord,
  TaskTargetLink,
  UndoRedoState,
} from '@doru/domain';
import { FamilyPartnerLimitError, ParentCycleError } from '@doru/domain';
import type { IGenealogyStore } from '@doru/store';
import { OpQueue, SqliteRecordRepository, type PersonQuery, type RecordRepository } from '@doru/store/internal';
import { historyState, type ServiceContext } from './context';
import {
  addContact,
  addMedia,
  addNote,
  addSource,
  attachMedia,
  attachMediaToTargets,
  attachSource,
  attachSourceToTargets,
  deleteContact,
  deleteMedia,
  deleteNote,
  deleteSource,
  detachCitation,
  detachMedia,
  updateCitation,
  updateContact,
  updateMedia,
  updateMediaLink,
  updateNote,
  updateSource,
} from './attachments';
import {
  addFamily,
  deleteFamily,
  updateFamily,
  updateFamilyMembers,
  type FamilyChildRelationEditInput,
  type FamilyMembershipEdit,
} from './families';
import {
  addFact,
  addFactWithPlace,
  addFactWithPlaceText,
  deleteFact,
  deleteFactById,
  patchFact,
  patchFactWithPlace,
  patchFactWithPlaceText,
  setFactPlace,
  updateFact,
  updateFactWithPlace,
  type FactAdoptionBinding,
  type FactUpdatePatch,
} from './facts';
import { importTree as importTreeCommand, type GenealogyImportData } from './import';
import {
  addPerson,
  addRelative,
  deletePerson,
  linkRelative,
  patchPerson,
  updatePerson,
  type PersonNamePatch,
  type PersonUpdatePatch,
} from './persons';
import { addPlace, deletePlace, updatePlace } from './places';
import {
  getAddress,
  getFact,
  getFamily,
  getMedia,
  getPerson,
  getPlace,
  getRepository,
  getSource,
  listAddresses,
  listAllCitations,
  listAllContacts,
  listAllFacts,
  listAllMedia,
  listAllPersons,
  listCitationsFor,
  listCitationRecordsFor,
  listContactsFor,
  listFactsFor,
  listFactsForPlace,
  listFamilies,
  listFamiliesForPerson,
  listMediaFor,
  listMediaLinksFor,
  listNotes,
  listNotesFor,
  listPersons,
  listPlaces,
  listPlacesByIds,
  listRepositories,
  listSources,
  listTasks,
  listTasksFor,
  listTaskLinksFor,
  personCounts,
  searchPersons,
  stats,
  targetExistsQuery,
  type PersonFactQuery,
  type PersonFactSearchResult,
} from './queries';
import {
  addAddress,
  addRepository,
  addTask,
  addTaskLink,
  deleteAddress,
  deleteRepository,
  deleteTask,
  deleteTaskLink,
  updateAddress,
  updateRepository,
  updateTask,
} from './registries';

export type {
  FamilyChildRelationEditInput,
  FamilyMembershipEdit,
  FactAdoptionBinding,
  FactUpdatePatch,
  GenealogyImportData,
  PersonNamePatch,
  PersonUpdatePatch,
};
export type { PersonFactQuery, PersonFactSearchResult };
export { FamilyPartnerLimitError, ParentCycleError };

export interface GenealogyServiceOptions {
  /** Called after every committed write by this service (tree watcher). */
  onWrite?: (() => void) | undefined;
}

/**
 * The single public facade over a project's genealogical data: every write
 * command validates and normalizes its input with the shared domain rules
 * and applies ops through the store; every read goes through the query
 * methods. Adapters (IPC, agents, GEDCOM mapping) only map arguments and
 * results through this class.
 */
export class GenealogyService {
  private readonly ctx: ServiceContext;

  constructor(repo: RecordRepository, queue: OpQueue) {
    this.ctx = { repo, queue };
  }

  // --- queries -------------------------------------------------------------

  listPersons(options: PersonQuery = {}): PersonRecord[] {
    return listPersons(this.ctx, options);
  }

  searchPersons(options: PersonFactQuery = {}): PersonFactSearchResult {
    return searchPersons(this.ctx, options);
  }

  listAllPersons(): PersonRecord[] {
    return listAllPersons(this.ctx);
  }

  getPerson(id: string): PersonRecord | undefined {
    return getPerson(this.ctx, id);
  }

  getFamily(id: string): FamilyRecord | undefined {
    return getFamily(this.ctx, id);
  }

  getFact(id: string): FactRecord | undefined {
    return getFact(this.ctx, id);
  }

  getSource(id: string): SourceRecord | undefined {
    return getSource(this.ctx, id);
  }

  getPlace(id: string): PlaceRecord | undefined {
    return getPlace(this.ctx, id);
  }

  getMedia(id: string): MediaRecord | undefined {
    return getMedia(this.ctx, id);
  }

  getRepository(id: string): RepositoryRecord | undefined {
    return getRepository(this.ctx, id);
  }

  getAddress(id: string): AddressRecord | undefined {
    return getAddress(this.ctx, id);
  }

  /** Whether a record of the given target type exists. */
  targetExists(targetType: string, targetId: string): boolean {
    return targetExistsQuery(this.ctx, targetType, targetId);
  }

  listFamilies(): FamilyRecord[] {
    return listFamilies(this.ctx);
  }

  listFamiliesForPerson(personId: string): FamilyRecord[] {
    return listFamiliesForPerson(this.ctx, personId);
  }

  stats(): GenealogyStats {
    return stats(this.ctx);
  }

  listNotes(): NoteRecord[] {
    return listNotes(this.ctx);
  }

  listNotesFor(targetType: string, targetId: string): NoteRecord[] {
    return listNotesFor(this.ctx, targetType, targetId);
  }

  listSources(): SourceRecord[] {
    return listSources(this.ctx);
  }

  listCitationsFor(targetType: string, targetId: string): Array<{ id: string; source: SourceRecord }> {
    return listCitationsFor(this.ctx, targetType, targetId);
  }

  listCitationRecordsFor(targetType: string, targetId: string): CitationRecord[] {
    return listCitationRecordsFor(this.ctx, targetType, targetId);
  }

  listAllCitations(): CitationRecord[] {
    return listAllCitations(this.ctx);
  }

  listFactsFor(personId?: string, familyId?: string): FactRecord[] {
    return listFactsFor(this.ctx, personId, familyId);
  }

  listAllFacts(): FactRecord[] {
    return listAllFacts(this.ctx);
  }

  listMediaFor(targetType: string, targetId: string): MediaRecord[] {
    return listMediaFor(this.ctx, targetType, targetId);
  }

  listAllMedia(): MediaRecord[] {
    return listAllMedia(this.ctx);
  }

  listMediaLinksFor(targetType: string, targetId: string): Array<{ media: MediaRecord; link: MediaLinkRecord }> {
    return listMediaLinksFor(this.ctx, targetType, targetId);
  }

  personCounts(personIds: string[]): Record<string, PersonCounts> {
    return personCounts(this.ctx, personIds);
  }

  listPlaces(): PlaceRecord[] {
    return listPlaces(this.ctx);
  }

  getPlaces(ids: readonly string[]): PlaceRecord[] {
    return listPlacesByIds(this.ctx, ids);
  }

  listFactsForPlace(placeId: string): FactRecord[] {
    return listFactsForPlace(this.ctx, placeId);
  }

  listContactsFor(targetType: string, targetId: string): ContactRecord[] {
    return listContactsFor(this.ctx, targetType, targetId);
  }

  listAllContacts(): ContactRecord[] {
    return listAllContacts(this.ctx);
  }

  listRepositories(): RepositoryRecord[] {
    return listRepositories(this.ctx);
  }

  listAddresses(): AddressRecord[] {
    return listAddresses(this.ctx);
  }

  listTasks(): TaskRecord[] {
    return listTasks(this.ctx);
  }

  listTasksFor(targetType: string, targetId: string): TaskRecord[] {
    return listTasksFor(this.ctx, targetType, targetId);
  }

  listTaskLinksFor(targetType: string, targetId: string): TaskTargetLink[] {
    return listTaskLinksFor(this.ctx, targetType, targetId);
  }

  // --- history -------------------------------------------------------------

  undo(): UndoRedoState {
    const pending = this.ctx.queue.peekUndo();
    if (pending) {
      try {
        this.ctx.repo.transaction(() => {
          pending.inverse({ repo: this.ctx.repo });
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/no longer exists|cannot merge deleted|cannot be undone safely/.test(message)) {
          this.ctx.queue.discardUndo();
          return { ...historyState(this.ctx), undoBlocked: true };
        }
        throw error;
      }
      this.ctx.queue.commitUndo();
    }
    return historyState(this.ctx);
  }

  redo(): UndoRedoState {
    const pending = this.ctx.queue.peekRedo();
    if (pending) {
      const applied = this.ctx.repo.transaction(() => {
        if (pending.redoSafe !== undefined && !pending.redoSafe({ repo: this.ctx.repo })) {
          return false;
        }
        for (const snapshot of pending.snapshots ?? []) {
          this.ctx.repo.bindSnapshots(snapshot);
        }
        pending.apply({ repo: this.ctx.repo });
        return true;
      });
      if (applied) {
        this.ctx.queue.commitRedo();
      } else {
        this.ctx.queue.discardRedo(pending);
        return { ...historyState(this.ctx), redoBlocked: true };
      }
    }
    return historyState(this.ctx);
  }

  // --- persons -------------------------------------------------------------

  addPerson(person: NewRecord<PersonRecord>): UndoRedoState {
    return addPerson(this.ctx, person);
  }

  updatePerson(before: NewRecord<PersonRecord>, after: NewRecord<PersonRecord>): UndoRedoState {
    return updatePerson(this.ctx, before, after);
  }

  deletePerson(person: NewRecord<PersonRecord>): UndoRedoState {
    return deletePerson(this.ctx, person);
  }

  patchPerson(personId: string, patch: PersonUpdatePatch): UndoRedoState {
    return patchPerson(this.ctx, personId, patch);
  }

  addRelative(
    relation: RelativeRelation,
    anchorId: string,
    person: NewRecord<PersonRecord>,
    target?: FamilyTarget,
  ): UndoRedoState {
    return addRelative(this.ctx, relation, anchorId, person, target);
  }

  linkRelative(
    relation: RelativeRelation,
    anchorId: string,
    relativeId: string,
    target?: FamilyTarget,
  ): { familyId: string; state: UndoRedoState } {
    return linkRelative(this.ctx, relation, anchorId, relativeId, target);
  }

  // --- families ------------------------------------------------------------

  addFamily(family: NewRecord<FamilyRecord>): UndoRedoState {
    return addFamily(this.ctx, family);
  }

  updateFamily(before: NewRecord<FamilyRecord>, after: NewRecord<FamilyRecord>): UndoRedoState {
    return updateFamily(this.ctx, before, after);
  }

  updateFamilyMembers(familyId: string, edit: FamilyMembershipEdit): UndoRedoState {
    return updateFamilyMembers(this.ctx, familyId, edit);
  }

  deleteFamily(family: NewRecord<FamilyRecord>): UndoRedoState {
    return deleteFamily(this.ctx, family);
  }

  // --- places --------------------------------------------------------------

  addPlace(place: NewRecord<PlaceRecord>): UndoRedoState {
    return addPlace(this.ctx, place);
  }

  updatePlace(before: NewRecord<PlaceRecord>, after: NewRecord<PlaceRecord>): UndoRedoState {
    return updatePlace(this.ctx, before, after);
  }

  deletePlace(place: NewRecord<PlaceRecord>): UndoRedoState {
    return deletePlace(this.ctx, place);
  }

  setFactPlace(factId: string, placeId: string | undefined, expectedPlaceId?: string): string | undefined {
    return setFactPlace(this.ctx, factId, placeId, expectedPlaceId);
  }

  // --- sources and citations ------------------------------------------------

  addSource(
    source: NewRecord<SourceRecord>,
    targetType?: string,
    targetId?: string,
    details?: CitationDetails,
  ): UndoRedoState {
    return addSource(this.ctx, source, targetType, targetId, details);
  }

  updateSource(before: NewRecord<SourceRecord>, after: NewRecord<SourceRecord>): UndoRedoState {
    return updateSource(this.ctx, before, after);
  }

  deleteSource(source: NewRecord<SourceRecord>): UndoRedoState {
    return deleteSource(this.ctx, source);
  }

  attachSource(sourceId: string, targetType: string, targetId: string, details?: CitationDetails): UndoRedoState {
    return attachSource(this.ctx, sourceId, targetType, targetId, details);
  }

  attachSourceToTargets(sourceId: string, targets: readonly TargetRef[]): UndoRedoState {
    return attachSourceToTargets(this.ctx, sourceId, targets);
  }

  updateCitation(before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>): UndoRedoState {
    return updateCitation(this.ctx, before, after);
  }

  detachCitation(citationId: string): UndoRedoState {
    return detachCitation(this.ctx, citationId);
  }

  // --- facts, notes, media ---------------------------------------------------

  addFact(fact: FactRecord, adoption?: FactAdoptionBinding): UndoRedoState {
    return addFact(this.ctx, fact, adoption);
  }

  addFactWithPlace(fact: FactRecord, place: NewRecord<PlaceRecord>, adoption?: FactAdoptionBinding): UndoRedoState {
    return addFactWithPlace(this.ctx, fact, place, adoption);
  }

  addFactWithPlaceText(fact: FactRecord, placeText?: string, adoption?: FactAdoptionBinding): UndoRedoState {
    return addFactWithPlaceText(this.ctx, fact, placeText, adoption);
  }

  updateFact(before: FactRecord, after: FactRecord, adoption?: FactAdoptionBinding): UndoRedoState {
    return updateFact(this.ctx, before, after, adoption);
  }

  updateFactWithPlace(
    before: FactRecord,
    after: FactRecord,
    place: NewRecord<PlaceRecord>,
    adoption?: FactAdoptionBinding,
  ): UndoRedoState {
    return updateFactWithPlace(this.ctx, before, after, place, adoption);
  }

  deleteFact(fact: FactRecord): UndoRedoState {
    return deleteFact(this.ctx, fact);
  }

  deleteFactById(factId: string): UndoRedoState {
    return deleteFactById(this.ctx, factId);
  }

  patchFact(factId: string, patch: FactUpdatePatch): UndoRedoState {
    return patchFact(this.ctx, factId, patch);
  }

  patchFactWithPlace(factId: string, patch: FactUpdatePatch, place: NewRecord<PlaceRecord>): UndoRedoState {
    return patchFactWithPlace(this.ctx, factId, patch, place);
  }

  patchFactWithPlaceText(factId: string, patch: FactUpdatePatch, placeText: string | null | undefined): UndoRedoState {
    return patchFactWithPlaceText(this.ctx, factId, patch, placeText);
  }

  addNote(note: NewRecord<NoteRecord>): UndoRedoState {
    return addNote(this.ctx, note);
  }

  updateNote(before: NewRecord<NoteRecord>, after: NewRecord<NoteRecord>): UndoRedoState {
    return updateNote(this.ctx, before, after);
  }

  deleteNote(note: NewRecord<NoteRecord>): UndoRedoState {
    return deleteNote(this.ctx, note);
  }

  addMedia(media: NewMediaRecord): UndoRedoState {
    return addMedia(this.ctx, media);
  }

  updateMedia(before: NewMediaRecord, after: NewMediaRecord): UndoRedoState {
    return updateMedia(this.ctx, before, after);
  }

  deleteMedia(media: NewMediaRecord): UndoRedoState {
    return deleteMedia(this.ctx, media);
  }

  attachMedia(link: NewMediaLinkRecord): UndoRedoState {
    return attachMedia(this.ctx, link);
  }

  attachMediaToTargets(mediaId: string, targets: readonly TargetRef[]): UndoRedoState {
    return attachMediaToTargets(this.ctx, mediaId, targets);
  }

  updateMediaLink(before: NewRecord<MediaLinkRecord>, after: NewRecord<MediaLinkRecord>): UndoRedoState {
    return updateMediaLink(this.ctx, before, after);
  }

  detachMedia(link: NewRecord<MediaLinkRecord>): UndoRedoState {
    return detachMedia(this.ctx, link);
  }

  // --- contacts --------------------------------------------------------------

  addContact(contact: NewRecord<ContactRecord>): UndoRedoState {
    return addContact(this.ctx, contact);
  }

  deleteContact(contact: NewRecord<ContactRecord>): UndoRedoState {
    return deleteContact(this.ctx, contact);
  }

  updateContact(before: NewRecord<ContactRecord>, after: NewRecord<ContactRecord>): UndoRedoState {
    return updateContact(this.ctx, before, after);
  }

  // --- registries: repositories, addresses, tasks -----------------------------

  addRepository(repository: NewRecord<RepositoryRecord>): UndoRedoState {
    return addRepository(this.ctx, repository);
  }

  updateRepository(before: NewRecord<RepositoryRecord>, after: NewRecord<RepositoryRecord>): UndoRedoState {
    return updateRepository(this.ctx, before, after);
  }

  deleteRepository(repository: NewRecord<RepositoryRecord>): UndoRedoState {
    return deleteRepository(this.ctx, repository);
  }

  addAddress(address: NewRecord<AddressRecord>): UndoRedoState {
    return addAddress(this.ctx, address);
  }

  updateAddress(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): UndoRedoState {
    return updateAddress(this.ctx, before, after);
  }

  deleteAddress(address: NewRecord<AddressRecord>): UndoRedoState {
    return deleteAddress(this.ctx, address);
  }

  addTask(task: NewRecord<TaskRecord>): UndoRedoState {
    return addTask(this.ctx, task);
  }

  addTaskLink(link: TaskTargetLink): UndoRedoState {
    return addTaskLink(this.ctx, link);
  }

  deleteTaskLink(link: TaskTargetLink): UndoRedoState {
    return deleteTaskLink(this.ctx, link);
  }

  updateTask(before: NewRecord<TaskRecord>, after: NewRecord<TaskRecord>): UndoRedoState {
    return updateTask(this.ctx, before, after);
  }

  deleteTask(task: NewRecord<TaskRecord>): UndoRedoState {
    return deleteTask(this.ctx, task);
  }

  // --- bulk import -----------------------------------------------------------

  /** Writes a complete imported tree in one transaction without undo entries. */
  importTree(data: GenealogyImportData): GenealogyStats {
    return importTreeCommand(this.ctx, data);
  }
}

/**
 * Builds a service over an open store, wiring the operation queue and the
 * optional write hook used by the tree watcher.
 */
export function createGenealogyService(
  store: IGenealogyStore,
  options: GenealogyServiceOptions = {},
): GenealogyService {
  const repo = new SqliteRecordRepository(store.db);
  const queue = new OpQueue(options.onWrite);
  return new GenealogyService(repo, queue);
}
