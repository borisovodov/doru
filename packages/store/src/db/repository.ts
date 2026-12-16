import type { DatabaseSync } from 'node:sqlite';
import type {
  AddressRecord,
  AttachmentsSnapshot,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FactType,
  FamilyRecord,
  MediaLinkRecord,
  MediaRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
  TaskTargetLink,
  TreeDocument,
} from '@doru/domain';
import { compareFamilyUnions, emptyAttachments, parentFamilyRank, sortFamilyLinks } from '@doru/domain';
import { AddressRepo } from './addressRepo';
import { AttachmentRepo } from './attachmentRepo';
import { dateOwnerKey, DateRepo, type DateReservations } from './dateRepo';
import { FactRepo } from './factRepo';
import { FamilyRepo } from './familyRepo';
import { MediaRepo } from './mediaRepo';
import { NameRepo } from './nameRepo';
import { NoteRepo } from './noteRepo';
import { PersonRepo, type PersonQuery, type PersonRow } from './personRepo';
import { PlaceRepo } from './placeRepo';
import { RepositoryRepo } from './repositoryRepo';
import { ResearchRepo } from './researchRepo';
import { SourceRepo } from './sourceRepo';
import { TransactionScope } from './transaction';

export type { PersonQuery } from './personRepo';

export interface TreeRepository {
  insertPerson(person: NewRecord<PersonRecord>): void;
  updatePerson(person: NewRecord<PersonRecord>): void;
  getPerson(id: string): PersonRecord | undefined;
  deletePerson(id: string): boolean;
  listPersons(query?: PersonQuery): PersonRecord[];
  listPersonsByIds(ids: readonly string[]): PersonRecord[];
  /** Filter candidate person ids by sex and name search without hydrating them. */
  filterPersonIds(ids: readonly string[], query?: PersonQuery): string[];
  listAllPersons(): PersonRecord[];
  countPersons(): number;
  countFamilies(): number;
  /** Bumps a person's aggregate edit instant without rewriting names or facts. */
  setPersonUpdatedAt(personId: string, updatedAt: number): void;
  insertFamily(family: NewRecord<FamilyRecord>): void;
  updateFamily(family: NewRecord<FamilyRecord>): void;
  /** Bumps a family's aggregate edit instant without rewriting links or facts. */
  setFamilyUpdatedAt(familyId: string, updatedAt: number): void;
  /** Rekeys child father/mother relations after the derived partner order changes. */
  remapChildRelations(
    familyId: string,
    fromPartners: readonly string[],
    toPartners: readonly string[],
    childRelations?: ReadonlyMap<
      string,
      {
        byPerson: ReadonlyMap<string, string | null>;
        edited: readonly [boolean, boolean];
        unassignedEdits: readonly [boolean, boolean];
      }
    >,
  ): void;
  getFamily(id: string): FamilyRecord | undefined;
  deleteFamily(id: string): boolean;
  listFamilies(): FamilyRecord[];
  /**
   * Families with their link rows but without person hydration or derived
   * order. Use this for graph checks (cycles, target existence) and other
   * identity-only work; presentation code should use `listFamilies`.
   */
  listFamiliesForGraph(): FamilyRecord[];
  /** Every family the person belongs to, as a partner or a child. */
  listFamiliesForPerson(personId: string): FamilyRecord[];
  /** The person's raw family rows, without person hydration or derived order. */
  listFamiliesForPersonForGraph(personId: string): FamilyRecord[];
  insertFact(fact: FactRecord): void;
  updateFact(fact: FactRecord): void;
  getFact(id: string): FactRecord | undefined;
  /** Reconnects a fact to an address without rewriting its other fields. */
  setFactAddressId(factId: string, addressId: string | undefined): void;
  /** Reconnects a fact to its primary place without rewriting other fields. */
  setFactPlaceId(factId: string, placeId: string | undefined): void;
  /** Changes only the fact's place link, including a move between places. */
  updateFactPlaceId(factId: string, placeId: string | undefined): void;
  /** Clears the deleted place from the current fact. */
  clearFactPlaceId(factId: string, placeId: string): void;
  deleteFact(id: string): boolean;
  /** Sets the event-level FAMC fields after the family records exist. */
  setFactEventFamily(factId: string, fields: Pick<FactRecord, 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'>): void;
  /** Clears the event-level FAMC fields when their family is deleted. */
  clearFactEventFamily(familyId: string): void;
  listFactsForPerson(personId: string): FactRecord[];
  listFactsForFamily(familyId: string): FactRecord[];
  /** Facts that refer to a family through the event-level FAMC column. */
  listFactsLinkedToFamily(familyId: string): FactRecord[];
  /** Fact ids that reference an address. */
  listFactIdsForAddress(addressId: string): string[];
  /** Every fact in the tree, ordered by date. */
  listAllFacts(): FactRecord[];
  /** Positive person facts (optionally one type), ordered by date, for fact search. */
  listPersonFactsForSearch(factType?: FactType): FactRecord[];
  /** Facts that happened at the given place. */
  listFactsForPlace(placeId: string): FactRecord[];
  insertPlace(place: NewRecord<PlaceRecord>): void;
  updatePlace(place: NewRecord<PlaceRecord>): void;
  getPlace(id: string): PlaceRecord | undefined;
  deletePlace(id: string): boolean;
  listPlaces(): PlaceRecord[];
  insertSource(source: NewRecord<SourceRecord>): void;
  updateSource(source: NewRecord<SourceRecord>): void;
  getSource(id: string): SourceRecord | undefined;
  deleteSource(id: string): boolean;
  listSources(): SourceRecord[];
  /** Sources held at one repository, for the repository delete/undo snapshot. */
  listSourcesForRepository(repositoryId: string): Array<{ id: string; repositoryId: string }>;
  setSourceRepository(sourceId: string, repositoryId: string | undefined): void;
  addSourceCitation(sourceId: string, targetType: string, targetId: string): void;
  insertCitation(citation: NewRecord<CitationRecord>): void;
  updateCitation(citation: NewRecord<CitationRecord>): void;
  deleteCitation(id: string): boolean;
  getCitation(id: string): CitationRecord | undefined;
  listCitationsFor(targetType: string, targetId: string): Array<{ id: string; source: SourceRecord }>;
  /** Full citation rows for a target, including page and quality. */
  listCitationRecordsFor(targetType: string, targetId: string): CitationRecord[];
  /** Every citation in the tree. */
  listAllCitations(): CitationRecord[];
  insertNote(note: NewRecord<NoteRecord>): void;
  updateNote(note: NewRecord<NoteRecord>): void;
  getNote(id: string): NoteRecord | undefined;
  deleteNote(id: string): boolean;
  listNotes(): NoteRecord[];
  listNotesFor(targetType: string, targetId: string): NoteRecord[];
  insertMedia(media: NewMediaRecord): void;
  updateMedia(media: NewMediaRecord): void;
  getMedia(id: string): MediaRecord | undefined;
  deleteMedia(id: string): boolean;
  addMediaLink(mediaId: string, link: NewMediaLinkRecord): void;
  /** Direct media links of a target, without recursive attachment collection. */
  listMediaLinksFor(targetType: string, targetId: string): Array<{ media: MediaRecord; link: MediaLinkRecord }>;
  updateMediaLink(link: NewRecord<MediaLinkRecord>): void;
  updateMediaLinkRow(link: NewRecord<MediaLinkRecord>): void;
  normalizePrimaryLink(targetType: string, targetId: string): void;
  removeMediaLink(id: string): boolean;
  listMediaFor(targetType: string, targetId: string): MediaRecord[];
  listAllMedia(): MediaRecord[];
  insertRepository(repository: NewRecord<RepositoryRecord>): void;
  updateRepository(repository: NewRecord<RepositoryRecord>): void;
  /** Reconnects a repository to an address without rewriting its other fields. */
  setRepositoryAddressId(repositoryId: string, addressId: string | undefined): void;
  getRepository(id: string): RepositoryRecord | undefined;
  deleteRepository(id: string): boolean;
  listRepositories(): RepositoryRecord[];
  insertAddress(address: NewRecord<AddressRecord>): void;
  updateAddress(address: NewRecord<AddressRecord>): void;
  getAddress(id: string): AddressRecord | undefined;
  listAddresses(): AddressRecord[];
  deleteAddress(id: string): boolean;
  insertContact(contact: NewRecord<ContactRecord>): void;
  deleteContact(id: string): boolean;
  updateContact(contact: NewRecord<ContactRecord>): void;
  listContactsFor(targetType: string, targetId: string): ContactRecord[];
  listAllContacts(): ContactRecord[];
  insertTask(task: NewRecord<TaskRecord>): void;
  updateTask(task: NewRecord<TaskRecord>): void;
  getTask(id: string): TaskRecord | undefined;
  deleteTask(id: string): boolean;
  listTasks(): TaskRecord[];
  listTasksFor(targetType: string, targetId: string): TaskRecord[];
  listTaskLinksFor(targetType: string, targetId: string): TaskTargetLink[];
  insertTaskLink(link: TaskTargetLink): void;
  deleteTaskLink(id: string): boolean;
  getTaskLink(id: string): TaskTargetLink | undefined;
  deleteTaskLinksFor(targetType: string, targetId: string): void;
  /** Everything attached to a target, for op snapshots before a cascade delete. */
  listAttachmentsFor(targetType: string, targetId: string): AttachmentsSnapshot;
  /** Removes every attachment of a target (cascade part of entity deletion). */
  deleteAttachmentsFor(targetType: string, targetId: string): void;
  /** Re-targets attachments when an edit folds one row into another. */
  moveAttachments(
    fromType: string,
    fromId: string,
    toType: string,
    toId: string,
    snapshot: AttachmentsSnapshot,
  ): AttachmentsSnapshot['mediaLinks'];
  /** Re-inserts a previously captured snapshot (the inverse of a cascade). */
  restoreAttachments(snapshot: AttachmentsSnapshot): void;
  /** Binds a snapshot tree to the current application's removal set. */
  bindSnapshots(snapshot: AttachmentsSnapshot): void;
  toTreeDocument(): TreeDocument;
  transaction<T>(fn: () => T): T;
}

/**
 * Facade over the per-entity repositories. Ops and services talk to this
 * interface; the entity split underneath is an implementation detail. The
 * facade also composes the aggregates: the person row plus names (NameRepo)
 * and facts (FactRepo), and the attachment snapshots used by ops.
 */
export class SqliteTreeRepository implements TreeRepository {
  private readonly db: DatabaseSync;
  private readonly transactions: TransactionScope;
  private readonly snapshotMarkers = new WeakMap<object, Set<string>>();
  private readonly transactionFrames: Set<string>[] = [];
  private readonly restoreScopes: Set<AttachmentsSnapshot>[] = [];
  private readonly persons: PersonRepo;
  private readonly names: NameRepo;
  private readonly families: FamilyRepo;
  private readonly facts: FactRepo;
  private readonly places: PlaceRepo;
  private readonly sources: SourceRepo;
  private readonly notes: NoteRepo;
  private readonly media: MediaRepo;
  private readonly attachments: AttachmentRepo;
  private readonly repositories: RepositoryRepo;
  private readonly research: ResearchRepo;
  private readonly addresses: AddressRepo;

  constructor(db: DatabaseSync) {
    this.db = db;
    this.transactions = new TransactionScope(db);
    const dates = new DateRepo(db);
    this.persons = new PersonRepo(db, this.transactions);
    this.names = new NameRepo(db, this.transactions);
    this.families = new FamilyRepo(db, this.transactions);
    this.facts = new FactRepo(db, dates, this.transactions);
    this.places = new PlaceRepo(db, this.transactions);
    this.sources = new SourceRepo(db, dates, this.transactions);
    this.notes = new NoteRepo(db);
    this.media = new MediaRepo(db, dates, this.transactions);
    this.attachments = new AttachmentRepo(db);
    this.repositories = new RepositoryRepo(db);
    this.research = new ResearchRepo(db, this.transactions);
    this.addresses = new AddressRepo(db);
  }

  insertPerson(person: NewRecord<PersonRecord>): void {
    this.transactions.run(() => {
      this.persons.insertPerson({
        id: person.id,
        sex: person.sex,
        createdAt: person.createdAt,
        updatedAt: person.updatedAt,
      });
      this.names.replaceNamesForPerson(person.id, person.names);
      for (const fact of person.facts) {
        this.facts.insertFact(fact);
      }
    });
  }

  /**
   * Replaces the person aggregate: identity fields and names are rewritten
   * in full, facts are synchronized by id (inserted when new, updated when
   * present, deleted when missing from the incoming list). Callers pass the
   * complete facts list; the before/after snapshot semantics make a save
   * from a stale view drop facts it did not know about — the renderer
   * reloads on external changes to keep that window small.
   */
  updatePerson(person: NewRecord<PersonRecord>): void {
    this.transactions.run(() => {
      const oldFacts = this.facts.listFactsForPerson(person.id);
      const reservedDates = factDateReservations(oldFacts);
      this.persons.updatePerson({
        id: person.id,
        sex: person.sex,
        createdAt: person.createdAt,
        updatedAt: person.updatedAt,
      });
      this.names.replaceNamesForPerson(person.id, person.names);
      const incoming = new Map(person.facts.map((fact) => [fact.id, fact]));
      for (const fact of person.facts) {
        if (oldFacts.some((entry) => entry.id === fact.id)) {
          this.facts.updateFact(fact, reservedDates);
        } else {
          this.facts.insertFact(fact, reservedDates);
        }
      }
      for (const old of oldFacts) {
        if (!incoming.has(old.id)) {
          this.deleteAttachmentsFor('fact', old.id);
          this.facts.deleteFact(old.id);
        }
      }
    });
  }

  getPerson(id: string): PersonRecord | undefined {
    const base = this.persons.getPerson(id);
    if (!base) {
      return undefined;
    }
    return {
      ...base,
      names: this.names.listNamesForPerson(id),
      facts: this.facts.listFactsForPerson(id),
    };
  }

  /**
   * Deletes the person together with their name rows, facts (and
   * their dates), family links and every attachment. The op that deletes a
   * person captures the attachments first and restores them on undo.
   */
  deletePerson(id: string): boolean {
    return this.transactions.run(() => {
      for (const fact of this.facts.listFactsForPerson(id)) {
        this.deleteAttachmentsFor('fact', fact.id);
      }
      this.deleteAttachmentsFor('person', id);
      this.names.deleteNamesForPerson(id);
      this.facts.deleteFactsForPerson(id);
      for (const family of this.families.listFamiliesForPerson(id)) {
        this.updateFamily({
          ...family,
          partners: family.partners.filter((personId) => personId !== id),
          children: family.children.filter((childId) => childId !== id),
          partnerLinks: family.partnerLinks?.filter((link) => link.personId !== id),
          childLinks: family.childLinks?.filter((link) => link.childId !== id),
        });
      }
      return this.persons.deletePerson(id);
    });
  }

  listPersons(query?: PersonQuery): PersonRecord[] {
    const bases = this.persons.listPersons(query);
    return this.withAggregates(bases);
  }

  listPersonsByIds(ids: readonly string[]): PersonRecord[] {
    return this.withAggregates(this.persons.listByIds(ids));
  }

  filterPersonIds(ids: readonly string[], query?: PersonQuery): string[] {
    return this.persons.filterIds(ids, query);
  }

  listAllPersons(): PersonRecord[] {
    return this.withAggregates(this.persons.listAllPersons());
  }

  /** Attaches each person's names and facts, loaded in batched queries. */
  private withAggregates(bases: PersonRow[]): PersonRecord[] {
    const ids = bases.map((base) => base.id);
    const namesByPerson = this.names.listNamesForMany(ids);
    const factsByPerson = this.facts.listFactsForPersons(ids);
    return bases.map((base) => ({
      ...base,
      names: namesByPerson.get(base.id) ?? [],
      facts: factsByPerson.get(base.id) ?? [],
    }));
  }

  countPersons(): number {
    return this.persons.countPersons();
  }

  countFamilies(): number {
    return this.families.countFamilies();
  }

  setPersonUpdatedAt(personId: string, updatedAt: number): void {
    this.persons.setUpdatedAt(personId, updatedAt);
  }

  insertFamily(family: NewRecord<FamilyRecord>): void {
    this.families.insertFamily(family);
  }

  setFamilyUpdatedAt(familyId: string, updatedAt: number): void {
    this.families.setUpdatedAt(familyId, updatedAt);
  }

  remapChildRelations(
    familyId: string,
    fromPartners: readonly string[],
    toPartners: readonly string[],
    childRelations?: ReadonlyMap<
      string,
      {
        byPerson: ReadonlyMap<string, string | null>;
        edited: readonly [boolean, boolean];
        unassignedEdits: readonly [boolean, boolean];
      }
    >,
  ): void {
    this.families.remapChildRelations(familyId, fromPartners, toPartners, childRelations);
  }

  updateFamily(family: NewRecord<FamilyRecord>): void {
    this.transactions.run(() => {
      const before = this.families.getFamily(family.id);
      this.families.updateFamily(family);
      const after = this.families.getFamily(family.id);
      if (!before || !after) {
        return;
      }
      const afterPartners = new Set((after.partnerLinks ?? []).map((link) => link.id));
      for (const link of before.partnerLinks ?? []) {
        if (!afterPartners.has(link.id)) {
          this.deleteAttachmentsFor('family_partner', link.id);
        }
      }
      const afterChildren = new Set((after.childLinks ?? []).map((link) => link.id));
      for (const link of before.childLinks ?? []) {
        if (!afterChildren.has(link.id)) {
          this.deleteAttachmentsFor('family_child', link.id);
        }
      }
    });
  }

  getFamily(id: string): FamilyRecord | undefined {
    const family = this.families.getFamily(id);
    return family === undefined ? undefined : this.orderFamily(family);
  }

  private orderFamily(family: FamilyRecord): FamilyRecord {
    return sortFamilyLinks(family, this.personIndex(linkedPersonIds(family)));
  }

  private orderFamilies(families: FamilyRecord[]): FamilyRecord[] {
    if (families.length === 0) {
      return families;
    }
    const personById = this.personIndex(families.flatMap(linkedPersonIds));
    const factsByFamily = new Map<string, FactRecord[]>();
    for (const fact of this.facts.listFactsForFamilies(families.map((family) => family.id))) {
      if (fact.familyId === undefined) {
        continue;
      }
      const list = factsByFamily.get(fact.familyId) ?? [];
      list.push(fact);
      factsByFamily.set(fact.familyId, list);
    }
    return families
      .map((family) => sortFamilyLinks(family, personById))
      .sort((left, right) => compareFamilyUnions(left, right, factsByFamily));
  }

  private personIndex(ids: readonly string[]): Map<string, PersonRecord> {
    return new Map(this.withAggregates(this.persons.listByIds(ids)).map((person) => [person.id, person]));
  }

  deleteFamily(id: string): boolean {
    return this.transactions.run(() => {
      const family = this.families.getFamily(id);
      // Link rows cascade with the family; their attachments must go too.
      for (const link of family?.partnerLinks ?? []) {
        this.deleteAttachmentsFor('family_partner', link.id);
      }
      for (const link of family?.childLinks ?? []) {
        this.deleteAttachmentsFor('family_child', link.id);
      }
      for (const fact of this.facts.listFactsForFamily(id)) {
        this.deleteAttachmentsFor('fact', fact.id);
      }
      this.deleteAttachmentsFor('family', id);
      this.facts.deleteFactsForFamily(id);
      // Facts that merely refer to the family survive, but their adoption
      // marker must not outlive the link. The FK is SET NULL as a backstop.
      this.facts.clearFactEventFamily(id);
      return this.families.deleteFamily(id);
    });
  }

  listFamilies(): FamilyRecord[] {
    return this.orderFamilies(this.families.listFamilies());
  }

  listFamiliesForPerson(personId: string): FamilyRecord[] {
    const families = this.orderFamilies(this.families.listFamiliesForPerson(personId));
    const parentFamilies = families.filter(
      (family) => isFamilyChild(family, personId) && !isFamilyPartner(family, personId),
    );
    // `orderFamilies` already broke union-date ties; a stable relation sort
    // keeps that order for equal ranks while putting the birth family first.
    parentFamilies.sort((left, right) => parentFamilyRank(left, personId) - parentFamilyRank(right, personId));
    const partnerFamilies = families.filter((family) => isFamilyPartner(family, personId));
    return [...parentFamilies, ...partnerFamilies];
  }

  listFamiliesForGraph(): FamilyRecord[] {
    return this.families.listFamilies();
  }

  listFamiliesForPersonForGraph(personId: string): FamilyRecord[] {
    return this.families.listFamiliesForPerson(personId);
  }

  insertFact(fact: FactRecord): void {
    this.facts.insertFact(fact);
  }

  updateFact(fact: FactRecord): void {
    this.facts.updateFact(fact);
  }

  getFact(id: string): FactRecord | undefined {
    return this.facts.getFact(id);
  }

  setFactAddressId(factId: string, addressId: string | undefined): void {
    this.facts.setFactAddressId(factId, addressId);
  }

  setFactPlaceId(factId: string, placeId: string | undefined): void {
    this.facts.setFactPlaceId(factId, placeId);
  }

  updateFactPlaceId(factId: string, placeId: string | undefined): void {
    this.facts.updateFactPlaceId(factId, placeId);
  }

  clearFactPlaceId(factId: string, placeId: string): void {
    this.facts.clearFactPlaceId(factId, placeId);
  }

  setFactEventFamily(factId: string, fields: Pick<FactRecord, 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'>): void {
    this.facts.setFactEventFamily(factId, fields);
  }

  clearFactEventFamily(familyId: string): void {
    this.facts.clearFactEventFamily(familyId);
  }

  deleteFact(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('fact', id);
      return this.facts.deleteFact(id);
    });
  }

  listFactsForPerson(personId: string): FactRecord[] {
    return this.facts.listFactsForPerson(personId);
  }

  listFactsForFamily(familyId: string): FactRecord[] {
    return this.facts.listFactsForFamily(familyId);
  }

  listFactsLinkedToFamily(familyId: string): FactRecord[] {
    return this.facts.listFactsLinkedToFamily(familyId);
  }

  listFactIdsForAddress(addressId: string): string[] {
    return this.facts.listFactIdsForAddress(addressId);
  }

  listAllFacts(): FactRecord[] {
    return this.facts.listAllFacts();
  }

  listPersonFactsForSearch(factType?: FactType): FactRecord[] {
    return this.facts.listPersonFactsForSearch(factType);
  }

  listFactsForPlace(placeId: string): FactRecord[] {
    return this.facts.listFactsForPlace(placeId);
  }

  insertPlace(place: NewRecord<PlaceRecord>): void {
    this.places.insertPlace(place);
  }

  updatePlace(place: NewRecord<PlaceRecord>): void {
    this.places.updatePlace(place);
  }

  getPlace(id: string): PlaceRecord | undefined {
    return this.places.getPlace(id);
  }

  deletePlace(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('place', id);
      return this.places.deletePlace(id);
    });
  }

  listPlaces(): PlaceRecord[] {
    return this.places.listPlaces();
  }

  insertSource(source: NewRecord<SourceRecord>): void {
    this.sources.insertSource(source);
  }

  updateSource(source: NewRecord<SourceRecord>): void {
    this.transactions.run(() => {
      this.sources.updateSource(source);
    });
  }

  getSource(id: string): SourceRecord | undefined {
    return this.sources.getSource(id);
  }

  deleteSource(id: string): boolean {
    return this.transactions.run(() => {
      for (const citation of this.sources.listAllCitations().filter((entry) => entry.sourceId === id)) {
        this.deleteAttachmentsFor('citation', citation.id);
      }
      this.deleteAttachmentsFor('source', id);
      return this.sources.deleteSource(id);
    });
  }

  listSources(): SourceRecord[] {
    return this.sources.listSources();
  }

  listSourcesForRepository(repositoryId: string): Array<{ id: string; repositoryId: string }> {
    return this.sources.listSourcesForRepository(repositoryId);
  }

  setSourceRepository(sourceId: string, repositoryId: string | undefined): void {
    this.sources.setSourceRepository(sourceId, repositoryId);
  }

  addSourceCitation(sourceId: string, targetType: string, targetId: string): void {
    this.sources.addSourceCitation(sourceId, targetType, targetId);
  }

  insertCitation(citation: NewRecord<CitationRecord>): void {
    this.sources.insertCitation(citation);
  }

  updateCitation(citation: NewRecord<CitationRecord>): void {
    this.transactions.run(() => {
      this.sources.updateCitation(citation);
    });
  }

  deleteCitation(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('citation', id);
      return this.sources.deleteCitation(id);
    });
  }

  getCitation(id: string): CitationRecord | undefined {
    return this.sources.getCitation(id);
  }

  listCitationsFor(targetType: string, targetId: string): Array<{ id: string; source: SourceRecord }> {
    return this.sources.listCitationsFor(targetType, targetId);
  }

  listCitationRecordsFor(targetType: string, targetId: string): CitationRecord[] {
    return this.sources.listCitations(targetType, targetId);
  }

  listAllCitations(): CitationRecord[] {
    return this.sources.listAllCitations();
  }

  insertNote(note: NewRecord<NoteRecord>): void {
    this.notes.insertNote(note);
  }

  updateNote(note: NewRecord<NoteRecord>): void {
    this.notes.updateNote(note);
  }

  getNote(id: string): NoteRecord | undefined {
    return this.notes.getNote(id);
  }

  deleteNote(id: string): boolean {
    return this.notes.deleteNote(id);
  }

  listNotes(): NoteRecord[] {
    return this.notes.listNotes();
  }

  listNotesFor(targetType: string, targetId: string): NoteRecord[] {
    return this.notes.listNotesFor(targetType, targetId);
  }

  insertMedia(media: NewMediaRecord): void {
    this.media.insertMedia(media);
  }

  updateMedia(media: NewMediaRecord): void {
    this.transactions.run(() => {
      this.media.updateMedia(media);
    });
  }

  getMedia(id: string): MediaRecord | undefined {
    return this.media.getMedia(id);
  }

  deleteMedia(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('media', id);
      return this.media.deleteMedia(id);
    });
  }

  addMediaLink(mediaId: string, link: NewMediaLinkRecord): void {
    this.media.addMediaLink(mediaId, link);
  }

  listMediaLinksFor(targetType: string, targetId: string): Array<{ media: MediaRecord; link: MediaLinkRecord }> {
    return this.media.listLinksFor(targetType, targetId);
  }

  updateMediaLink(link: NewRecord<MediaLinkRecord>): void {
    this.media.updateMediaLink(link);
  }

  updateMediaLinkRow(link: NewRecord<MediaLinkRecord>): void {
    this.media.updateMediaLinkRow(link);
  }

  normalizePrimaryLink(targetType: string, targetId: string): void {
    this.media.normalizePrimaryLink(targetType, targetId);
  }

  removeMediaLink(id: string): boolean {
    return this.media.removeMediaLink(id);
  }

  listMediaFor(targetType: string, targetId: string): MediaRecord[] {
    return this.media.listMediaFor(targetType, targetId);
  }

  listAllMedia(): MediaRecord[] {
    return this.media.listAllMedia();
  }

  insertRepository(repository: NewRecord<RepositoryRecord>): void {
    this.repositories.insertRepository(repository);
  }

  updateRepository(repository: NewRecord<RepositoryRecord>): void {
    this.repositories.updateRepository(repository);
  }

  setRepositoryAddressId(repositoryId: string, addressId: string | undefined): void {
    this.repositories.setAddressId(repositoryId, addressId);
  }

  getRepository(id: string): RepositoryRecord | undefined {
    return this.repositories.getRepository(id);
  }

  deleteRepository(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('repository', id);
      return this.repositories.deleteRepository(id);
    });
  }

  listRepositories(): RepositoryRecord[] {
    return this.repositories.listRepositories();
  }

  insertAddress(address: NewRecord<AddressRecord>): void {
    this.addresses.insertAddress(address);
  }

  updateAddress(address: NewRecord<AddressRecord>): void {
    this.addresses.updateAddress(address);
  }

  getAddress(id: string): AddressRecord | undefined {
    return this.addresses.getAddress(id);
  }

  listAddresses(): AddressRecord[] {
    return this.addresses.listAddresses();
  }

  deleteAddress(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('address', id);
      return this.addresses.deleteAddress(id);
    });
  }

  insertContact(contact: NewRecord<ContactRecord>): void {
    this.attachments.insertContact(contact);
  }

  deleteContact(id: string): boolean {
    return this.attachments.deleteContact(id);
  }

  updateContact(contact: NewRecord<ContactRecord>): void {
    this.attachments.updateContact(contact);
  }

  listContactsFor(targetType: string, targetId: string): ContactRecord[] {
    return this.attachments.listContactsFor(targetType, targetId);
  }

  listAllContacts(): ContactRecord[] {
    return this.attachments.listAllContacts();
  }

  insertTask(task: NewRecord<TaskRecord>): void {
    this.research.insertTask(task);
  }

  updateTask(task: NewRecord<TaskRecord>): void {
    this.transactions.run(() => {
      this.research.updateTask(task);
    });
  }

  getTask(id: string): TaskRecord | undefined {
    return this.research.getTask(id);
  }

  deleteTask(id: string): boolean {
    return this.transactions.run(() => {
      this.deleteAttachmentsFor('task', id);
      return this.research.deleteTask(id);
    });
  }

  listTasks(): TaskRecord[] {
    return this.research.listTasks();
  }

  listTasksFor(targetType: string, targetId: string): TaskRecord[] {
    return this.research.listTasksFor(targetType, targetId);
  }

  listTaskLinksFor(targetType: string, targetId: string): TaskTargetLink[] {
    return this.research.listTaskLinksFor(targetType, targetId);
  }

  insertTaskLink(link: TaskTargetLink): void {
    this.research.insertTaskLink(link);
  }

  deleteTaskLink(id: string): boolean {
    return this.research.deleteTaskLink(id);
  }

  getTaskLink(id: string): TaskTargetLink | undefined {
    return this.research.getTaskLink(id);
  }

  deleteTaskLinksFor(targetType: string, targetId: string): void {
    this.research.deleteTaskLinksFor(targetType, targetId);
  }

  listAttachmentsFor(targetType: string, targetId: string): AttachmentsSnapshot {
    const snapshot = this.collectAttachments(targetType, targetId, { cache: new Map(), visiting: new Set() });
    this.registerSnapshot(snapshot);
    return snapshot;
  }

  private collectAttachments(
    targetType: string,
    targetId: string,
    state: { cache: Map<string, AttachmentsSnapshot>; visiting: Set<string> },
  ): AttachmentsSnapshot {
    const key = `${targetType}:${targetId}`;
    const cached = state.cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    if (state.visiting.has(key)) {
      return emptyAttachments();
    }
    state.visiting.add(key);
    const mediaLinks = this.media.listLinksFor(targetType, targetId);
    const citations = this.sources.listCitations(targetType, targetId);
    const taskLinks = this.research.listTaskLinksFor(targetType, targetId);
    const linkedMedia = [...new Map(mediaLinks.map((entry) => [entry.media.id, entry.media])).values()];
    const snapshot: AttachmentsSnapshot = {
      notes: this.notes.listNotesFor(targetType, targetId),
      citations,
      citationAttachments: citations.map((citation) => ({
        targetType: 'citation',
        targetId: citation.id,
        attachments: this.collectAttachments('citation', citation.id, state),
      })),
      mediaLinks,
      mediaAttachments: linkedMedia.map((media) => ({
        targetType: 'media',
        targetId: media.id,
        attachments: this.collectAttachments('media', media.id, state),
      })),
      contacts: this.attachments.listContactsFor(targetType, targetId),
      taskLinks,
    };
    state.visiting.delete(key);
    state.cache.set(key, snapshot);
    return snapshot;
  }

  deleteAttachmentsFor(targetType: string, targetId: string): void {
    this.deleteAttachmentsForInternal(targetType, targetId, new Set());
  }

  moveAttachments(
    fromType: string,
    fromId: string,
    toType: string,
    toId: string,
    snapshot: AttachmentsSnapshot,
  ): AttachmentsSnapshot['mediaLinks'] {
    if (fromType === toType && fromId === toId) {
      return [];
    }
    const destinationMediaIds = new Set(this.media.listLinksFor(toType, toId).map((entry) => entry.media.id));
    const skippedMediaLinks = snapshot.mediaLinks.filter((entry) => destinationMediaIds.has(entry.media.id));
    for (const entry of skippedMediaLinks) {
      this.media.removeMediaLink(entry.link.id);
    }
    const movableMediaLinks = snapshot.mediaLinks.filter((entry) => !destinationMediaIds.has(entry.media.id));
    const destinationHasPrimary =
      this.db
        .prepare('SELECT 1 FROM media_link WHERE target_type = ? AND target_id = ? AND primary_flag = 1 LIMIT 1')
        .get(toType, toId) !== undefined;
    const move = (table: string, ids: readonly string[], orIgnore = false): void => {
      if (ids.length === 0) {
        return;
      }
      const placeholders = ids.map(() => '?').join(', ');
      this.db
        .prepare(
          `UPDATE ${orIgnore ? 'OR IGNORE ' : ''}${table}
           SET target_type = ?, target_id = ?
           WHERE target_type = ? AND target_id = ? AND id IN (${placeholders})`,
        )
        .run(toType, toId, fromType, fromId, ...ids);
    };
    move(
      'note',
      snapshot.notes.map((note) => note.id),
    );
    move(
      'citation',
      snapshot.citations.map((citation) => citation.id),
    );
    const mediaLinkIds = movableMediaLinks.map((entry) => entry.link.id);
    if (mediaLinkIds.length > 0) {
      const placeholders = mediaLinkIds.map(() => '?').join(', ');
      // Clear the moved primary flags before changing the target: moving a
      // primary link onto a target that already has one would violate the
      // partial unique index on (target_type, target_id) WHERE primary_flag = 1.
      this.db
        .prepare(
          `UPDATE media_link SET primary_flag = 0
           WHERE target_type = ? AND target_id = ? AND id IN (${placeholders})`,
        )
        .run(fromType, fromId, ...mediaLinkIds);
    }
    move('media_link', mediaLinkIds, true);
    if (mediaLinkIds.length > 0) {
      const movedRows = this.db
        .prepare(
          `SELECT id FROM media_link
           WHERE target_type = ? AND target_id = ? AND id IN (${mediaLinkIds.map(() => '?').join(', ')})`,
        )
        .all(toType, toId, ...mediaLinkIds) as unknown as Array<{ id: string }>;
      const movedIds = new Set(movedRows.map((row) => row.id));
      for (const entry of movableMediaLinks) {
        if (!movedIds.has(entry.link.id)) {
          // A concurrent writer linked the same media to the destination after
          // the snapshot; drop the source duplicate and restore it on undo.
          this.media.removeMediaLink(entry.link.id);
          skippedMediaLinks.push(entry);
        }
      }
      if (!destinationHasPrimary) {
        // Keep the destination's existing primary; the snapshot retains the
        // moved link's original flag for the reverse move.
        const setPrimary = this.db.prepare(
          'UPDATE media_link SET primary_flag = ? WHERE id = ? AND target_type = ? AND target_id = ?',
        );
        for (const entry of movableMediaLinks) {
          if (!movedIds.has(entry.link.id)) {
            continue;
          }
          setPrimary.run(entry.link.primary === true ? 1 : 0, entry.link.id, toType, toId);
        }
      }
      this.normalizePrimaryLink(toType, toId);
      this.normalizePrimaryLink(fromType, fromId);
    }
    move(
      'task_link',
      snapshot.taskLinks.map((link) => link.id),
      true,
    );
    return skippedMediaLinks;
  }

  private deleteAttachmentsForInternal(targetType: string, targetId: string, visited: Set<string>): void {
    const key = `${targetType}:${targetId}`;
    if (visited.has(key)) {
      return;
    }
    visited.add(key);
    this.markRemoved(targetType, targetId);
    this.notes.deleteNotesFor(targetType, targetId);
    for (const citation of this.sources.listCitations(targetType, targetId)) {
      this.deleteAttachmentsForInternal('citation', citation.id, visited);
    }
    this.sources.deleteCitationsFor(targetType, targetId);
    const links = this.media.listLinksFor(targetType, targetId);
    const affectedMedia = new Map(links.map((entry) => [entry.media.id, entry.media]));
    this.media.deleteLinksFor(targetType, targetId);
    for (const media of affectedMedia.values()) {
      if (!this.media.hasMedia(media.id)) {
        this.markRemoved('media', media.id);
        this.deleteAttachmentsForInternal('media', media.id, visited);
      }
    }
    this.attachments.deleteAllFor(targetType, targetId);
    // Tasks are shared: drop only their link to this target and keep the task
    // (and its own attachments) alive as a free-standing record when needed.
    this.research.deleteTaskLinksFor(targetType, targetId);
  }

  restoreAttachments(snapshot: AttachmentsSnapshot): void {
    const scope = this.restoreScopes[this.restoreScopes.length - 1];
    if (scope !== undefined) {
      if (scope.has(snapshot)) {
        return;
      }
      scope.add(snapshot);
      this.restoreAttachmentsInternal(snapshot, scope);
      return;
    }
    this.restoreAttachmentsInternal(snapshot, new Set());
  }

  private restoreAttachmentsInternal(snapshot: AttachmentsSnapshot, visitedFiles: Set<AttachmentsSnapshot>): void {
    const removed = this.removedTargets(snapshot);
    for (const note of snapshot.notes) {
      if (this.notes.getNote(note.id) === undefined) {
        this.notes.insertNote(note);
      }
    }
    const skippedCitations = new Set<string>();
    for (const citation of snapshot.citations) {
      if (this.sources.getSource(citation.sourceId) === undefined) {
        skippedCitations.add(citation.id);
        continue;
      }
      if (this.sources.getCitation(citation.id) === undefined) {
        this.sources.insertCitation(citation);
      }
    }
    for (const nested of snapshot.citationAttachments) {
      if (!skippedCitations.has(nested.targetId)) {
        this.restoreAttachmentsInternal(nested.attachments, visitedFiles);
      }
    }
    const restoredMedia = new Set<string>();
    for (const entry of snapshot.mediaLinks) {
      if (this.media.getMedia(entry.media.id) === undefined) {
        if (removed.size > 0 && !removed.has(`media\u0000${entry.media.id}`)) {
          continue;
        }
        // Reinsert without captured links so only this operation's links return.
        this.media.insertMedia({ ...entry.media, links: [] });
        restoredMedia.add(entry.media.id);
      }
      const identityExists = this.media
        .listLinksFor(entry.link.targetType, entry.link.targetId)
        .some((existing) => existing.media.id === entry.media.id);
      if (!this.media.hasLink(entry.link.id) && !identityExists) {
        this.media.addMediaLink(entry.media.id, entry.link);
      }
    }
    for (const nested of snapshot.mediaAttachments) {
      if (restoredMedia.has(nested.targetId) || this.media.hasMedia(nested.targetId)) {
        this.restoreAttachmentsInternal(nested.attachments, visitedFiles);
      }
    }
    const contactIds = new Set(
      [...new Set(snapshot.contacts.map((entry) => `${entry.targetType}:${entry.targetId}`))].flatMap((key) => {
        const [targetType, targetId] = key.split(':');
        return this.attachments.listContactsFor(targetType as string, targetId as string).map((entry) => entry.id);
      }),
    );
    for (const contact of snapshot.contacts) {
      if (!contactIds.has(contact.id)) {
        this.attachments.insertContact(contact);
        contactIds.add(contact.id);
      }
    }
    for (const link of snapshot.taskLinks) {
      if (
        this.research.getTask(link.taskId) !== undefined &&
        !this.research.listTaskLinksFor(link.targetType, link.targetId).some((existing) => existing.id === link.id)
      ) {
        this.research.insertTaskLink(link);
      }
    }
  }

  toTreeDocument(): TreeDocument {
    return {
      persons: new Map(this.listAllPersons().map((person) => [person.id, person])),
      families: new Map(this.listFamiliesForGraph().map((family) => [family.id, family])),
    };
  }

  transaction<T>(fn: () => T): T {
    const frame = new Set<string>();
    this.transactionFrames.push(frame);
    this.restoreScopes.push(new Set());
    try {
      return this.transactions.run(fn);
    } finally {
      this.restoreScopes.pop();
      this.transactionFrames.pop();
    }
  }

  /** Registers a snapshot tree so this operation's deletes can annotate it. */
  private registerSnapshot(snapshot: AttachmentsSnapshot): void {
    const frame = this.transactionFrames[0];
    if (frame === undefined) {
      return;
    }
    const visited = new WeakSet<object>();
    const visit = (node: AttachmentsSnapshot): void => {
      if (visited.has(node)) {
        return;
      }
      visited.add(node);
      this.snapshotMarkers.set(node, frame);
      for (const nested of [...node.citationAttachments, ...node.mediaAttachments]) {
        visit(nested.attachments);
      }
    };
    visit(snapshot);
  }

  /** Binds an op's snapshots to the current application's removal set. */
  bindSnapshots(snapshot: AttachmentsSnapshot): void {
    this.registerSnapshot(snapshot);
  }

  private markRemoved(targetType: string, targetId: string): void {
    const key = `${targetType}\u0000${targetId}`;
    for (const frame of this.transactionFrames) {
      frame.add(key);
    }
  }

  private removedTargets(snapshot: AttachmentsSnapshot): Set<string> {
    return this.snapshotMarkers.get(snapshot) ?? new Set();
  }
}

function isFamilyPartner(family: FamilyRecord, personId: string): boolean {
  return family.partnerLinks !== undefined
    ? family.partnerLinks.some((link) => link.personId === personId)
    : family.partners.includes(personId);
}

function isFamilyChild(family: FamilyRecord, personId: string): boolean {
  return family.childLinks !== undefined
    ? family.childLinks.some((link) => link.childId === personId)
    : family.children.includes(personId);
}

function linkedPersonIds(family: FamilyRecord): string[] {
  return [
    ...new Set([
      ...family.partners,
      ...family.children,
      ...(family.partnerLinks ?? []).map((link) => link.personId),
      ...(family.childLinks ?? []).map((link) => link.childId),
    ]),
  ];
}

/**
 * All date ids owned by the person's facts before an update. Reserving them
 * for the whole operation keeps a date copied into another slot on a fresh
 * id.
 */
function factDateReservations(facts: FactRecord[]): DateReservations {
  const reserved = new Map<string, string>();
  for (const fact of facts) {
    if (fact.date?.id !== undefined) {
      reserved.set(fact.date.id, dateOwnerKey('fact', fact.id, 'date'));
    }
  }
  return reserved;
}
