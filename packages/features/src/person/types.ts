import type { MediaWithPath } from '@doru/ui/domain';
import type { AttachmentApi } from '../attachments/useAttachments';
import type {
  AddressRecord,
  CitationDetails,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  MediaLinkRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TargetRef,
  TaskRecord,
  TaskTargetLink,
} from '@doru/domain';

export type { MediaWithPath } from '@doru/ui/domain';

/** Media operations for one target. */
export interface MediaTargetApi {
  getMediaFor(targetType: string, targetId: string): Promise<MediaWithPath[]>;
  getAllMedia(): Promise<MediaWithPath[]>;
  addMediaToTarget(targetType: string, targetId: string): Promise<void>;
  addMediaUrlToTarget(targetType: string, targetId: string, url: string): Promise<void>;
  attachMedia(link: NewMediaLinkRecord): Promise<void>;
  attachMediaToTargets?(mediaId: string, targets: TargetRef[]): Promise<void>;
  updateMediaLink(before: NewRecord<MediaLinkRecord>, after: NewRecord<MediaLinkRecord>): Promise<void>;
  detachMedia(link: NewMediaLinkRecord): Promise<void>;
  deleteMedia(media: NewMediaRecord): Promise<void>;
}

/** Media operations used by the media editor. */
export interface MediaAdminApi extends MediaTargetApi {
  getMedia(id: string): Promise<MediaWithPath | undefined>;
  /** Opens a source from a media attachment link. */
  openSource?: ((sourceId: string) => void) | undefined;
  updateMedia(before: NewMediaRecord, after: NewMediaRecord): Promise<void>;
}

export interface AttachmentsApi extends AttachmentApi, MediaTargetApi {
  addNote(note: NewRecord<NoteRecord>): Promise<void>;
  updateNote(before: NewRecord<NoteRecord>, after: NewRecord<NoteRecord>): Promise<void>;
  deleteNote(note: NewRecord<NoteRecord>): Promise<void>;
  updateCitation(before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>): Promise<void>;
  getSources(): Promise<NewRecord<SourceRecord>[]>;
  addSource(
    source: NewRecord<SourceRecord>,
    targetType?: string,
    targetId?: string,
    citation?: CitationDetails,
  ): Promise<void>;
  attachSource(sourceId: string, targetType: string, targetId: string, citation?: CitationDetails): Promise<void>;
  attachSourceToTargets?(sourceId: string, targets: TargetRef[]): Promise<void>;
  detachCitation(citationId: string): Promise<void>;
  addContact(contact: NewRecord<ContactRecord>): Promise<void>;
  updateContact(before: NewRecord<ContactRecord>, after: NewRecord<ContactRecord>): Promise<void>;
  deleteContact(contact: NewRecord<ContactRecord>): Promise<void>;
  getTasksFor(targetType: string, targetId: string): Promise<NewRecord<TaskRecord>[]>;
  getAllTasks(): Promise<NewRecord<TaskRecord>[]>;
  addTask(task: NewRecord<TaskRecord>): Promise<void>;
  updateTask(before: NewRecord<TaskRecord>, after: NewRecord<TaskRecord>): Promise<void>;
  deleteTask(task: NewRecord<TaskRecord>): Promise<void>;
  addTaskLink(link: TaskTargetLink): Promise<void>;
  deleteTaskLink(link: TaskTargetLink): Promise<void>;
  /** Opens the task tab of the app (host-level navigation). */
  openTask?: ((taskId: string) => void) | undefined;
}

/**
 * The service surface the person editor needs from its host application.
 * Grouping the callbacks into one object keeps component props small and
 * makes the wiring explicit in the app layer.
 */
export interface PersonEditorApi extends AttachmentsApi {
  addPerson(person: NewRecord<PersonRecord>): Promise<void>;
  updatePerson(before: NewRecord<PersonRecord>, after: NewRecord<PersonRecord>): Promise<void>;
  getFamilies(): Promise<NewRecord<FamilyRecord>[]>;
  addFamily(family: NewRecord<FamilyRecord>): Promise<void>;
  updateFamily(before: NewRecord<FamilyRecord>, after: NewRecord<FamilyRecord>): Promise<void>;
  deleteFamily(family: NewRecord<FamilyRecord>): Promise<void>;
  /** Opens the source tab of the app (host-level navigation). */
  openSource?: ((sourceId: string) => void) | undefined;
  getFacts(personId?: string, familyId?: string): Promise<FactRecord[]>;
  addFact(fact: FactRecord): Promise<void>;
  updateFact(before: FactRecord, after: FactRecord): Promise<void>;
  updateFactWithPlace(before: FactRecord, after: FactRecord, place: NewRecord<PlaceRecord>): Promise<void>;
  deleteFact(fact: FactRecord): Promise<void>;
  getMedia(personId: string): Promise<MediaWithPath[]>;
  addMedia(personId: string): Promise<void>;
  deleteMedia(media: NewMediaRecord): Promise<void>;
  getPlaces(): Promise<NewRecord<PlaceRecord>[]>;
  addPlace(place: NewRecord<PlaceRecord>): Promise<void>;
  getAddresses(): Promise<NewRecord<AddressRecord>[]>;
  getAddress(id: string): Promise<NewRecord<AddressRecord> | undefined>;
  addAddress(address: NewRecord<AddressRecord>): Promise<NewRecord<AddressRecord>>;
  updateAddress(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): Promise<NewRecord<AddressRecord>>;
  deleteAddress(address: NewRecord<AddressRecord>): Promise<void>;
}

/** The service surface the source tab needs from its host application. */
export interface SourceEditorApi extends AttachmentsApi {
  updateSource(before: NewRecord<SourceRecord>, after: NewRecord<SourceRecord>): Promise<void>;
  deleteSource(source: NewRecord<SourceRecord>): Promise<void>;
  getRepositories(): Promise<NewRecord<RepositoryRecord>[]>;
  addRepository(repository: NewRecord<RepositoryRecord>): Promise<void>;
}

/** The service surface the place tab needs from its host application. */
export interface PlaceEditorApi extends AttachmentsApi {
  getPlaces(): Promise<NewRecord<PlaceRecord>[]>;
  addPlace(place: NewRecord<PlaceRecord>): Promise<void>;
  updatePlace(before: NewRecord<PlaceRecord>, after: NewRecord<PlaceRecord>): Promise<void>;
  deletePlace(place: NewRecord<PlaceRecord>): Promise<void>;
  /** Changes only the fact's place link; resolves to the stored place id. */
  setFactPlace(factId: string, placeId?: string, expectedPlaceId?: string): Promise<string | undefined>;
}

/** The service surface the registries view needs from its host application. */
export interface RegistriesEditorApi extends AttachmentsApi {
  getRepositories(): Promise<NewRecord<RepositoryRecord>[]>;
  addRepository(repository: NewRecord<RepositoryRecord>): Promise<void>;
  updateRepository(before: NewRecord<RepositoryRecord>, after: NewRecord<RepositoryRecord>): Promise<void>;
  deleteRepository(repository: NewRecord<RepositoryRecord>): Promise<void>;
  updateSource(before: NewRecord<SourceRecord>, after: NewRecord<SourceRecord>): Promise<void>;
  addAddress(address: NewRecord<AddressRecord>): Promise<void>;
  updateAddress(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): Promise<void>;
  deleteAddress(address: NewRecord<AddressRecord>): Promise<void>;
  getAddress(id: string): Promise<NewRecord<AddressRecord> | undefined>;
}

/** The service surface the task tab needs from its host application. */
export interface TaskEditorApi extends AttachmentsApi {}

/** The service surface the family tab needs from its host application. */
export interface FamilyEditorApi extends AttachmentsApi {
  getFacts(personId?: string, familyId?: string): Promise<FactRecord[]>;
  addFact(fact: FactRecord): Promise<void>;
  updateFact(before: FactRecord, after: FactRecord): Promise<void>;
  updateFactWithPlace(before: FactRecord, after: FactRecord, place: NewRecord<PlaceRecord>): Promise<void>;
  deleteFact(fact: FactRecord): Promise<void>;
  getPlaces(): Promise<NewRecord<PlaceRecord>[]>;
  addPlace(place: NewRecord<PlaceRecord>): Promise<void>;
  getAddresses(): Promise<NewRecord<AddressRecord>[]>;
  addAddress(address: NewRecord<AddressRecord>): Promise<NewRecord<AddressRecord>>;
  updateAddress(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): Promise<NewRecord<AddressRecord>>;
  deleteAddress(address: NewRecord<AddressRecord>): Promise<void>;
  updateFamily(before: NewRecord<FamilyRecord>, after: NewRecord<FamilyRecord>): Promise<void>;
  deleteFamily(family: NewRecord<FamilyRecord>): Promise<void>;
}
