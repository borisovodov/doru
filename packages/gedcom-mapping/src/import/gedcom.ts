import { ADOPTION_PHRASE_TAG } from '../gedcomPhraseMarker';
import { NAME_TYPE_PHRASE_TO_TYPE } from '../nameTypes';
import type {
  Calendar,
  DateFields,
  DateValue as GedcomDateValue,
  ExtensionStructure,
  PersonalName,
} from '@doru/gedcom';
import type {
  AddressStructure,
  ChangeDate,
  CreationDate,
  DateExactStructure,
  DatePeriodStructure,
  DateStructure,
  EventDetail,
  FamilyRecord as GedcomFamilyRecord,
  GedcomDataset,
  GedcomRecord,
  IndividualRecord as GedcomIndividualRecord,
  NoteStructure,
  PersonalNamePieces,
  PersonalNameStructure,
  PlaceStructure,
  SourceCitation,
  SourceRecord as GedcomSourceRecord,
  TimeValue as GedcomTimeValue,
  TitleRecord as GedcomTitleRecord,
} from '@doru/gedcom';
import { isFamilyRecord, isIndividualRecord, isPlaceRecord } from '@doru/gedcom';
import { isCalendarExplicit } from '@doru/gedcom';
import type { TodoRecord as GedcomTodoRecord, TodoStructure } from '@doru/gedcom';
import type { GenealogyService, GenealogyImportData } from '@doru/core';
import {
  ADOPTED_BY_VALUES,
  compareFamilyPartners,
  foldCase,
  isEventFactType,
  isExternalMediaPath,
  isFactTypeForOwner,
  isImagePath,
  isProjectMediaPath,
  isRemoteImagePath,
  mediaTitleFromPath,
  mergeDateBounds,
  namePayload,
  normalizeTaskPriority,
  normalizeTaskStatus,
  placeCoordinatesIssue,
  sortFamilyLinks,
  validateDateValue,
} from '@doru/domain';
import type {
  AddressRecord,
  CitationQuality,
  CitationRecord,
  ContactRecord,
  DateComponent,
  DateValue,
  FactRecord,
  FactType,
  FamilyChildLink,
  FamilyPartnerLink,
  FamilyRecord,
  MediaLinkRecord,
  MediaRecord,
  NoteRecord,
  PersonName,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  Sex,
  TaskRecord,
} from '@doru/domain';

/**
 * GEDCOM dataset → tree mapping. The GEDCOM object model is the subject
 * source; the tree model is Dóru's own. This module is the single place
 * where the two meet, so every projection decision (calendars, name pieces,
 * citations, …) lives here and nowhere else.
 *
 * Deliberately not imported:
 * - media bytes are not read here: the host prepares project-relative paths
 *   (GEDZIP bytes, resolvable FILE paths) and passes them as `mediaPaths`;
 *   unresolved local paths are dropped and counted, while external URLs stay
 *   valid external references.
 * - the evidence/research records (`_EVID`, `_RDOC`, `_RACT`), the
 *   MagiKey census record (`_CENR`), the Legacy custom event definitions
 *   (`_EVENT_DEFN`), the organisational tag records (`_TAG`) and the LDS
 *   ordinance structures (BAPL/CONL/ENDL/INIL/SLGC/SLGS): the parser keeps
 *   them, but the tree has no such layers — they are counted as dropped.
 *   Census data from real files arrives as CENS facts on persons.
 * - generic `EVEN`/`FACT` facts, vendor-only facts, `IDNO` and every
 *   free-text `TYPE` subtype: the tree stores only concrete GEDCOM 7
 *   event/attribute tags (see `@doru/domain` `factTypes.ts`).
 * - vendor-only structures (§3.2 of the schema plan): GenoPro entity
 *   records, MyHeritage tree tags, published sites, groups, USM types,
 *   vendor IDs (FamilySearch/MyHeritage/Ancestry), raw extension records,
 *   `_ALIA` duplicate-candidate records (they carry a single person pointer
 *   and have no second-person slot in our model).
 * - the `SDATE`/`_SDATE` sorting hint: the parser keeps it, the tree orders
 *   facts by their display date only.
 * - the 5.5.1-only `RFN`/`AFN` person identifiers, `RIN`, `UID`, `EXID`,
 *   `REFN` and every vendor identifier: the parser keeps them, the tree
 *   stores no GEDCOM identifiers at all.
 * - source citations on notes (`NOTE.SOUR`/`SNOTE.SOUR`): a note is not an
 *   attachment target in the tree.
 * - name translations and phonetic/romanized variants (`TRAN`, `FONE`,
 *   `ROMN`), the vendor name language (`_LANG`) and the Hebrew-script name
 *   (`_HEB`): `@doru/gedcom` parses them, the tree stores no name variants.
 *
 * Record timestamps are the exception to the "wire metadata is dropped" rule:
 * structured `CREA`/`CHAN` and the known vendor `_CREAT`/`_CREA`/`_CRE`/`_UPD`
 * spellings fill the root's `createdAt`/`updatedAt` when they carry a complete
 * exact date. Typed fields win; the same tags left in generic extensions are
 * read as a fallback. The values stay Dóru-local and are never written back.
 * Whole dropped fragments (vendor records, invalid dates, empty required
 * records, broken references, unresolved local media, …) are counted into
 * `droppedStructures`; individual dropped facts are counted into
 * `droppedFacts`. HEAD/SUBN/SUBM, SCHMA and raw extension/unknown structures
 * are wire metadata and are not counted.
 */

export interface GedcomImportResult {
  importedPersons: number;
  importedFamilies: number;
  importedSources: number;
  importedPlaces: number;
  importedMedia: number;
  totalPersons: number;
  /**
   * Whole fragments that were deliberately not imported (vendor records,
   * invalid dates, empty required records, broken references, unresolved
   * local media, …). HEAD/SUBN/SUBM, SCHMA and raw extension/unknown
   * structures are wire metadata and are not counted.
   */
  droppedStructures: number;
  /**
   * Individual facts that were deliberately not imported because their
   * GEDCOM tag is not in the stored fact-type list (generic `EVEN`/`FACT`,
   * vendor-only facts, `IDNO`).
   */
  droppedFacts: number;
}

/**
 * A shared GEDCOM note's text plus the source record's timestamps, copied to
 * every target that references it.
 */
interface ImportedSharedNote {
  text: string;
  createdAt: number;
  updatedAt: number;
}

/** One card split from a GEDCOM multimedia record. */
interface ImportedMediaCard {
  id: string;
  /** True when the file is an image the app can display and crop. */
  image: boolean;
}

/** The FAMC details of a child link, kept until the family xrefs have ids. */
interface ChildLinkDetails {
  pedigree?: string | undefined;
  pedigreePhrase?: string | undefined;
  status?: string | undefined;
  fatherRelation?: string | undefined;
  motherRelation?: string | undefined;
}

interface ImportContext {
  /** The declared GEDCOM version, which selects the name-piece grammar. */
  gedcomVersion: '7.0' | '5.5.1';
  /** One instant shared by every GEDCOM row the import creates. */
  importedAt: number;
  personIds: Map<string, string>;
  familyIds: Map<string, string>;
  sourceIds: Map<string, string>;
  /** True once every SOUR xref has been registered. */
  sourceIdsReady: boolean;
  /** Every citation imported before the SOUR pass, with its target. */
  pendingCitations: Array<{ citation: SourceCitation; targetType: string; targetId: string }>;
  repositoryIds: Map<string, string>;
  /** Vendor Ancestris/TMG TITL records, keyed by xref; flattened into sources. */
  vendorTitles: Map<string, GedcomTitleRecord>;
  /** Individual xref → display name, for TITL.AUTH pointer authors. */
  individualNames: Map<string, string>;
  noteTexts: Map<string, ImportedSharedNote>;
  /** Dedupe of places by their joined name within this import. */
  placeIds: Map<string, string>;
  /** Per-place keys of the citations already imported onto that place. */
  placeCitationKeys: Map<string, Set<string>>;
  /** Per-place note texts already imported, for dedupe without re-reading the DB. */
  placeNoteTexts: Map<string, Set<string>>;
  /** Place rows actually inserted (not spelling aliases). */
  placesCreated: number;
  /** Place-card xref → place id. */
  placeCardIds: Map<string, string>;
  /** Media record xref → the one or more cards split from that record. */
  mediaIds: Map<string, ImportedMediaCard[]>;
  /** Number of media cards created (after multi-FILE splitting). */
  mediaCreated: number;
  /** Original GEDCOM FILE path → project-relative path prepared by the host. */
  mediaPaths: ReadonlyMap<string, string>;
  /** Skip media cards whose FILE payload the host did not prepare. */
  requirePreparedMedia: boolean;
  /** Family id → the person ids originally written in the HUSB/WIFE slots. */
  familyPartnerRoles: Map<string, { husband?: string | undefined; wife?: string | undefined }>;
  /** Event-family links held until the family xrefs have ids. */
  pendingFactFamilies: Array<{
    factId: string;
    familyXref: string;
    adoptedBy?: 'HUSB' | 'WIFE' | 'BOTH' | undefined;
    phrase?: string | undefined;
  }>;
  /** Families imported with only a WIFE slot (the exporter moves them to HUSB). */
  singleWifeFamilies: Set<string>;
  /** `personXref\0familyXref` pairs already linked through a CHIL row. */
  linkedChildPairs: Set<string>;
  /** Person xref → family xref → the FAMC link details (pedigree, status, relations). */
  childLinkDetails: Map<string, Map<string, ChildLinkDetails>>;
  dropped: number;
  /** Facts skipped because their type is not stored (generic/vendor/IDNO). */
  droppedFacts: number;

  // Collected model records, written through the facade in one bulk command.
  addresses: AddressRecord[];
  repositories: RepositoryRecord[];
  places: PlaceRecord[];
  sources: SourceRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  familyFacts: FactRecord[];
  media: MediaRecord[];
  citations: CitationRecord[];
  notes: NoteRecord[];
  contacts: ContactRecord[];
  tasks: TaskRecord[];
  personById: Map<string, PersonRecord>;
  familyById: Map<string, FamilyRecord>;
  placeById: Map<string, PlaceRecord>;
  mediaById: Map<string, MediaRecord>;
  factById: Map<string, FactRecord>;
  /** Accumulated per-place coordinates (emitted only as a complete valid pair). */
  placeCoordinates: Map<string, { latitude?: number | undefined; longitude?: number | undefined }>;
  /** Places where an invalid coordinate fragment was seen (counted as dropped). */
  invalidPlaceCoordinates: Set<string>;
  /** targetType\0targetId → media ids already linked to that target. */
  mediaLinkTargets: Map<string, Set<string>>;
}

/**
 * Writes the dataset through the GenealogyService bulk import command in one
 * transaction. Record ids are fresh UUIDs; GEDCOM cross-references are
 * transient import keys used only to resolve pointers.
 */
export interface GedcomImportOptions {
  /**
   * Create media cards only for FILE payloads the host prepared in
   * `mediaPaths`; unresolved and unsupported files are skipped.
   */
  requirePreparedMedia?: boolean | undefined;
}

export function importGedcomDataset(
  dataset: GedcomDataset,
  service: GenealogyService,
  mediaPaths: ReadonlyMap<string, string> = new Map(),
  options: GedcomImportOptions = {},
): GedcomImportResult {
  const ctx: ImportContext = {
    gedcomVersion: dataset.header.gedcom.version.startsWith('7.') ? '7.0' : '5.5.1',
    importedAt: Date.now(),
    personIds: new Map(),
    familyIds: new Map(),
    sourceIds: new Map(),
    sourceIdsReady: false,
    pendingCitations: [],
    repositoryIds: new Map(),
    vendorTitles: new Map(),
    individualNames: new Map(),
    noteTexts: new Map(),
    placeIds: new Map(),
    placeCitationKeys: new Map(),
    placeNoteTexts: new Map(),
    placesCreated: 0,
    placeCardIds: new Map(),
    mediaIds: new Map(),
    mediaCreated: 0,
    mediaPaths,
    requirePreparedMedia: options.requirePreparedMedia === true,
    familyPartnerRoles: new Map(),
    pendingFactFamilies: [],
    singleWifeFamilies: new Set(),
    linkedChildPairs: new Set(),
    childLinkDetails: new Map(),
    dropped: 0,
    droppedFacts: 0,
    addresses: [],
    repositories: [],
    places: [],
    sources: [],
    persons: [],
    families: [],
    familyFacts: [],
    media: [],
    citations: [],
    notes: [],
    contacts: [],
    tasks: [],
    personById: new Map(),
    familyById: new Map(),
    placeById: new Map(),
    mediaById: new Map(),
    factById: new Map(),
    placeCoordinates: new Map(),
    invalidPlaceCoordinates: new Set(),
    mediaLinkTargets: new Map(),
  };

  let importedPersons = 0;
  let importedFamilies = 0;
  let importedSources = 0;
  importSharedNotes(dataset.records, ctx);
  collectIndividualNames(dataset.records, ctx);
  collectVendorTitles(dataset.records, ctx);
  importRepositories(dataset.records, ctx);
  importMediaRecords(dataset.records, ctx);
  importPlaceRecords(dataset.records, ctx);
  importedSources = importSources(dataset.records, ctx);
  ctx.sourceIdsReady = true;
  flushPendingCitations(ctx);
  for (const record of dataset.records) {
    if (isIndividualRecord(record)) {
      importPerson(record, ctx);
      importedPersons += 1;
    }
  }
  for (const record of dataset.records) {
    if (isFamilyRecord(record)) {
      importFamily(record, ctx);
      importedFamilies += 1;
    }
  }
  linkFactFamilies(ctx);
  importPersonRelations(dataset.records, ctx);
  importResearchRecords(dataset.records, ctx);
  finalizePlaceCoordinates(ctx);
  const data: GenealogyImportData = {
    addresses: ctx.addresses,
    repositories: ctx.repositories,
    places: ctx.places,
    sources: ctx.sources,
    persons: ctx.persons,
    families: ctx.families,
    familyFacts: ctx.familyFacts,
    media: ctx.media,
    citations: ctx.citations,
    notes: ctx.notes,
    contacts: ctx.contacts,
    tasks: ctx.tasks,
  };
  service.importTree(data);
  return {
    importedPersons,
    importedFamilies,
    importedSources,
    importedPlaces: ctx.placesCreated,
    importedMedia: ctx.mediaCreated,
    totalPersons: service.stats().persons,
    droppedStructures: ctx.dropped,
    droppedFacts: ctx.droppedFacts,
  };
}

// ---------------------------------------------------------------------------
// Registries
// ---------------------------------------------------------------------------

// The GEDCOM header/submission metadata is not stored: the schema has no
// header table, and the exporter synthesizes a fresh header on export.

function importRepositories(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (record.tag !== 'REPO') {
      continue;
    }
    const repository = record as unknown as {
      xref?: string;
      name: string;
      address?: AddressStructure;
      notes?: NoteStructure[];
      phone?: string[];
      email?: string[];
      fax?: string[];
      www?: string[];
      creationDate?: CreationDate;
      changeDate?: ChangeDate;
      extensions?: ExtensionStructure[];
    };
    const name = repository.name.trim();
    if (name === '') {
      // A repository without a name is not representable in the model.
      ctx.dropped += 1;
      continue;
    }
    const id = crypto.randomUUID();
    if (repository.xref !== undefined) {
      ctx.repositoryIds.set(repository.xref, id);
    }
    let addressId: string | undefined;
    if (repository.address) {
      addressId = importAddress(repository.address, ctx, { targetType: 'repository', targetId: id });
    }
    ctx.repositories.push({
      id,
      name,
      ...(addressId !== undefined ? { addressId } : {}),
      ...importedRecordTimes(repository, ctx),
    });
    importNotes(repository.notes, 'repository', id, ctx);
    importContacts(
      'repository',
      id,
      [
        ...(repository.email ?? []).map((value) => ({ kind: 'email', value })),
        ...(repository.phone ?? []).map((value) => ({ kind: 'phone', value })),
        ...(repository.fax ?? []).map((value) => ({ kind: 'fax', value })),
        ...(repository.www ?? []).map((value) => ({ kind: 'www', value })),
        ...addressContacts(repository.address),
      ],
      ctx,
    );
  }
}

function collectVendorTitles(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (record.tag !== 'TITL') {
      continue;
    }
    const title = record;
    if (title.xref !== undefined) {
      ctx.vendorTitles.set(title.xref, title);
    }
  }
}

/**
 * TITL.AUTH may point at the author's INDI record (Ancestris). The source
 * model has one free-text author, so resolve the pointer to the person's
 * display name; a missing person leaves the source author empty.
 */
function collectIndividualNames(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (!isIndividualRecord(record) || record.xref === undefined) {
      continue;
    }
    const name = record.names?.[0];
    if (name !== undefined) {
      const fields = nameFields(name.payload, name.pieces, name);
      const display = namePayload({
        ...fields,
        ...(name.patronymic !== undefined ? { patronymic: name.patronymic } : {}),
      });
      if (display !== '') {
        ctx.individualNames.set(record.xref, display);
      }
    }
  }
}

/**
 * True when importedRecordTimes has any source-supplied timestamp to work
 * with. The import instant alone is not timestamp metadata: if the source
 * carries only that, a vendor TITL CHAN is a better fallback.
 */
function hasTimestampMetadata(sources: RecordTimestampSources): boolean {
  return (
    sources.creationDate !== undefined ||
    sources.createdAt !== undefined ||
    sources.changeDate !== undefined ||
    sources.updatedAt !== undefined ||
    extensionTimestamps(sources.extensions, CREATION_TIMESTAMP_TAGS).length > 0 ||
    extensionTimestamps(sources.extensions, CHANGE_TIMESTAMP_TAGS).length > 0
  );
}

function firstText(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => value !== undefined && value !== '');
}

/**
 * Dóru stores one repository per source. Take the first source-owned
 * SOUR.REPO that resolves to a REPO record, then fall back to the vendor
 * TITL.REPO. Extra SOURCE_REPOSITORY_CITATIONs and their CALN/MEDI/NOTE
 * children are deliberately dropped.
 */
function firstRepositoryId(
  citations: GedcomSourceRecord['repositoryCitations'] | undefined,
  vendor: GedcomTitleRecord | undefined,
  ctx: ImportContext,
): string | undefined {
  for (const citation of citations ?? []) {
    const repositoryId = ctx.repositoryIds.get(citation.repository);
    if (repositoryId !== undefined) {
      return repositoryId;
    }
  }
  return vendor?.repository !== undefined ? ctx.repositoryIds.get(vendor.repository) : undefined;
}

function vendorTitleAuthor(title: GedcomTitleRecord, ctx: ImportContext): string | undefined {
  const author = firstText(title.author);
  if (author === undefined) {
    return undefined;
  }
  if (author.startsWith('@') && author.endsWith('@')) {
    return ctx.individualNames.get(author);
  }
  return author;
}

/** True when an ADDR block carries representable address text or fields. */
function addressHasFields(address: AddressStructure): boolean {
  return [
    address.payload,
    address.line1,
    address.line2,
    address.line3,
    address.city,
    address.state,
    address.postalCode,
    address.country,
  ].some((value) => value !== undefined && value.trim() !== '');
}

/**
 * GEDCOM 7 keeps the full address in the ADDR payload; the ADR1-3 copies are
 * deprecated. Store the payload as the address and never keep the line copies
 * beside it: when the payload exists it wins, and a structured-only address
 * (ADR lines without a payload) is folded into the text.
 */
function importAddress(
  address: AddressStructure,
  ctx: ImportContext,
  noteTarget: { targetType: string; targetId: string },
): string | undefined {
  if (!addressHasFields(address)) {
    // An ADDR with no textual fields (boilerplate empty exports) has no
    // representable address row; contacts beside it are hoisted separately,
    // and notes still go to the owning record.
    ctx.dropped += 1;
    importNotes(address.notes, noteTarget.targetType, noteTarget.targetId, ctx);
    return undefined;
  }
  const payload = address.payload?.trim() === '' ? undefined : address.payload;
  const structuredLines = [address.line1, address.line2, address.line3].filter(
    (line): line is string => line !== undefined && line.trim() !== '',
  );
  const text = (payload ?? structuredLines.join('\n')).replace(/\r\n?/g, '\n').trim();
  const city = address.city?.trim();
  const state = address.state?.trim();
  const postalCode = address.postalCode?.trim();
  const country = address.country?.trim();
  // An address is a private field of its owner and not an attachment target;
  // GEDCOM ADDR notes are hoisted onto the owning record like address contacts.
  importNotes(address.notes, noteTarget.targetType, noteTarget.targetId, ctx);
  const id = crypto.randomUUID();
  ctx.addresses.push({
    id,
    ...(text !== '' ? { address: text } : {}),
    ...(city !== undefined && city !== '' ? { city } : {}),
    ...(state !== undefined && state !== '' ? { state } : {}),
    ...(postalCode !== undefined && postalCode !== '' ? { postalCode } : {}),
    ...(country !== undefined && country !== '' ? { country } : {}),
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  });
  return id;
}

// ---------------------------------------------------------------------------
// Shared notes
// ---------------------------------------------------------------------------

/**
 * GEDCOM NOTE/SNOTE records are shared by references. Dóru has no shared
 * notes: remember the text by xref and copy it into a fresh note for every
 * target that references it. Unreferenced records are dropped.
 */
function importSharedNotes(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (record.tag !== 'NOTE' && record.tag !== 'SNOTE') {
      continue;
    }
    const note = record as unknown as {
      xref?: string;
      payload: string;
      creationDate?: CreationDate;
      changeDate?: ChangeDate;
      extensions?: ExtensionStructure[];
    };
    if (note.xref === undefined) {
      continue;
    }
    ctx.noteTexts.set(note.xref, { text: note.payload, ...importedRecordTimes(note, ctx) });
  }
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

function importSources(records: GedcomRecord[], ctx: ImportContext): number {
  let imported = 0;
  for (const record of records) {
    if (record.tag !== 'SOUR') {
      continue;
    }
    const source = record;
    const id = crypto.randomUUID();
    if (source.xref !== undefined) {
      ctx.sourceIds.set(source.xref, id);
    }
    const vendor = source.titlRef !== undefined ? ctx.vendorTitles.get(source.titlRef) : undefined;
    const vendorAuthor = vendor !== undefined ? vendorTitleAuthor(vendor, ctx) : undefined;
    const repositoryId = firstRepositoryId(source.repositoryCitations, vendor, ctx);
    const times = importedRecordTimes(source, ctx);
    if (vendor !== undefined && !hasTimestampMetadata(source)) {
      const titleTimes = importedRecordTimes(vendor, ctx);
      times.createdAt = titleTimes.createdAt;
      times.updatedAt = titleTimes.updatedAt;
    }
    const text = (source.texts ?? []).find((entry) => entry.payload !== '')?.payload;
    const title = firstText(source.title, vendor?.payload);
    const abbreviation = firstText(source.abbreviation, vendor?.abbreviation);
    const author = firstText(source.author, vendorAuthor);
    const publication = firstText(source.publication, vendor?.publisher);
    const publicationDate = source.publicationDetails?.date ? mapDate(source.publicationDetails.date, ctx) : undefined;
    const publicationPlace = source.publicationDetails?.place;
    const agency = source.data?.agency;
    ctx.sources.push({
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
      ...times,
    });
    // SOUR.DATA.NOTE annotates the source content; Dóru keeps it as an ordinary
    // source note, together with the record-level SOUR.NOTE structures.
    importNotes([...(source.data?.notes ?? []), ...(source.notes ?? [])], 'source', id, ctx);
    importMediaLinks(source.media, 'source', id, ctx);
    imported += 1;
  }
  return imported;
}

// ---------------------------------------------------------------------------
// Persons
// ---------------------------------------------------------------------------

function isPositiveDeathFact(fact: FactRecord): boolean {
  return fact.type === 'DEAT' && fact.negation !== true;
}

function isDateLessNegatedDeathFact(fact: FactRecord): boolean {
  return fact.type === 'DEAT' && fact.negation === true && fact.date === undefined;
}

/**
 * The TNG `_LIVING` marker after `@doru/gedcom` has normalized it to the
 * generic FACT + TYPE "Living" attribute. A bare tag, `Y` and `YES` (any
 * case) declare the person living; `N` and descriptive values are ordinary
 * facts. Details and dates on the marker are intentionally dropped by the
 * normalization.
 */
function isLivingMarker(structure: {
  tag: string;
  type?: string | undefined;
  payload?: string | number | boolean | undefined;
}): boolean {
  if (structure.tag !== 'FACT' || structure.type !== 'Living') {
    return false;
  }
  const payload =
    structure.payload === true
      ? 'Y'
      : typeof structure.payload === 'string'
        ? structure.payload.trim().toUpperCase()
        : '';
  return payload === '' || payload === 'Y' || payload === 'YES';
}

function importPerson(record: GedcomIndividualRecord, ctx: ImportContext): void {
  const id = crypto.randomUUID();
  if (record.xref !== undefined) {
    ctx.personIds.set(record.xref, id);
  }
  const famcDetails = new Map<string, ChildLinkDetails>();
  for (const link of record.childFamilies ?? []) {
    const previous = famcDetails.get(link.family);
    const pedigree = link.pedigree?.payload.toLowerCase();
    const status = link.status?.payload.toLowerCase();
    famcDetails.set(link.family, {
      pedigree: pedigree ?? previous?.pedigree,
      pedigreePhrase: pedigree !== undefined ? link.pedigree?.phrase : previous?.pedigreePhrase,
      status: status ?? previous?.status,
      fatherRelation: link.fatherRelation ?? previous?.fatherRelation,
      motherRelation: link.motherRelation ?? previous?.motherRelation,
    });
  }
  if (record.xref !== undefined) {
    ctx.childLinkDetails.set(record.xref, famcDetails);
  }

  const structures = (record.names ?? []).map((structure) => ({ structure, name: mapName(structure) }));
  const names = [
    ...structures.map((entry) => entry.name),
    ...structures.flatMap((entry) => mapAlternativeNames(entry.structure)),
  ];
  const allFactStructures = [...(record.events ?? []), ...(record.attributes ?? [])];
  // _LIVING is parsed as the generic FACT + TYPE "Living" attribute. Its
  // bare/Y/YES form is a living assertion, not a fact to store: it becomes a
  // negated DEAT below. `_LIVING N` and descriptive values stay generic facts.
  const livingMarkerDeclared = allFactStructures.some(isLivingMarker);
  const factStructures = allFactStructures.filter((structure) => {
    if (isLivingMarker(structure)) {
      return false;
    }
    // Generic EVEN/FACT facts, vendor-only facts and IDNO are not stored.
    if (!isFactTypeForOwner(structure.tag, 'person')) {
      ctx.droppedFacts += 1;
      return false;
    }
    return true;
  });
  const facts = factStructures.map((structure) =>
    mapFact(
      {
        id: crypto.randomUUID(),
        personId: id,
        type: structure.tag as FactType,
        payload: structure.payload,
      },
      structure.detail,
      ctx,
      structure as EventFamilyRef,
    ),
  );
  const keptNonEvents: typeof record.nonEvents = [];
  for (const nonEvent of record.nonEvents ?? []) {
    if (!isEventFactType(nonEvent.payload)) {
      ctx.droppedFacts += 1;
      continue;
    }
    keptNonEvents.push(nonEvent);
    facts.push({
      id: crypto.randomUUID(),
      personId: id,
      type: nonEvent.payload,
      negation: true,
      date: mapDatePeriod(nonEvent.date, ctx),
    });
  }
  // ISDEAD and _LIVING are person-level vital flags on the wire; Dóru stores
  // death as DEAT facts. Add the matching claim when it is missing, without
  // removing anything: a contradiction stays as coexisting evidence. For a
  // negative flag only a date-less claim supersedes it — a dated `NO DEAT`
  // is a scoped period claim, so the date-less flag still adds its own fact.
  if (record.deceased === true && !facts.some(isPositiveDeathFact)) {
    facts.push({ id: crypto.randomUUID(), personId: id, type: 'DEAT' });
  }
  if (record.deceased === false && !facts.some(isDateLessNegatedDeathFact)) {
    facts.push({ id: crypto.randomUUID(), personId: id, type: 'DEAT', negation: true });
  }
  if (livingMarkerDeclared && !facts.some(isDateLessNegatedDeathFact)) {
    facts.push({ id: crypto.randomUUID(), personId: id, type: 'DEAT', negation: true });
  }
  // PAF and similar exporters put the person's postal address directly under
  // INDI. GEDCOM 7 has no such slot: the standard carrier is a RESI attribute
  // with ADDR. Preserve the vendor data as a synthetic residence fact.
  if (record.address !== undefined) {
    const factId = crypto.randomUUID();
    // Without address fields no synthetic residence fact exists, so its
    // address notes are hoisted onto the person instead of a missing fact.
    const noteTarget = addressHasFields(record.address)
      ? { targetType: 'fact', targetId: factId }
      : { targetType: 'person', targetId: id };
    const addressId = importAddress(record.address, ctx, noteTarget);
    if (addressId !== undefined) {
      facts.push({
        id: factId,
        personId: id,
        type: 'RESI',
        addressId,
      });
    }
  }
  const factChanges = factStructures.map((structure) => exactDateToTimestamp(structure.detail?.changeDate));
  const person: PersonRecord = {
    id,
    sex: mapSex(record.sex),
    ...importedRecordTimes(record, ctx, factChanges),
    names,
    facts,
  };
  ctx.persons.push(person);
  ctx.personById.set(id, person);
  for (const fact of facts) {
    ctx.factById.set(fact.id, fact);
  }

  factStructures.forEach((structure, index) => {
    const fact = facts[index];
    if (fact === undefined) {
      return;
    }
    importCitations(structure.detail?.citations, 'fact', fact.id, ctx);
    importNotes(structure.detail?.notes, 'fact', fact.id, ctx);
    if (structure.tag === 'WILL') {
      // WILL.TEXT is normalized into ordinary notes on the fact; export
      // writes them back as NOTE (see docs/decisions.md).
      importNotes(
        (structure.texts ?? []).map((text) => ({ tag: 'NOTE' as const, payload: text })),
        'fact',
        fact.id,
        ctx,
      );
    }
  });
  keptNonEvents.forEach((nonEvent, index) => {
    const fact = facts[factStructures.length + index];
    if (fact !== undefined) {
      importCitations(nonEvent.citations, 'fact', fact.id, ctx);
      importNotes(nonEvent.notes, 'fact', fact.id, ctx);
    }
  });
  importCitations(record.citations, 'person', id, ctx);
  importCitations(record.sexCitations, 'person', id, ctx);
  importNotes(record.notes, 'person', id, ctx);
  importMediaLinks(record.media, 'person', id, ctx);
  importContacts(
    'person',
    id,
    [
      ...(record.email ?? []).map((value) => ({ kind: 'email', value })),
      ...(record.phone ?? []).map((value) => ({ kind: 'phone', value })),
      ...(record.fax ?? []).map((value) => ({ kind: 'fax', value })),
      ...(record.url ? [{ kind: 'www', value: record.url }] : []),
      ...(record.www ?? []).map((value) => ({ kind: 'www', value })),
      ...addressContacts(record.address),
    ],
    ctx,
  );
  for (const structure of record.todos ?? []) {
    importGedcomTodoStructure(structure, 'person', id, ctx);
  }
}

interface EventFamilyRef {
  tag?: string | undefined;
  adoptionFamily?:
    | {
        family: string;
        adoption?: { payload: string; phrase?: string | undefined } | undefined;
      }
    | undefined;
  familyChild?: string | undefined;
  extensions?: ExtensionStructure[] | undefined;
}

function canonicalAdoptedBy(value: string | undefined, ctx: ImportContext): 'HUSB' | 'WIFE' | 'BOTH' | undefined {
  const text = value?.trim();
  if (text === undefined || text === '') {
    return undefined;
  }
  if ((ADOPTED_BY_VALUES as readonly string[]).includes(text)) {
    return text as 'HUSB' | 'WIFE' | 'BOTH';
  }
  ctx.dropped += 1;
  return undefined;
}

function queueFactFamily(
  structure: EventFamilyRef | undefined,
  factId: string,
  ctx: ImportContext,
  detail?: EventDetail,
): void {
  if (structure?.adoptionFamily !== undefined) {
    const marker =
      structure.extensions?.find((entry) => entry.tag === ADOPTION_PHRASE_TAG) ??
      detail?.extensions?.find((entry) => entry.tag === ADOPTION_PHRASE_TAG);
    ctx.pendingFactFamilies.push({
      factId,
      familyXref: structure.adoptionFamily.family,
      adoptedBy: canonicalAdoptedBy(structure.adoptionFamily.adoption?.payload, ctx),
      phrase: structure.adoptionFamily.adoption?.phrase ?? marker?.payload,
    });
    return;
  }
  if ((structure?.tag === 'BIRT' || structure?.tag === 'CHR') && structure.familyChild !== undefined) {
    ctx.pendingFactFamilies.push({ factId, familyXref: structure.familyChild });
  }
}

function linkFactFamilies(ctx: ImportContext): void {
  for (const pending of ctx.pendingFactFamilies) {
    const familyId = ctx.familyIds.get(pending.familyXref);
    if (familyId === undefined) {
      ctx.dropped += 1;
      continue;
    }
    // Partner order is derived, so resolve an ADOP marker back to the person
    // named in the file and then to that person's canonical slot.
    let adoptedBy = pending.adoptedBy;
    if (adoptedBy === 'HUSB' || adoptedBy === 'WIFE') {
      const roles = ctx.familyPartnerRoles.get(familyId);
      const personId = adoptedBy === 'HUSB' ? roles?.husband : roles?.wife;
      const canonical = ctx.familyById.get(familyId)?.partnerLinks?.findIndex((link) => link.personId === personId);
      if (canonical === 0) {
        adoptedBy = 'HUSB';
      } else if (canonical === 1) {
        adoptedBy = 'WIFE';
      }
    }
    const movedToHusband =
      ctx.singleWifeFamilies.has(pending.familyXref) && (adoptedBy === 'WIFE' || adoptedBy === 'BOTH');
    const fact = ctx.factById.get(pending.factId);
    if (fact === undefined) {
      continue;
    }
    fact.eventFamilyId = familyId;
    if (movedToHusband ? 'HUSB' : adoptedBy) {
      fact.adoptedBy = movedToHusband ? 'HUSB' : adoptedBy;
    }
    if (pending.phrase !== undefined) {
      fact.adoptionPhrase = pending.phrase;
    }
  }
}

function mapFact(
  base: {
    id: string;
    personId?: string | undefined;
    familyId?: string | undefined;
    type: FactType;
    payload?: string | number | boolean | undefined;
  },
  detail: EventDetail | undefined,
  ctx: ImportContext,
  structure?: EventFamilyRef,
): FactRecord {
  queueFactFamily(structure, base.id, ctx, detail);
  importMediaLinks(detail?.media, 'fact', base.id, ctx);
  importContacts(
    'fact',
    base.id,
    [
      ...(detail?.email ?? []).map((value) => ({ kind: 'email', value })),
      ...(detail?.phone ?? []).map((value) => ({ kind: 'phone', value })),
      ...(detail?.fax ?? []).map((value) => ({ kind: 'fax', value })),
      ...(detail?.www ?? []).map((value) => ({ kind: 'www', value })),
      ...addressContacts(detail?.address),
    ],
    ctx,
  );
  const factDateHasEpoch = dateStructureHasEpoch(detail?.date) || dateStructureHasEpoch(detail?.endDate);
  if (factDateHasEpoch) {
    ctx.dropped += 1;
  }
  if (dateStructureUnparsed(detail?.date)) {
    ctx.dropped += 1;
  }
  if (dateStructureUnparsed(detail?.endDate)) {
    ctx.dropped += 1;
  }
  const factDate = factDateHasEpoch
    ? undefined
    : checkedDate(
        mergeDateBounds(
          mapDateUnchecked(detail?.date),
          mapDateUnchecked(detail?.endDate),
          'range',
          calendarHintOfStructures(detail?.date, detail?.endDate),
        ),
        ctx,
      );
  const mapped: FactRecord = {
    id: base.id,
    ...(base.personId !== undefined ? { personId: base.personId } : {}),
    ...(base.familyId !== undefined ? { familyId: base.familyId } : {}),
    type: base.type,
    ...(base.payload === undefined || base.payload === true || base.payload === 'Y'
      ? {}
      : { value: String(base.payload) }),
    ...(factDate !== undefined ? { date: factDate } : {}),
    ...(detail?.place ? { placeId: importPlace(detail.place, ctx) } : {}),
    ...(detail?.address
      ? { addressId: importAddress(detail.address, ctx, { targetType: 'fact', targetId: base.id }) }
      : {}),
    ...(detail?.agency !== undefined ? { agency: detail.agency } : {}),
    ...(detail?.religiousAffiliation !== undefined ? { religiousAffiliation: detail.religiousAffiliation } : {}),
    ...(detail?.cause !== undefined ? { cause: detail.cause } : {}),
  };
  if (mapped.date === undefined) {
    delete mapped.date;
  }
  if (mapped.placeId === undefined) {
    delete mapped.placeId;
  }
  if (mapped.addressId === undefined) {
    delete mapped.addressId;
  }
  ctx.factById.set(mapped.id, mapped);
  return mapped;
}

function mapName(structure: PersonalNameStructure): PersonName {
  const mappedType = mapNameType(structure);
  const name: PersonName = {
    id: crypto.randomUUID(),
    ...(mappedType.type !== undefined ? { type: mappedType.type } : {}),
    ...nameFields(structure.payload, structure.pieces, structure),
    ...(structure.patronymic !== undefined ? { patronymic: structure.patronymic } : {}),
  };
  // GEDCOM has no standard OBJE slot under NAME; vendor name media is dropped.
  return name;
}

function mapNameType(structure: PersonalNameStructure): { type?: string | undefined } {
  const raw = structure.type;
  if (raw === undefined) {
    return {};
  }
  const value = raw.payload.trim();
  const lower = value.toLowerCase();
  switch (lower) {
    case 'birth':
    case 'maiden':
    case 'married':
    case 'aka':
    case 'immigrant':
    case 'professional':
      return { type: lower };
    case 'other':
      return mapOtherNameType(raw.phrase);
    default: {
      // The parser folds an unknown type to OTHER and keeps its original
      // spelling in the phrase; a vendor extension value stays the phrase.
      const phrase = raw.phrase?.trim();
      if (phrase !== undefined && phrase !== '') {
        return mapOtherNameType(phrase);
      }
      // Every removed or unnamed type falls back to the standard alternative
      // name bucket, so it cannot outrank a real default name.
      return { type: 'aka' };
    }
  }
}

/**
 * Maps an OTHER/unknown TYPE to the reduced name-type vocabulary. `Religious`
 * and `Professional` keep their own types, including their 5.5.1 user-defined
 * and 7.0 phrase spellings. Everything else — removed types, Nickname/Name
 * Variation and arbitrary custom phrases — becomes `aka`, the standard
 * alternative-name bucket. The old phrase is not stored.
 */
function mapOtherNameType(phrase: string | undefined): { type: string } {
  const trimmed = phrase?.trim();
  if (trimmed === undefined || trimmed === '') {
    return { type: 'aka' };
  }
  const lower = trimmed.toLowerCase();
  const mapped = NAME_TYPE_PHRASE_TO_TYPE.get(lower);
  if (mapped !== undefined) {
    return { type: mapped };
  }
  if (lower === 'professional') {
    return { type: 'professional' };
  }
  return { type: 'aka' };
}

/**
 * The flat fields of one NAME: the explicit GEDCOM pieces, the payload as a
 * fallback for kinds it can express, then the vendor second-given fields
 * normalized into the middle name. The payload itself is never stored.
 * Multiple values of one kind are joined with a single space; the first GIVN
 * becomes `givenName` and every further GIVN becomes `middleName`.
 */
function nameFields(
  payload: PersonalName,
  pieces: PersonalNamePieces | undefined,
  structure: PersonalNameStructure,
): Partial<PersonName> {
  // The payload given includes NPFX, and the payload surname includes SPFX;
  // match those prefix pieces together with their target kind so a complete
  // piece set never duplicates the payload tokens. Match the full payload so
  // explicit GIVN pieces still resolve when one of them repeats the patronymic;
  // mergePayloadGroup drops the patronymic copy only from payload tokens no
  // explicit piece covers.
  const given = mergePayloadGroup(
    'GIVN',
    [
      ...(pieces?.namePrefixes ?? []).map((value) => ({ kind: 'NPFX' as const, value })),
      ...(pieces?.givenNames ?? []).map((value) => ({ kind: 'GIVN' as const, value })),
    ],
    payload.given,
    structure.patronymic,
  );
  // SECG/MIDDLE are vendor carriers of further given names, not storage
  // kinds: they become part of the middle name after the existing ones. A
  // vendor value that only repeats tokens already present in the retained
  // given names or the patronymic (e.g. `_MIDN Newton` under `NAME Henry
  // Newton /Gresham/`, or `MIDDLE Ali` with `_PATN Ali`) is not added twice;
  // a token the payload lacks is still appended. Rejected payload tokens must
  // not suppress vendor values: an explicit GIVN conflict wins over the
  // payload, not over a separate vendor field.
  const knownGivenValues = structure.patronymic === undefined ? [] : [structure.patronymic];
  appendMissingGiven(given, structure.furtherGivenNames ?? [], knownGivenValues);
  appendMissingGiven(given, structure.middleNames ?? [], knownGivenValues);
  const surname = mergePayloadGroup(
    'SURN',
    [
      ...(pieces?.surnamePrefixes ?? []).map((value) => ({ kind: 'SPFX' as const, value })),
      ...(pieces?.surnames ?? []).map((value) => ({ kind: 'SURN' as const, value })),
    ],
    payload.surname,
  );
  const suffix = mergePayloadGroup(
    'NSFX',
    (pieces?.nameSuffixes ?? []).map((value) => ({ kind: 'NSFX' as const, value })),
    payload.suffix,
  );
  const givenName = joinNameParts(given.slice(0, 1));
  const middleName = joinNameParts(given.slice(1));
  const namePrefix = joinNameParts(pieces?.namePrefixes ?? []);
  const nickname = joinNameParts(pieces?.nicknames ?? []);
  const surnamePrefix = joinNameParts(pieces?.surnamePrefixes ?? []);
  const surnameText = joinNameParts(surname);
  const nameSuffix = joinNameParts(suffix);

  return {
    ...(namePrefix !== undefined ? { namePrefix } : {}),
    ...(givenName !== undefined ? { givenName } : {}),
    ...(middleName !== undefined ? { middleName } : {}),
    ...(nickname !== undefined ? { nickname } : {}),
    ...(surnamePrefix !== undefined ? { surnamePrefix } : {}),
    ...(surnameText !== undefined ? { surname: surnameText } : {}),
    ...(nameSuffix !== undefined ? { nameSuffix } : {}),
  };
}

/** Joins non-empty name parts into the one stored string for that field. */
function joinNameParts(values: readonly string[]): string | undefined {
  const text = values
    .map((value) => value.trim())
    .filter((value) => value !== '')
    .join(' ');
  return text === '' ? undefined : text;
}

/**
 * Finds the start of a trailing payload run that repeats a value stored in a
 * separate field (the GEDKEEPER patronymic under `_PATN`/`_PATR`). The run is
 * ignored only when at least one other given token remains outside the matched
 * prefixes and the repeated value: `Dr. Ali` plus NPFX `Dr.` and `_PATN Ali`
 * has one real given token, so it must keep `Ali`.
 */
function ignoredTrailingStart(
  tokens: readonly string[],
  ignoredTrailing: string | undefined,
  prefixTokenCount: number,
): number {
  if (ignoredTrailing === undefined) {
    return -1;
  }
  const needle = ignoredTrailing
    .trim()
    .split(/\s+/)
    .filter((part) => part !== '');
  if (needle.length === 0 || tokens.length - prefixTokenCount <= needle.length) {
    return -1;
  }
  const start = tokens.length - needle.length;
  const matches = needle.every((part, index) => {
    const actual = tokens[start + index];
    return actual !== undefined && foldCase(actual) === foldCase(part);
  });
  return matches ? start : -1;
}

/**
 * Appends a vendor second-given value when it adds at least one token to the
 * reconstructed given-name list. A value that only repeats existing tokens is
 * the same vendor duplicate and is skipped; a value with a new token is kept
 * whole, so a distinct middle name such as `Mary Anne` does not lose `Mary`
 * just because `Anne` is already the first given name.
 */
function appendMissingGiven(given: string[], values: readonly string[], knownValues: readonly string[] = []): void {
  const seen = new Set<string>();
  for (const value of [...given, ...knownValues]) {
    for (const token of value.split(/\s+/).filter((part) => part !== '')) {
      seen.add(token);
    }
  }
  for (const value of values) {
    const tokens = value.split(/\s+/).filter((token) => token !== '');
    if (tokens.length === 0 || tokens.every((token) => seen.has(token))) {
      continue;
    }
    given.push(tokens.join(' '));
    for (const token of tokens) {
      seen.add(token);
    }
  }
}

/**
 * Merges a payload field with its explicit pieces. The payload is a fallback
 * for the tokens the explicit pieces do not cover: `GIVN John` + payload
 * `John William` keeps William, and `SURN Cruz` + payload `de la Cruz` keeps
 * the particle before Cruz. An explicit empty value is not a piece and does
 * not block the fallback. When an explicit piece cannot be found in the
 * payload, the pieces win and no undocumented payload text is invented.
 *
 * `group` may carry the related prefix pieces (NPFX for GIVN, SPFX for
 * SURN). Related prefixes match the payload case-insensitively; a related
 * piece that actually occurs in the payload covers those tokens but is not
 * returned from this target-kind merge, and a stray unmatched related piece
 * is ignored instead of hiding the payload fallback. Target pieces stay
 * exact so explicit pieces keep their authority over the payload.
 *
 * `ignoredTrailing` names a value stored separately from the payload. Its
 * trailing copy in the payload is left out of the fallback unless an explicit
 * target piece already covers those tokens, so matching the pieces against
 * the original payload stays intact.
 */
type NamePartKind = 'NPFX' | 'GIVN' | 'NICK' | 'SPFX' | 'SURN' | 'NSFX';

function mergePayloadGroup(
  target: NamePartKind,
  group: ReadonlyArray<{ kind: NamePartKind; value: string }>,
  payloadText: string | undefined,
  ignoredTrailing?: string,
): string[] {
  const entries = group
    .map((entry) => ({ kind: entry.kind, value: entry.value.trim() }))
    .filter((entry) => entry.value !== '');
  const text = payloadText?.trim();
  const targetEntries = entries.filter((entry) => entry.kind === target);
  if (text === undefined || text === '') {
    return targetEntries.map((entry) => entry.value);
  }
  // Export replaces slashes inside pieces with the delimiter-safe division
  // slash in the payload; match against that spelling but keep the original
  // piece values for storage and output.
  const matchText = (value: string): string => value.replaceAll('/', '\u2215');
  const ignoredTrailingText = ignoredTrailing === undefined ? undefined : matchText(ignoredTrailing);
  if (entries.length === 0) {
    const tokens = text.split(/\s+/).filter((token) => token !== '');
    const start = ignoredTrailingStart(tokens.map(matchText), ignoredTrailingText, 0);
    if (start === -1) {
      return [text];
    }
    const rest = tokens.slice(0, start).join(' ');
    return rest === '' ? [] : [rest];
  }

  const payloadTokens = matchText(text)
    .split(/\s+/)
    .filter((token) => token !== '');
  const covered = new Array<boolean>(payloadTokens.length).fill(false);
  const targetRanges: Array<{ start: number; end: number; value: string }> = [];
  // Match the related prefix before its target (NPFX then GIVN, SPFX then
  // SURN). Otherwise a short given name can match inside the prefix text and
  // leave the prefix's own tokens uncovered. Target and related searches keep
  // independent cursors: prefix tokens stay covered, while a target can still
  // match payload tokens that appear before a matched prefix.
  let prefixSearchFrom = 0;
  let targetSearchFrom = 0;
  let prefixTokenCount = 0;
  for (const entry of entries) {
    const tokens = matchText(entry.value)
      .split(/\s+/)
      .filter((token) => token !== '');
    const isTarget = entry.kind === target;
    const start = findTokenRange(
      tokens,
      payloadTokens,
      isTarget ? targetSearchFrom : prefixSearchFrom,
      covered,
      !isTarget,
    );
    if (start === -1) {
      if (isTarget) {
        // A target piece that the payload does not contain makes the pieces
        // authoritative; no undocumented payload text is invented.
        return targetEntries.map((item) => item.value);
      }
      // A stray related prefix must not hide the payload fallback.
      continue;
    }
    const end = start + tokens.length;
    if (isTarget) {
      targetRanges.push({ start, end, value: entry.value });
      targetSearchFrom = end;
    } else {
      prefixTokenCount += tokens.length;
      prefixSearchFrom = end;
    }
    for (let index = start; index < end; index += 1) {
      covered[index] = true;
    }
  }

  const trailingStart = ignoredTrailingStart(payloadTokens, ignoredTrailingText, prefixTokenCount);
  if (trailingStart !== -1) {
    for (let index = trailingStart; index < payloadTokens.length; index += 1) {
      covered[index] = true;
    }
  }

  const uncovered = (from: number, to: number): string[] => {
    const groups: string[] = [];
    let current: string[] = [];
    for (let index = from; index < to; index += 1) {
      if (covered[index] === true) {
        if (current.length > 0) {
          groups.push(current.join(' '));
          current = [];
        }
        continue;
      }
      current.push(payloadTokens[index] as string);
    }
    if (current.length > 0) {
      groups.push(current.join(' '));
    }
    return groups;
  };

  if (targetEntries.length === 0) {
    return uncovered(0, payloadTokens.length);
  }
  const merged: string[] = [];
  let position = 0;
  for (const range of targetRanges) {
    merged.push(...uncovered(position, range.start), range.value);
    position = range.end;
  }
  merged.push(...uncovered(position, payloadTokens.length));
  return merged;
}

/**
 * Finds a contiguous token run that does not overlap a covered range. Related
 * prefix pieces match case-insensitively; target pieces stay exact.
 */
function findTokenRange(
  tokens: readonly string[],
  payload: readonly string[],
  from: number,
  covered: readonly boolean[],
  ignoreCase = false,
): number {
  if (tokens.length === 0) {
    return -1;
  }
  for (let index = from; index + tokens.length <= payload.length; index += 1) {
    let matches = true;
    for (let offset = 0; offset < tokens.length; offset += 1) {
      const actual = payload[index + offset] as string;
      const expected = tokens[offset] as string;
      if (
        covered[index + offset] === true ||
        (ignoreCase ? foldCase(actual) !== foldCase(expected) : actual !== expected)
      ) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return index;
    }
  }
  return -1;
}

/**
 * `_MARNM`/`_MARN` and `_AKA`/`_AKAN` are vendor carriers for whole
 * alternative names; each value becomes its own `person_name` row.
 */
function mapAlternativeNames(structure: PersonalNameStructure): PersonName[] {
  const names: PersonName[] = [];
  for (const value of structure.marriedNames ?? []) {
    const fields = fieldsFromAlternativeName(value, 'married');
    if (fields !== undefined) {
      names.push({ id: crypto.randomUUID(), type: 'married', ...fields });
    }
  }
  for (const value of structure.alsoKnownAs ?? []) {
    const fields = fieldsFromAlternativeName(value, 'aka');
    if (fields !== undefined) {
      names.push({ id: crypto.randomUUID(), type: 'aka', ...fields });
    }
  }
  return names;
}

/**
 * Reads one free-text alternative name. A standard slash payload yields
 * given/surname/suffix fields; a no-slash married name is a surname (the
 * tag carries the name after marriage), while any other bare text is a given
 * name — the same no-slash fallback the NAME payload uses.
 */
function fieldsFromAlternativeName(text: string, type: 'married' | 'aka'): Partial<PersonName> | undefined {
  const value = text.trim();
  if (value === '') {
    return undefined;
  }
  const parts = value.split('/').map((part) => part.trim());
  if (parts.length === 3) {
    const fields: Partial<PersonName> = {
      ...(parts[0] !== '' ? { givenName: parts[0] } : {}),
      ...(parts[1] !== '' ? { surname: parts[1] } : {}),
      ...(parts[2] !== '' ? { nameSuffix: parts[2] } : {}),
    };
    return Object.keys(fields).length > 0 ? fields : undefined;
  }
  if (parts.length === 1 && type === 'married') {
    return { surname: value };
  }
  // No standard slash shape (or a bare AKA): the whole text is a given name.
  return { givenName: value };
}

function mapSex(sex: GedcomIndividualRecord['sex']): Sex {
  switch (sex) {
    case 'M':
    case 'F':
    case 'X':
    case 'U':
      return sex;
    default:
      // 'N' (not recorded) and extension values have no tree slot.
      return 'U';
  }
}

// ---------------------------------------------------------------------------
// Families
// ---------------------------------------------------------------------------

interface ResolvedRelation {
  value?: string | undefined;
  present: boolean;
}

const RELATION_ALIASES: ReadonlyMap<string, string> = new Map([
  ['natural', 'birth'],
  ['biological', 'birth'],
  ['birth', 'birth'],
  ['adopted', 'adopted'],
  ['adoptive', 'adopted'],
  ['foster', 'foster'],
  ['step', 'step'],
  ['stepchild', 'step'],
]);

function canonicalRelation(raw: string | undefined): ResolvedRelation {
  const text = raw?.trim().toLowerCase();
  if (text === undefined || text === '') {
    return { present: false };
  }
  const value = RELATION_ALIASES.get(text);
  return { present: true, ...(value !== undefined ? { value } : {}) };
}

function canonicalPedigree(payload: string | undefined, phrase: string | undefined): ResolvedRelation {
  const pedigree = payload?.trim().toUpperCase();
  if (pedigree === undefined || pedigree === '') {
    return { present: false };
  }
  switch (pedigree) {
    case 'BIRTH':
      return { present: true, value: 'birth' };
    case 'ADOPTED':
      return { present: true, value: 'adopted' };
    case 'FOSTER':
      return { present: true, value: 'foster' };
    case 'SEALING':
      return { present: true };
    case 'OTHER': {
      const text = phrase?.trim().toLowerCase();
      if (text === 'step' || text === 'stepchild') {
        return { present: true, value: 'step' };
      }
      return { present: true };
    }
    default:
      return { present: true };
  }
}

function applyResolvedRelation(target: ResolvedRelation, source: ResolvedRelation): void {
  if (source.value !== undefined) {
    target.value = source.value;
    target.present = true;
  } else if (source.present) {
    target.present = true;
  }
}

/**
 * Resolves the two parent relations of a child link. The vendor per-parent
 * values win; PEDI fills the sides it can. A present-but-unsupported value
 * suppresses the birth default, so sealing/other/unknown are not turned into
 * birth. A side with no data at all defaults to birth.
 */
function resolveParentRelations(input: {
  fatherRelation?: string | undefined;
  motherRelation?: string | undefined;
  fatherPedigree?: ResolvedRelation | undefined;
  motherPedigree?: ResolvedRelation | undefined;
  sharedPedigree?: ResolvedRelation | undefined;
}): { parent1Relation: string; parent2Relation: string } {
  const father = canonicalRelation(input.fatherRelation);
  const mother = canonicalRelation(input.motherRelation);
  if (!father.present) {
    const pedigree = input.fatherPedigree?.present ? input.fatherPedigree : input.sharedPedigree;
    if (pedigree?.present) {
      applyResolvedRelation(father, pedigree);
    }
  }
  if (!mother.present) {
    const pedigree = input.motherPedigree?.present ? input.motherPedigree : input.sharedPedigree;
    if (pedigree?.present) {
      applyResolvedRelation(mother, pedigree);
    }
  }
  return {
    parent1Relation: father.value ?? (father.present ? '' : 'birth'),
    parent2Relation: mother.value ?? (mother.present ? '' : 'birth'),
  };
}

interface ResolvedPedigrees {
  father?: ResolvedRelation | undefined;
  mother?: ResolvedRelation | undefined;
  shared?: ResolvedRelation | undefined;
}

/**
 * Splits the FAM.CHIL PEDI entries by their `_PARENT` pointer. An unqualified
 * entry remains a shared fallback for both sides.
 */
function resolveChildPedigrees(
  entries:
    | readonly { pedigree: { payload: string; phrase?: string | undefined }; parent?: string | undefined }[]
    | undefined,
  husbandXref: string | undefined,
  wifeXref: string | undefined,
): ResolvedPedigrees {
  const result: ResolvedPedigrees = {};
  for (const entry of entries ?? []) {
    const resolved = canonicalPedigree(entry.pedigree.payload, entry.pedigree.phrase);
    if (entry.parent !== undefined) {
      if (entry.parent === husbandXref && result.father === undefined) {
        result.father = resolved;
      } else if (entry.parent === wifeXref && result.mother === undefined) {
        result.mother = resolved;
      }
    } else if (result.shared === undefined) {
      result.shared = resolved;
    }
  }
  return result;
}

function isDisproven(details: ChildLinkDetails | undefined): boolean {
  return details?.status === 'disproven';
}

/**
 * Rekeys a source HUSB/WIFE relation pair to the family's canonical partner
 * slots. Until this runs, parent1/parent2 follow the source HUSB/WIFE sides;
 * afterwards they mean the derived slot order (parent1 = slot 0, parent2 = slot 1).
 */
function rekeyRelationPair(
  parent1Relation: string | undefined,
  parent2Relation: string | undefined,
  roles: { husband?: string | undefined; wife?: string | undefined } | undefined,
  canonicalPartnerIds: readonly string[],
): { parent1Relation: string | undefined; parent2Relation: string | undefined } {
  if (roles === undefined || canonicalPartnerIds.length === 0) {
    return { parent1Relation, parent2Relation };
  }
  if (canonicalPartnerIds.length === 1) {
    const only = canonicalPartnerIds[0];
    if (roles.wife === only) {
      return { parent1Relation: parent2Relation, parent2Relation: parent1Relation };
    }
    return { parent1Relation, parent2Relation };
  }
  if (roles.husband === undefined || roles.wife === undefined) {
    return { parent1Relation, parent2Relation };
  }
  const relationFor = (personId: string | undefined): string | undefined => {
    if (personId === roles.husband) {
      return parent1Relation;
    }
    if (personId === roles.wife) {
      return parent2Relation;
    }
    return undefined;
  };
  return {
    parent1Relation: relationFor(canonicalPartnerIds[0]),
    parent2Relation: relationFor(canonicalPartnerIds[1]),
  };
}

function importFamily(record: GedcomFamilyRecord, ctx: ImportContext): void {
  const id = crypto.randomUUID();
  if (record.xref !== undefined) {
    ctx.familyIds.set(record.xref, id);
  }
  const partnerLinks: FamilyPartnerLink[] = [];
  for (const link of [record.husband, record.wife]) {
    if (!link) {
      continue;
    }
    const personId = ctx.personIds.get(link.partner);
    if (personId === undefined) {
      ctx.dropped += 1;
      continue;
    }
    const partnerLink: FamilyPartnerLink = {
      id: crypto.randomUUID(),
      personId,
    };
    partnerLinks.push(partnerLink);
  }
  const husbandResolved = record.husband !== undefined && ctx.personIds.get(record.husband.partner) !== undefined;
  const wifeResolved = record.wife !== undefined && ctx.personIds.get(record.wife.partner) !== undefined;
  if (record.xref !== undefined && !husbandResolved && wifeResolved) {
    ctx.singleWifeFamilies.add(record.xref);
  }
  const childLinks: FamilyChildLink[] = [];
  const childLinkByPerson = new Map<string, FamilyChildLink>();
  const skippedChildPersons = new Set<string>();
  for (const link of record.children ?? []) {
    const personId = ctx.personIds.get(link.child);
    if (personId === undefined) {
      ctx.dropped += 1;
      continue;
    }
    if (record.xref !== undefined) {
      ctx.linkedChildPairs.add(`${link.child}\u0000${record.xref}`);
    }
    if (childLinkByPerson.has(personId)) {
      // The schema keeps one link per child.
      continue;
    }
    const details = ctx.childLinkDetails.get(link.child)?.get(record.xref ?? '');
    if (isDisproven(details)) {
      // A disproven child link is not imported at all.
      if (!skippedChildPersons.has(personId)) {
        skippedChildPersons.add(personId);
        ctx.dropped += 1;
      }
      continue;
    }
    const pedigrees = resolveChildPedigrees(link.pedigrees, record.husband?.partner, record.wife?.partner);
    const hasChildPedigrees = (link.pedigrees?.length ?? 0) > 0;
    const sharedPedigree = hasChildPedigrees
      ? pedigrees.shared
      : canonicalPedigree(details?.pedigree, details?.pedigreePhrase);
    const relations = resolveParentRelations({
      fatherRelation: link.fatherRelation ?? details?.fatherRelation,
      motherRelation: link.motherRelation ?? details?.motherRelation,
      fatherPedigree: pedigrees.father,
      motherPedigree: pedigrees.mother,
      sharedPedigree,
    });
    const childLink: FamilyChildLink = {
      id: crypto.randomUUID(),
      childId: personId,
      parent1Relation: relations.parent1Relation === '' ? undefined : relations.parent1Relation,
      parent2Relation: relations.parent2Relation === '' ? undefined : relations.parent2Relation,
    };
    childLinks.push(childLink);
    childLinkByPerson.set(personId, childLink);
  }
  const allFactStructures = [...(record.events ?? []), ...(record.attributes ?? [])];
  const factStructures = allFactStructures.filter((structure) => {
    if (!isFactTypeForOwner(structure.tag, 'family')) {
      ctx.droppedFacts += 1;
      return false;
    }
    return true;
  });
  const factChanges = factStructures.map((structure) => exactDateToTimestamp(structure.detail?.detail?.changeDate));
  const husbandPersonId = record.husband !== undefined ? ctx.personIds.get(record.husband.partner) : undefined;
  const wifePersonId = record.wife !== undefined ? ctx.personIds.get(record.wife.partner) : undefined;
  ctx.familyPartnerRoles.set(id, { husband: husbandPersonId, wife: wifePersonId });
  const roles = { husband: husbandPersonId, wife: wifePersonId };
  // Derive the canonical partner order in memory, then rekey the child
  // relations from the source HUSB/WIFE sides to that order. The repository
  // reads in the same derived order, so no post-write remap is needed.
  const personMap = new Map<string, PersonRecord>();
  for (const link of partnerLinks) {
    const person = ctx.personById.get(link.personId);
    if (person !== undefined) {
      personMap.set(link.personId, person);
    }
  }
  const sortedPartnerLinks = [...partnerLinks].sort((left, right) => compareFamilyPartners(left, right, personMap));
  const canonicalPartnerIds = sortedPartnerLinks.map((link) => link.personId);
  const storedChildLinks = childLinks.map((link) => {
    const rekeyed = rekeyRelationPair(link.parent1Relation, link.parent2Relation, roles, canonicalPartnerIds);
    return {
      ...link,
      parent1Relation: rekeyed.parent1Relation === '' ? undefined : rekeyed.parent1Relation,
      parent2Relation: rekeyed.parent2Relation === '' ? undefined : rekeyed.parent2Relation,
    };
  });
  const familyRecord: FamilyRecord = {
    id,
    ...importedRecordTimes(record, ctx, factChanges),
    partners: canonicalPartnerIds,
    children: storedChildLinks.map((link) => link.childId),
    partnerLinks: sortedPartnerLinks,
    childLinks: storedChildLinks,
  };
  const orderedFamily = sortFamilyLinks(familyRecord, personMap);
  ctx.families.push(orderedFamily);
  ctx.familyById.set(id, orderedFamily);
  for (const structure of factStructures) {
    const detail = structure.detail?.detail;
    const fact = mapFact(
      {
        id: crypto.randomUUID(),
        familyId: id,
        type: structure.tag as FactType,
        payload: structure.payload,
      },
      detail,
      ctx,
      structure,
    );
    ctx.familyFacts.push(fact);
    importCitations(detail?.citations, 'fact', fact.id, ctx);
    importNotes(detail?.notes, 'fact', fact.id, ctx);
  }
  for (const nonEvent of record.nonEvents ?? []) {
    if (!isEventFactType(nonEvent.payload)) {
      ctx.droppedFacts += 1;
      continue;
    }
    const fact: FactRecord = {
      id: crypto.randomUUID(),
      familyId: id,
      type: nonEvent.payload,
      negation: true,
      date: mapDatePeriod(nonEvent.date, ctx),
    };
    ctx.familyFacts.push(fact);
    ctx.factById.set(fact.id, fact);
    importCitations(nonEvent.citations, 'fact', fact.id, ctx);
    importNotes(nonEvent.notes, 'fact', fact.id, ctx);
  }

  importCitations(record.citations, 'family', id, ctx);
  importNotes(record.notes, 'family', id, ctx);
  importMediaLinks(record.media, 'family', id, ctx);
  for (const structure of record.todos ?? []) {
    importGedcomTodoStructure(structure, 'family', id, ctx);
  }
}

// ---------------------------------------------------------------------------
// Person relations (resolved after every person and family exists)
// ---------------------------------------------------------------------------

function importPersonRelations(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (!isIndividualRecord(record)) {
      continue;
    }
    const personId = ctx.personIds.get(record.xref ?? '');
    if (personId === undefined) {
      continue;
    }
    // A person-side FAMC without a reciprocal CHIL still describes a child
    // link. Keep its relations instead of dropping it.
    for (const [familyXref, details] of ctx.childLinkDetails.get(record.xref ?? '') ?? []) {
      if (ctx.linkedChildPairs.has(`${record.xref ?? ''}\u0000${familyXref}`)) {
        continue;
      }
      const familyId = ctx.familyIds.get(familyXref);
      if (familyId === undefined) {
        ctx.dropped += 1;
        continue;
      }
      const family = ctx.familyById.get(familyId);
      if (
        family === undefined ||
        family.partners.includes(personId) ||
        family.children.includes(personId) ||
        (family.childLinks ?? []).some((link) => link.childId === personId)
      ) {
        continue;
      }
      if (isDisproven(details)) {
        ctx.dropped += 1;
        continue;
      }
      const relations = resolveParentRelations({
        fatherRelation: details.fatherRelation,
        motherRelation: details.motherRelation,
        sharedPedigree: canonicalPedigree(details.pedigree, details.pedigreePhrase),
      });
      const canonicalPartnerIds = family.partnerLinks?.map((link) => link.personId) ?? [];
      const rekeyed = rekeyRelationPair(
        relations.parent1Relation,
        relations.parent2Relation,
        ctx.familyPartnerRoles.get(familyId),
        canonicalPartnerIds,
      );
      const link: FamilyChildLink = {
        id: crypto.randomUUID(),
        childId: personId,
        parent1Relation: rekeyed.parent1Relation === '' ? undefined : rekeyed.parent1Relation,
        parent2Relation: rekeyed.parent2Relation === '' ? undefined : rekeyed.parent2Relation,
      };
      family.children = [...family.children, personId];
      family.childLinks = [...(family.childLinks ?? []), link];
    }
  }
}

// ---------------------------------------------------------------------------
// Research records
// ---------------------------------------------------------------------------

function importResearchRecords(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    switch (record.tag) {
      case '_EVID':
      case '_RDOC':
      case '_RACT':
      case '_CENR':
      case '_TAG':
        // The evidence/research records (the glamberson gedcom-evidence
        // extension), the MagiKey census record and the organisational tag
        // records stay in the @doru/gedcom model but are deliberately not
        // carried into the tree. Census data imported from real files
        // arrives as CENS facts on persons.
        ctx.dropped += 1;
        break;
      case '_TODO':
        importGedcomTodoRecord(record as GedcomTodoRecord, ctx);
        break;
      case '_EVENT_DEFN':
        // The Legacy custom event definitions stay in the @doru/gedcom
        // model; the tree has no fact-type registry.
        ctx.dropped += 1;
        break;
      case '_OCUR':
        // The gedcom-occurrences extension imports synthetic EVEN facts; the
        // tree stores only concrete GEDCOM 7 event/attribute tags.
        ctx.dropped += 1;
        break;
      case '_ALIA':
        // The duplicate-candidate record carries a single person pointer and
        // has no second-person slot in our model.
        ctx.dropped += 1;
        break;
      case '_GRP':
      case '_PUBLISH':
      case '_MTTAG':
      case '_MTCAT':
      case 'Occupation':
      case 'Education':
      case 'Contact':
      case 'Marriage':
      case 'Twin':
        // Vendor-only records (GenoPro entities, MyHeritage tree tags, …).
        ctx.dropped += 1;
        break;
      default:
        break;
    }
  }
}

function importGedcomTodoRecord(record: GedcomTodoRecord, ctx: ImportContext): void {
  // _TODO.REPO, _TODO._CAT (category), _TODO._LOCL (locality), and
  // _TODO._TTIL (title) are deliberately ignored: Dóru has no
  // task-to-repository link and no task taxonomy. `_TODO._UID` is parsed by
  // `@doru/gedcom` but dropped here: Dóru stores no GEDCOM identifiers at
  // all. Status and priority are normalized immediately; unknown values
  // become open and medium rather than lingering in the database.
  const id = crypto.randomUUID();
  const times = importedTaskTimes(
    parseTaskTextDate(record.createdDate),
    [exactDateToTimestamp(record.changed)],
    record.extensions,
    ctx.importedAt,
  );
  const text = record.payload.trim();
  if (text === '') {
    ctx.dropped += 1;
    return;
  }
  const remindAt = parseTaskTextDate(record.reminderDate) ?? parseTaskTextDate(record.scheduledDate);
  ctx.tasks.push({
    id,
    text,
    targets: [],
    priority: normalizeTaskPriority(record.priority),
    status: normalizeTaskStatus(record.status),
    ...times,
    ...(remindAt !== undefined ? { remindAt } : {}),
  });
}

/**
 * Task dates are operational instants, not genealogical dates. The record
 * form carries My Family Tree's encoded strings (`V05T00S0001DDMMYYYY…` and
 * `V02C0000S01DDMMYYYY…`); date-only values become local midnight. Values that
 * are not a complete exact date are not used as task dates; the record
 * timestamps below then follow their own fallback.
 */
function parseTaskTextDate(text: string | undefined): number | undefined {
  if (text === undefined || text.trim() === '') {
    return undefined;
  }
  return parseEncodedTaskDate(text.trim()) ?? parseIsoTimestamp(text.trim());
}

/**
 * The GEDCOM timestamp sources of one record. `creationDate`/`changeDate` are
 * the structured CREA/CHAN blocks; the text fields are the vendor `_CREAT`/
 * `_UPD` spellings, whose wire format is undocumented. Generic extensions that
 * the parser left untyped are consulted only when no typed stamp exists.
 */
interface RecordTimestampSources {
  creationDate?: CreationDate | undefined;
  createdAt?: string | undefined;
  changeDate?: ChangeDate | undefined;
  updatedAt?: string | undefined;
  /** Generic extensions that may carry a vendor CREAT/CREA/CRE/UPD tag. */
  extensions?: ReadonlyArray<ExtensionStructure> | undefined;
}

interface ImportedRecordTimes {
  createdAt: number;
  updatedAt: number;
}

/** A structured CHANGE_DATE/CREATION_DATE date, or undefined when incomplete. */
function exactDateToTimestamp(structure: ChangeDate | CreationDate | undefined): number | undefined {
  return structure === undefined ? undefined : dateValueToTimestamp(mapDateExact(structure.date), structure.date.time);
}

/**
 * Parses the known vendor timestamp spellings: ISO 8601, a GEDCOM date with
 * an optional time and GMT offset (`13 SEP 2019 14:21:05`,
 * `4 JUN 2024 08:12:27 GMT -0500`), and the compact `YYYYMMDD` form. Unknown
 * text is dropped rather than guessed.
 */
function parseRecordTimestampText(text: string | undefined): number | undefined {
  if (text === undefined || text.trim() === '') {
    return undefined;
  }
  const trimmed = text.trim();
  return parseIsoTimestamp(trimmed) ?? parseGedcomTimestampText(trimmed) ?? parseCompactTimestamp(trimmed);
}

function parseGedcomTimestampText(text: string): number | undefined {
  const match =
    /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s+GMT\s*([+-])(\d{2}):?(\d{2}))?)?$/i.exec(
      text,
    );
  if (match === null) {
    return undefined;
  }
  const day = Number(match[1]);
  const month = GREGORIAN_MONTH_NUMBERS[match[2]?.toUpperCase() ?? ''];
  const year = Number(match[3]);
  if (month === undefined) {
    return undefined;
  }
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  if (match[7] === undefined) {
    return localTimestamp(year, month, day, hour, minute, second);
  }
  const offset = (match[7] === '-' ? -1 : 1) * (Number(match[8]) * 60 + Number(match[9]));
  const wall = localTimestamp(year, month, day, hour, minute, second, true);
  if (wall === undefined) {
    return undefined;
  }
  const timestamp = wall - offset * 60_000;
  return isSupportedInstant(timestamp) ? timestamp : undefined;
}

function parseCompactTimestamp(text: string): number | undefined {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (match === null) {
    return undefined;
  }
  return localTimestamp(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0);
}

function minDefined(values: ReadonlyArray<number | undefined>): number | undefined {
  let result: number | undefined;
  for (const value of values) {
    if (value !== undefined && (result === undefined || value < result)) {
      result = value;
    }
  }
  return result;
}

function maxDefined(values: ReadonlyArray<number | undefined>): number | undefined {
  let result: number | undefined;
  for (const value of values) {
    if (value !== undefined && (result === undefined || value > result)) {
      result = value;
    }
  }
  return result;
}

const CREATION_TIMESTAMP_TAGS: ReadonlySet<string> = new Set(['CREA', '_CREAT', '_CREA', '_CRE']);
const CHANGE_TIMESTAMP_TAGS: ReadonlySet<string> = new Set(['CHAN', '_UPD']);

/**
 * A timestamp carried by a generic extension: the MFT7/GenPlus/Heredis
 * text payload, or the structured `CREA`/`CHAN` block that the parser did
 * not type for this record (a DATE child with an optional TIME child).
 */
function extensionTimestamp(extension: ExtensionStructure): number | undefined {
  if (extension.payload !== undefined && extension.payload.trim() !== '') {
    return parseRecordTimestampText(extension.payload);
  }
  const date = extension.children.find((child) => child.tag === 'DATE');
  if (date?.payload === undefined || date.payload.trim() === '') {
    return undefined;
  }
  const dateText = date.payload.trim();
  if (/\d:\d/.test(dateText)) {
    return parseRecordTimestampText(dateText);
  }
  const time =
    date.children.find((child) => child.tag === 'TIME')?.payload?.trim() ??
    extension.children.find((child) => child.tag === 'TIME')?.payload?.trim();
  if (time === undefined || time === '') {
    return parseRecordTimestampText(dateText);
  }
  const utc = time.endsWith('Z');
  const combined = parseRecordTimestampText(`${dateText} ${utc ? time.slice(0, -1) : time}${utc ? ' GMT +0000' : ''}`);
  return combined ?? parseRecordTimestampText(dateText);
}

function extensionTimestamps(
  extensions: ReadonlyArray<ExtensionStructure> | undefined,
  tags: ReadonlySet<string>,
): number[] {
  if (extensions === undefined) {
    return [];
  }
  const values: number[] = [];
  for (const extension of extensions) {
    if (!tags.has(extension.tag)) {
      continue;
    }
    const value = extensionTimestamp(extension);
    if (value !== undefined) {
      values.push(value);
    }
  }
  return values;
}

/**
 * Typed fields win over an equivalent extension tag. Root change stamps are
 * resolved first, then combined with fact changes; a typed fact change never
 * suppresses an unrelated root extension change. Generic extensions are the
 * second priority for the root itself.
 */
function importedTimes(
  creationValues: ReadonlyArray<number | undefined>,
  rootChangeValues: ReadonlyArray<number | undefined>,
  factChangeValues: ReadonlyArray<number | undefined>,
  extensions: ReadonlyArray<ExtensionStructure> | undefined,
  importedAt: number,
): ImportedRecordTimes {
  const typedCreation = minDefined(creationValues);
  const extensionCreation = extensionTimestamps(extensions, CREATION_TIMESTAMP_TAGS);
  const extensionChange = extensionTimestamps(extensions, CHANGE_TIMESTAMP_TAGS);
  const rootChange = maxDefined(rootChangeValues) ?? maxDefined(extensionChange);
  const earliestRootChange = minDefined(rootChangeValues) ?? minDefined(extensionChange);
  const createdAt =
    typedCreation ??
    minDefined(extensionCreation) ??
    minDefined([earliestRootChange, ...factChangeValues]) ??
    importedAt;
  const updatedAt = maxDefined([rootChange, ...factChangeValues]) ?? createdAt;
  return { createdAt, updatedAt: Math.max(createdAt, updatedAt) };
}

function importedRecordTimes(
  sources: RecordTimestampSources,
  ctx: ImportContext,
  extraChanges: ReadonlyArray<number | undefined> = [],
): ImportedRecordTimes {
  return importedTimes(
    [exactDateToTimestamp(sources.creationDate), parseRecordTimestampText(sources.createdAt)],
    [exactDateToTimestamp(sources.changeDate), parseRecordTimestampText(sources.updatedAt)],
    extraChanges,
    sources.extensions,
    ctx.importedAt,
  );
}

/**
 * Tasks keep their own creation policy: a complete exact GEDCOM task date,
 * or the import instant. A CHAN only sets the edit instant and is clamped to
 * creation, so it never masquerades as a creation date.
 */
function importedTaskTimes(
  creationDate: number | undefined,
  changeValues: ReadonlyArray<number | undefined>,
  extensions: ReadonlyArray<ExtensionStructure> | undefined,
  importedAt: number,
): ImportedRecordTimes {
  const extensionCreation = extensionTimestamps(extensions, CREATION_TIMESTAMP_TAGS);
  const extensionChange = extensionTimestamps(extensions, CHANGE_TIMESTAMP_TAGS);
  const createdAt = creationDate ?? minDefined(extensionCreation) ?? importedAt;
  const updatedAt = maxDefined(changeValues) ?? maxDefined(extensionChange) ?? createdAt;
  return { createdAt, updatedAt: Math.max(createdAt, updatedAt) };
}

function parseEncodedTaskDate(text: string): number | undefined {
  // My Family Tree writes one of these vendor prefixes followed by DDMMYYYY.
  const match = /^(?:V05T00S0001|V02C0000S01)(\d{2})(\d{2})(\d{4})/.exec(text);
  if (match === null) {
    return undefined;
  }
  return localTimestamp(Number(match[3]), Number(match[2]), Number(match[1]), 0, 0);
}

function parseIsoTimestamp(text: string): number | undefined {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(text);
  if (match === null) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  const millisecond = fractionToMilliseconds(match[7]);
  const zone = match[8];
  if (zone === undefined) {
    return localTimestamp(year, month, day, hour, minute, second, false, millisecond);
  }
  const timestamp = Date.parse(text);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  const offsetMinutes =
    zone === 'Z' ? 0 : (zone.startsWith('-') ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
  const wall = new Date(timestamp + offsetMinutes * 60_000);
  if (
    wall.getUTCFullYear() !== year ||
    wall.getUTCMonth() !== month - 1 ||
    wall.getUTCDate() !== day ||
    wall.getUTCHours() !== hour ||
    wall.getUTCMinutes() !== minute ||
    wall.getUTCSeconds() !== second
  ) {
    return undefined;
  }
  return isSupportedInstant(timestamp) ? timestamp : undefined;
}

/**
 * `toISOString()` writes an expanded year (`+010000`) outside 0000-9999,
 * which the anchored timestamp parser cannot read back.
 */
function isSupportedInstant(timestamp: number): boolean {
  const year = new Date(timestamp).getUTCFullYear();
  return year >= 0 && year <= 9999;
}

function dateValueToTimestamp(
  date: DateValue | undefined,
  time?: GedcomTimeValue,
  interpreted = false,
): number | undefined {
  if (interpreted || date === undefined || date.kind !== 'exact') {
    return undefined;
  }
  const component = date.component;
  if (
    component === undefined ||
    component.year === undefined ||
    component.month === undefined ||
    component.day === undefined
  ) {
    return undefined;
  }
  if (date.calendar !== undefined) {
    return undefined;
  }
  const month = GREGORIAN_MONTH_NUMBERS[component.month];
  if (month === undefined) {
    return undefined;
  }
  return localTimestamp(
    component.year,
    month,
    component.day,
    time?.hour ?? 0,
    time?.minute ?? 0,
    time?.second ?? 0,
    time?.utc === true,
    fractionToMilliseconds(time?.fraction),
  );
}

function fractionToMilliseconds(fraction: string | undefined): number {
  return fraction === undefined || fraction === '' ? 0 : Number(fraction.slice(0, 3).padEnd(3, '0'));
}

function localTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
  utc = false,
  millisecond = 0,
): number | undefined {
  // The Date constructor maps years 0-99 to 1900-1999; setFullYear keeps the
  // actual year. The component checks below still reject impossible dates.
  const value = new Date(0);
  if (utc) {
    value.setUTCFullYear(year, month - 1, day);
    value.setUTCHours(hour, minute, second, millisecond);
  } else {
    value.setFullYear(year, month - 1, day);
    value.setHours(hour, minute, second, millisecond);
  }
  if (Number.isNaN(value.getTime())) {
    return undefined;
  }
  const actualYear = utc ? value.getUTCFullYear() : value.getFullYear();
  const actualMonth = utc ? value.getUTCMonth() : value.getMonth();
  const actualDay = utc ? value.getUTCDate() : value.getDate();
  const actualHour = utc ? value.getUTCHours() : value.getHours();
  const actualMinute = utc ? value.getUTCMinutes() : value.getMinutes();
  const actualSecond = utc ? value.getUTCSeconds() : value.getSeconds();
  const actualMillisecond = utc ? value.getUTCMilliseconds() : value.getMilliseconds();
  if (
    actualYear !== year ||
    actualMonth !== month - 1 ||
    actualDay !== day ||
    actualHour !== hour ||
    actualMinute !== minute ||
    actualSecond !== second ||
    actualMillisecond !== millisecond
  ) {
    return undefined;
  }
  const timestamp = value.getTime();
  return isSupportedInstant(timestamp) ? timestamp : undefined;
}

function importGedcomTodoStructure(
  structure: TodoStructure,
  targetType: string,
  targetId: string,
  ctx: ImportContext,
): void {
  // _TODO.REPO is ignored; repository is not a task target. _TODO._CAT,
  // _TODO._LOCL, _TODO.TYPE, and _TODO.DATA are deliberately ignored too: see
  // importGedcomTodoRecord. Dóru has no task-type taxonomy or separate
  // task-result field. GEDCOM-L DATE is the creation date; the reminder date
  // is the only future date a task carries.
  const id = crypto.randomUUID();
  const targets: TaskRecord['targets'] = [{ id: crypto.randomUUID(), taskId: id, targetType, targetId }];
  const times = importedTaskTimes(
    parseTaskTextDate(structure.createdDate) ??
      dateValueToTimestamp(mapDate(structure.date, ctx), structure.date?.time, structure.date?.interpreted),
    [],
    structure.extensions,
    ctx.importedAt,
  );
  const taskText = (structure.payload ?? structure.description ?? '').trim();
  if (taskText === '') {
    // An empty task text cannot pass the model's required-text rule.
    ctx.dropped += 1;
    return;
  }
  const remindAt = dateValueToTimestamp(
    mapDate(structure.reminderDate, ctx),
    structure.reminderDate?.time,
    structure.reminderDate?.interpreted,
  );
  const mapped: TaskRecord = {
    id,
    text: taskText,
    targets,
    priority: normalizeTaskPriority(structure.priority),
    status: normalizeTaskStatus(structure.status),
    ...times,
    ...(remindAt !== undefined ? { remindAt } : {}),
  };
  ctx.tasks.push(mapped);
  importNotes(structure.notes, 'task', mapped.id, ctx);
}

// ---------------------------------------------------------------------------
// Shared mapping helpers
// ---------------------------------------------------------------------------

/**
 * Maps a GEDCOM QUAY payload onto the four standard levels. The parser keeps
 * the non-standard GEDBAS level 4 and `_`-prefixed extension values so that
 * their files still parse; the tree stores only 0–3 and drops the rest.
 */
function mapCitationQuality(quality: string | undefined, ctx?: ImportContext): CitationQuality | undefined {
  switch (quality) {
    case undefined:
    case '':
      return undefined;
    case '0':
      return 0;
    case '1':
      return 1;
    case '2':
      return 2;
    case '3':
      return 3;
    default:
      if (ctx !== undefined) {
        ctx.dropped += 1;
      }
      return undefined;
  }
}

function importCitation(citation: SourceCitation, targetType: string, targetId: string, ctx: ImportContext): void {
  if (!ctx.sourceIdsReady) {
    // Sources are registered after places, notes and media records; defer the
    // whole citation (including its nested notes) to the flush pass.
    ctx.pendingCitations.push({ citation, targetType, targetId });
    return;
  }
  const sourceId = ctx.sourceIds.get(citation.source);
  if (sourceId === undefined) {
    // A void pointer or an unknown xref: nothing to cite in the tree.
    ctx.dropped += 1;
    return;
  }
  // Only the simplified core is mapped: PAGE, the first non-empty DATA.TEXT
  // and the standard QUAY levels.
  // Standard GEDCOM 7 DATA.DATE, SOUR-EVEN (EVEN/PHRASE/ROLE) and citation
  // OBJE links, extra DATA.TEXT values, SOUR @VOID@ and citations on notes are
  // deliberately not stored; see docs/decisions.md.
  const mapped: CitationRecord = {
    id: crypto.randomUUID(),
    sourceId,
    targetType,
    targetId,
    page: citation.page?.payload,
    text: (citation.data?.texts ?? []).find((text) => text.payload !== '')?.payload,
    quality: mapCitationQuality(citation.quality, ctx),
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  };
  ctx.citations.push(mapped);
  importNotes(citation.notes, 'citation', mapped.id, ctx);
}

function importCitations(
  citations: SourceCitation[] | undefined,
  targetType: string,
  targetId: string,
  ctx: ImportContext,
): void {
  for (const citation of citations ?? []) {
    importCitation(citation, targetType, targetId, ctx);
  }
}

function importNotes(
  structures: NoteStructure[] | undefined,
  targetType: string,
  targetId: string,
  ctx: ImportContext,
): void {
  const copied = new Set<string>();
  for (const structure of structures ?? []) {
    if ('note' in structure) {
      const shared = ctx.noteTexts.get(structure.note);
      if (shared === undefined) {
        continue;
      }
      // A repeated reference to the same shared note on the same target is
      // one annotation: GEDCOM dedupes the pointer, Dóru dedupes the copy.
      if (copied.has(structure.note)) {
        continue;
      }
      if (shared.text.trim() === '') {
        ctx.dropped += 1;
        continue;
      }
      copied.add(structure.note);
      ctx.notes.push({
        id: crypto.randomUUID(),
        text: shared.text,
        targetType,
        targetId,
        createdAt: shared.createdAt,
        updatedAt: shared.updatedAt,
      });
      continue;
    }
    if (structure.payload.trim() === '') {
      ctx.dropped += 1;
      continue;
    }
    ctx.notes.push({
      id: crypto.randomUUID(),
      text: structure.payload,
      targetType,
      targetId,
      createdAt: ctx.importedAt,
      updatedAt: ctx.importedAt,
    });
  }
}

/** The key of the simplified citation the tree stores (see importCitation). */
function citationDedupeKey(citation: SourceCitation, ctx: ImportContext): string {
  const text = (citation.data?.texts ?? []).find((entry) => entry.payload !== '')?.payload ?? '';
  // The tree keeps the citation's notes too, so citations that differ only in
  // their notes are distinct and must not be collapsed. Mirror importNotes:
  // a repeated reference to the same shared note is one stored note, and an
  // unresolved shared note is skipped.
  const notes: string[] = [];
  const copied = new Set<string>();
  for (const note of citation.notes ?? []) {
    if ('note' in note) {
      if (copied.has(note.note)) {
        continue;
      }
      copied.add(note.note);
      const shared = ctx.noteTexts.get(note.note);
      if (shared !== undefined) {
        notes.push(shared.text);
      }
      continue;
    }
    notes.push(note.payload);
  }
  return JSON.stringify([
    citation.source,
    citation.page?.payload ?? '',
    text,
    mapCitationQuality(citation.quality) ?? '',
    notes,
  ]);
}

/** Imports citations onto a place, skipping the ones already attached to it. */
function importPlaceCitations(targetId: string, citations: SourceCitation[] | undefined, ctx: ImportContext): void {
  if (citations === undefined || citations.length === 0) {
    return;
  }
  let keys = ctx.placeCitationKeys.get(targetId);
  if (keys === undefined) {
    keys = new Set();
    ctx.placeCitationKeys.set(targetId, keys);
  }
  for (const citation of citations) {
    const key = citationDedupeKey(citation, ctx);
    if (keys.has(key)) {
      continue;
    }
    keys.add(key);
    importCitations([citation], 'place', targetId, ctx);
  }
}

/** The text of a note structure, resolving shared notes. */
function noteText(structure: NoteStructure, ctx: ImportContext): string | undefined {
  if ('note' in structure) {
    return ctx.noteTexts.get(structure.note)?.text;
  }
  return structure.payload;
}

/** Imports notes onto a place, skipping duplicated text. */
function importPlaceNotes(targetId: string, notes: NoteStructure[] | undefined, ctx: ImportContext): void {
  if (notes === undefined || notes.length === 0) {
    return;
  }
  let existing = ctx.placeNoteTexts.get(targetId);
  if (existing === undefined) {
    existing = new Set(
      ctx.notes.filter((note) => note.targetType === 'place' && note.targetId === targetId).map((note) => note.text),
    );
    ctx.placeNoteTexts.set(targetId, existing);
  }
  for (const structure of notes) {
    const text = noteText(structure, ctx);
    if (text === undefined || existing.has(text)) {
      continue;
    }
    existing.add(text);
    importNotes([structure], 'place', targetId, ctx);
  }
}

/**
 * The contact details of an address block. The parser canonicalizes contacts
 * that sit beside an ADDR into the address itself, so every owner that imports
 * an address must hoist these rows onto its own contact target.
 */
function addressContacts(address: AddressStructure | undefined): Array<{ kind: string; value: string }> {
  if (address === undefined) {
    return [];
  }
  return [
    ...(address.email ?? []).map((value) => ({ kind: 'email', value })),
    ...(address.phone ?? []).map((value) => ({ kind: 'phone', value })),
    ...(address.fax ?? []).map((value) => ({ kind: 'fax', value })),
    ...(address.www ?? []).map((value) => ({ kind: 'www', value })),
  ];
}

function importContacts(
  targetType: string,
  targetId: string,
  contacts: Array<{ kind: string; value: string }>,
  ctx: ImportContext,
): void {
  for (const contact of contacts) {
    if (contact.value.trim() === '') {
      ctx.dropped += 1;
      continue;
    }
    const mapped: ContactRecord = {
      id: crypto.randomUUID(),
      targetType,
      targetId,
      kind: contact.kind,
      value: contact.value,
      createdAt: ctx.importedAt,
      updatedAt: ctx.importedAt,
    };
    ctx.contacts.push(mapped);
  }
}

// ---------------------------------------------------------------------------
// Dates and places
// ---------------------------------------------------------------------------

/** True when a DATE structure carries text the wire parser could not parse. */
function dateStructureUnparsed(structure: DateStructure | undefined): boolean {
  if (structure === undefined) {
    return false;
  }
  if (structure.value === undefined) {
    return structure.phrase !== undefined && structure.phrase.trim() !== '';
  }
  return structure.value.kind === 'unknown';
}

function mapDate(structure: DateStructure | undefined, ctx?: ImportContext): DateValue | undefined {
  if (structure === undefined) {
    return undefined;
  }
  if (dateStructureUnparsed(structure)) {
    if (ctx !== undefined) {
      ctx.dropped += 1;
    }
    return undefined;
  }
  return mapDateStructure(structure.value, ctx);
}

/**
 * Maps a date bound without validating it. Used only for the split `DATE` /
 * `_DATE2` merge, where validation must run on the combined range so an
 * invalid endpoint cannot look like a missing endpoint and leave the start
 * as an exact date.
 */
function mapDateUnchecked(structure?: DateStructure): DateValue | undefined {
  return structure?.value === undefined ? undefined : mapDateValue(structure.value);
}

/** BCE and other epoch markers are not represented in the tree model. */
function fieldsHaveEpoch(fields: DateFields | undefined): boolean {
  return fields?.epoch !== undefined;
}

function valueHasEpoch(value: GedcomDateValue): boolean {
  switch (value.kind) {
    case 'date':
      return fieldsHaveEpoch(value);
    case 'range':
      return fieldsHaveEpoch(value.start) || fieldsHaveEpoch(value.end);
    case 'bound':
    case 'approx':
      return fieldsHaveEpoch(value.date);
    case 'period':
      return fieldsHaveEpoch(value.from) || fieldsHaveEpoch(value.to);
    case 'unknown':
      return false;
  }
}

function dateStructureHasEpoch(structure: DateStructure | undefined): boolean {
  return structure?.value !== undefined && valueHasEpoch(structure.value);
}

/**
 * Maps one DATE value. An empty value — no component and no end — is not a
 * value worth a row and is dropped, as is a date with any epoch marker:
 * stripping the marker would turn a BCE year into a CE year. GEDCOM phrase
 * text (PHRASE, INT, dual years) is deliberately not part of the tree model.
 */
function checkedDate(value: DateValue | undefined, ctx?: ImportContext): DateValue | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (validateDateValue(value) === undefined) {
    return value;
  }
  if (ctx !== undefined && (value.component !== undefined || value.end !== undefined)) {
    ctx.dropped += 1;
  }
  return undefined;
}

function mapDateStructure(value: GedcomDateValue | undefined, ctx?: ImportContext): DateValue | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (valueHasEpoch(value)) {
    if (ctx !== undefined) {
      ctx.dropped += 1;
    }
    return undefined;
  }
  const date = checkedDate(mapDateValue(value), ctx);
  if (date === undefined || (date.component === undefined && date.end === undefined)) {
    return undefined;
  }
  return date;
}

function mapDatePeriod(structure: DatePeriodStructure | undefined, ctx?: ImportContext): DateValue | undefined {
  if (structure === undefined) {
    return undefined;
  }
  const value = structure.value;
  if (value === undefined) {
    if (ctx !== undefined && structure.phrase !== undefined && structure.phrase.trim() !== '') {
      ctx.dropped += 1;
    }
    return undefined;
  }
  if (fieldsHaveEpoch(value.from) || fieldsHaveEpoch(value.to)) {
    if (ctx !== undefined) {
      ctx.dropped += 1;
    }
    return undefined;
  }
  const component = value.from ? mapDateFields(value.from) : undefined;
  const end = value.to ? mapDateFields(value.to) : undefined;
  if (component === undefined && end === undefined) {
    return undefined;
  }
  const calendar = calendarOfBounds(value.from, value.to).calendar;
  return checkedDate(
    {
      kind: 'period',
      ...(calendar !== undefined ? { calendar } : {}),
      ...(component !== undefined ? { component } : {}),
      ...(end !== undefined ? { end } : {}),
    },
    ctx,
  );
}

function mapDateExact(structure: DateExactStructure | undefined): DateValue | undefined {
  if (structure === undefined || structure.value.epoch !== undefined) {
    return undefined;
  }
  const fields: DateFields = {
    ...(structure.value.year !== undefined ? { year: structure.value.year } : {}),
    ...(structure.value.month !== undefined ? { month: structure.value.month } : {}),
    ...(structure.value.day !== undefined ? { day: structure.value.day } : {}),
  };
  const component = mapDateFields(fields);
  return component === undefined ? undefined : checkedDate({ kind: 'exact', component });
}

function mapDateValue(value: GedcomDateValue): DateValue | undefined {
  switch (value.kind) {
    case 'date': {
      const calendar = mapCalendarOf(value);
      const component = mapDateFields(value);
      return {
        kind: 'exact',
        ...(calendar !== undefined ? { calendar } : {}),
        ...(component !== undefined ? { component } : {}),
      };
    }
    case 'range': {
      const calendar = calendarOfBounds(value.start, value.end).calendar;
      const component = mapDateFields(value.start);
      const end = mapDateFields(value.end);
      return {
        kind: 'range',
        ...(calendar !== undefined ? { calendar } : {}),
        ...(component !== undefined ? { component } : {}),
        ...(end !== undefined ? { end } : {}),
      };
    }
    case 'bound': {
      const calendar = mapCalendarOf(value.date);
      const component = mapDateFields(value.date);
      return {
        kind: value.modifier === 'BEF' ? 'before' : 'after',
        ...(calendar !== undefined ? { calendar } : {}),
        ...(component !== undefined ? { component } : {}),
      };
    }
    case 'approx': {
      const calendar = mapCalendarOf(value.date);
      const component = mapDateFields(value.date);
      return {
        kind: value.modifier === 'ABT' ? 'about' : value.modifier === 'CAL' ? 'calculated' : 'estimated',
        ...(calendar !== undefined ? { calendar } : {}),
        ...(component !== undefined ? { component } : {}),
      };
    }
    case 'period': {
      const calendar = calendarOfBounds(value.from, value.to).calendar;
      const component = value.from ? mapDateFields(value.from) : undefined;
      const end = value.to ? mapDateFields(value.to) : undefined;
      return {
        kind: 'period',
        ...(calendar !== undefined ? { calendar } : {}),
        ...(component !== undefined ? { component } : {}),
        ...(end !== undefined ? { end } : {}),
      };
    }
    case 'unknown':
      return undefined;
  }
}

/** The calendar of one GEDCOM date bound, normalized to the date's calendar. */
function mapCalendarOf(fields: DateFields | undefined): string | undefined {
  return fields?.calendar ? mapCalendar(fields.calendar) : undefined;
}

interface CalendarChoice {
  declared: boolean;
  calendar?: string | undefined;
}

/**
 * Whether one bound explicitly named a calendar. The parser fills omitted
 * calendars with GREGORIAN, so `isCalendarExplicit` is what distinguishes an
 * explicit GREGORIAN bound from the default.
 */
function calendarOfFields(fields: DateFields | undefined): CalendarChoice {
  if (!isCalendarExplicit(fields)) {
    return { declared: false };
  }
  const calendar = mapCalendarOf(fields);
  return calendar === undefined ? { declared: true } : { declared: true, calendar };
}

/** The first bound that explicitly declared a calendar wins, even when it is Gregorian. */
function calendarOfBounds(start: DateFields | undefined, end: DateFields | undefined): CalendarChoice {
  const startChoice = calendarOfFields(start);
  return startChoice.declared ? startChoice : calendarOfFields(end);
}

/** The calendar declaration of a DateStructure value. */
function calendarOfStructure(structure: DateStructure | undefined): CalendarChoice {
  const value = structure?.value;
  if (value === undefined) {
    return { declared: false };
  }
  switch (value.kind) {
    case 'date':
      return calendarOfFields(value);
    case 'bound':
    case 'approx':
      return calendarOfFields(value.date);
    case 'range':
      return calendarOfBounds(value.start, value.end);
    case 'period':
      return calendarOfBounds(value.from, value.to);
    default:
      return { declared: false };
  }
}

/** The calendar hint for two split `_DATE2`/`_PERIOD` bounds. */
function calendarHintOfStructures(start: DateStructure | undefined, end: DateStructure | undefined): CalendarChoice {
  const startChoice = calendarOfStructure(start);
  return startChoice.declared ? startChoice : calendarOfStructure(end);
}

function mapDateFields(fields: DateFields): DateComponent | undefined {
  const component: DateComponent = {
    year: fields.year,
    month: fields.month,
    day: fields.day,
  };
  return component.year !== undefined || component.month !== undefined || component.day !== undefined
    ? component
    : undefined;
}

/** The tree's canonical calendar names; extension calendars stay verbatim. */
function mapCalendar(calendar: Calendar): string | undefined {
  switch (calendar) {
    case 'GREGORIAN':
      return undefined;
    case 'JULIAN':
      return 'julian';
    case 'FRENCH_R':
      return 'french_republican';
    case 'HEBREW':
      return 'hebrew';
    default:
      return calendar;
  }
}

const GREGORIAN_MONTH_NUMBERS: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

function mapPlaceText(place: PlaceStructure | undefined): string | undefined {
  if (!place || place.payload.length === 0) {
    return undefined;
  }
  const text = place.payload.join(', ');
  return text.trim() === '' ? undefined : text;
}

type CoordinateAxis = 'latitude' | 'longitude';

interface CoordinateValue {
  direction: string;
  degrees: number;
}

interface MapCoordinates {
  latitude?: CoordinateValue | undefined;
  longitude?: CoordinateValue | undefined;
}

/** Signed coordinate from a GEDCOM MAP direction; invalid values are dropped. */
function mapCoordinate(value: CoordinateValue | undefined, axis: CoordinateAxis): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value.degrees !== 'number' || !Number.isFinite(value.degrees)) {
    return undefined;
  }
  const direction = value.direction.trim().toUpperCase();
  const negativeDirection = axis === 'latitude' ? 'S' : 'W';
  const positiveDirection = axis === 'latitude' ? 'N' : 'E';
  if (direction !== negativeDirection && direction !== positiveDirection) {
    return undefined;
  }
  const signed = direction === negativeDirection ? -value.degrees : value.degrees;
  const max = axis === 'latitude' ? 90 : 180;
  return signed < -max || signed > max ? undefined : signed;
}

/**
 * Accumulates one coordinate fragment per place in memory; a complete valid
 * pair replaces a partial pair, otherwise the first valid value of each axis
 * wins. Nothing partial is emitted to the facade.
 */
function mergeCoordinates(placeId: string, map: MapCoordinates | undefined, ctx: ImportContext): void {
  if (map === undefined) {
    return;
  }
  const latitude = mapCoordinate(map.latitude, 'latitude');
  const longitude = mapCoordinate(map.longitude, 'longitude');
  if (
    (map.latitude !== undefined && latitude === undefined) ||
    (map.longitude !== undefined && longitude === undefined)
  ) {
    ctx.invalidPlaceCoordinates.add(placeId);
  }
  if (latitude === undefined && longitude === undefined) {
    return;
  }
  const current = ctx.placeCoordinates.get(placeId) ?? {};
  if (current.latitude !== undefined && current.longitude !== undefined) {
    return;
  }
  const complete = latitude !== undefined && longitude !== undefined;
  const nextLatitude = complete ? latitude : (current.latitude ?? latitude);
  const nextLongitude = complete ? longitude : (current.longitude ?? longitude);
  ctx.placeCoordinates.set(placeId, {
    ...(nextLatitude !== undefined ? { latitude: nextLatitude } : {}),
    ...(nextLongitude !== undefined ? { longitude: nextLongitude } : {}),
  });
}

/** Emits only complete valid coordinate pairs into the place records. */
function finalizePlaceCoordinates(ctx: ImportContext): void {
  for (const place of ctx.places) {
    const accumulated = ctx.placeCoordinates.get(place.id);
    const hadInvalid = ctx.invalidPlaceCoordinates.has(place.id);
    if (
      accumulated?.latitude !== undefined &&
      accumulated.longitude !== undefined &&
      placeCoordinatesIssue(accumulated.latitude, accumulated.longitude) === undefined
    ) {
      place.latitude = accumulated.latitude;
      place.longitude = accumulated.longitude;
      if (hadInvalid) {
        ctx.dropped += 1;
      }
      continue;
    }
    if (hadInvalid || accumulated !== undefined) {
      ctx.dropped += 1;
    }
  }
}

/**
 * Imports the global OBJE records before any link references them. GEDCOM
 * allows several FILE rows on one record; Dóru has one file per card, so each
 * usable FILE becomes its own media record with a copy of the record metadata
 * and attachments. The record xref is only a transient key for resolving
 * links; it is not stored.
 */
function importMediaRecords(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (record.tag !== 'OBJE') {
      continue;
    }
    const files = record.files.filter((file) => file.payload !== '');
    if (files.length === 0) {
      // A record with only FORM/BLOB (or an empty FILE) has no path to
      // store; registering its xref would make later OBJE links point at a
      // media row that does not exist and fail the import on the FK.
      ctx.dropped += 1;
      continue;
    }
    for (const file of files) {
      const preparedPath = ctx.mediaPaths.get(file.payload);
      if (ctx.requirePreparedMedia && preparedPath === undefined) {
        ctx.dropped += 1;
        continue;
      }
      const mediaPath = preparedPath ?? file.payload;
      // Unresolvable local files are not a valid stored media path; external
      // URLs remain valid external references.
      if (!isProjectMediaPath(mediaPath) && !isExternalMediaPath(mediaPath)) {
        ctx.dropped += 1;
        continue;
      }
      const id = crypto.randomUUID();
      const title =
        [file.title, record.title].find((value) => value !== undefined && value !== '') ??
        mediaTitleFromPath(file.payload);
      const date = record.date !== undefined ? mapDate(record.date, ctx) : undefined;
      const mediaRecord: MediaRecord = {
        id,
        ...(title !== undefined ? { title } : {}),
        path: mediaPath,
        ...(date !== undefined ? { date } : {}),
        ...importedRecordTimes(record, ctx),
        links: [],
      };
      ctx.media.push(mediaRecord);
      ctx.mediaById.set(id, mediaRecord);
      ctx.mediaCreated += 1;
      importCitations(record.citations, 'media', id, ctx);
      importNotes(record.notes, 'media', id, ctx);
      if (record.xref !== undefined) {
        const ids = ctx.mediaIds.get(record.xref) ?? [];
        ids.push({ id, image: isImagePath(mediaPath) || isRemoteImagePath(mediaPath) });
        ctx.mediaIds.set(record.xref, ids);
      }
    }
  }
}

/** Imports every citation queued before the SOUR records had ids. */
function flushPendingCitations(ctx: ImportContext): void {
  const pending = ctx.pendingCitations;
  ctx.pendingCitations = [];
  for (const entry of pending) {
    importCitation(entry.citation, entry.targetType, entry.targetId, ctx);
  }
}

/** Imports OBJE links under a structure into the media_link records. */
function importMediaLinks(
  links:
    | Array<{
        object: string;
        crop?: { top?: number; left?: number; height?: number; width?: number } | undefined;
        primary?: boolean | undefined;
        excludeFromDiagrams?: boolean | undefined;
      }>
    | undefined,
  targetType: string,
  targetId: string,
  ctx: ImportContext,
): void {
  if (links === undefined || links.length === 0) {
    return;
  }
  // One media card is linked at most once to a target; repeated OBJE
  // pointers to the same card collapse to the first link.
  const targetKey = `${targetType}\u0000${targetId}`;
  let linked = ctx.mediaLinkTargets.get(targetKey);
  if (linked === undefined) {
    linked = new Set();
    ctx.mediaLinkTargets.set(targetKey, linked);
  }
  for (const link of links) {
    const mediaCards = ctx.mediaIds.get(link.object) ?? [];
    if (mediaCards.length === 0) {
      ctx.dropped += 1;
      continue;
    }
    // GEDCOM CROP is a link-level field that applies to the first FILE with
    // a defined pixel unit. A Dóru card is one file, so give it to the
    // first image card of a split record.
    const cropCardId = mediaCards.find((card) => card.image)?.id;
    for (const card of mediaCards) {
      if (linked.has(card.id)) {
        continue;
      }
      linked.add(card.id);
      const mediaRecord = ctx.mediaById.get(card.id);
      if (mediaRecord === undefined) {
        continue;
      }
      const linkRecord: MediaLinkRecord = {
        id: crypto.randomUUID(),
        mediaId: card.id,
        targetType,
        targetId,
        ...(card.id === cropCardId && link.crop !== undefined ? { crop: link.crop } : {}),
        // The UI no longer stores the exclusion flag, so an excluded link is
        // imported as a regular one; the repository still guarantees the
        // target's primary link when none carries the flag.
        ...(link.primary === true && link.excludeFromDiagrams !== true ? { primary: true } : {}),
        createdAt: ctx.importedAt,
        updatedAt: ctx.importedAt,
      };
      mediaRecord.links = [...(mediaRecord.links ?? []), linkRecord];
    }
  }
}

/** Imports the shared place cards (`_LOC`/`_PLAC`) before anything references them. */
function importPlaceRecords(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (!isPlaceRecord(record)) {
      continue;
    }
    // A place-card FORM may be the vendor's full hierarchical spelling; keep
    // it when it has more components than the short NAME so jurisdictions are
    // not lost. A FORM with the same component count is our own label list
    // (`Place, Country`), not a place text.
    const shortName = record.payload !== '' ? record.payload : (record.names?.[0]?.name ?? '');
    const form = record.form?.trim() ?? '';
    const placeText =
      form !== '' && (shortName === '' || form.split(',').length > shortName.split(',').length) ? form : shortName;
    if (placeText.trim() === '') {
      // A nameless card has no place to attach; a _LOC pointer to it falls
      // back to the event payload instead of creating an empty place row.
      ctx.dropped += 1;
      continue;
    }
    const id = crypto.randomUUID();
    if (record.xref !== undefined) {
      ctx.placeCardIds.set(record.xref, id);
    }
    // Both spellings remain matchable by name for events without a _LOC pointer.
    for (const name of new Set([placeText, shortName])) {
      if (name !== '' && !ctx.placeIds.has(name)) {
        ctx.placeIds.set(name, id);
      }
    }
    const placeRecord: PlaceRecord = {
      id,
      place: placeText,
      ...importedRecordTimes(record, ctx),
    };
    ctx.places.push(placeRecord);
    ctx.placeById.set(id, placeRecord);
    mergeCoordinates(id, record.map, ctx);
    ctx.placesCreated += 1;
    importPlaceCitations(id, record.citations, ctx);
    importPlaceNotes(id, record.notes, ctx);
    importMediaLinks(record.media, 'place', id, ctx);
  }
}

/** Merges the event-level place data into the shared row. */
function mergePlaceData(placeId: string, place: PlaceStructure, ctx: ImportContext): void {
  mergeCoordinates(placeId, place.map, ctx);
  importPlaceCitations(placeId, place.citations, ctx);
  importPlaceNotes(placeId, place.notes, ctx);
}

/**
 * Creates (or reuses, by joined name) the place row for a GEDCOM place
 * structure. The full payload is stored as one string; the structured
 * municipality/county/state/country fields are left empty.
 */
function importPlace(place: PlaceStructure, ctx: ImportContext): string | undefined {
  const joined = mapPlaceText(place);
  const cardId = place.location !== undefined ? ctx.placeCardIds.get(place.location) : undefined;
  if (cardId !== undefined) {
    // The shared card is authoritative; its FORM (when present) already
    // supplied the detailed place text. Do not overwrite it with the event
    // payload, which may be a shorter or longer local spelling. Coordinates
    // and attachments the card lacks still come from the event.
    mergePlaceData(cardId, place, ctx);
    // Keep the event spelling matchable by later events without a _LOC
    // pointer, so they reuse the card instead of creating a duplicate row.
    if (joined !== undefined && !ctx.placeIds.has(joined)) {
      ctx.placeIds.set(joined, cardId);
    }
    return cardId;
  }
  if (joined === undefined) {
    ctx.dropped += 1;
    return undefined;
  }
  const existing = ctx.placeIds.get(joined);
  if (existing !== undefined) {
    mergePlaceData(existing, place, ctx);
    return existing;
  }
  const id = crypto.randomUUID();
  const placeRecord: PlaceRecord = {
    id,
    place: joined,
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  };
  ctx.places.push(placeRecord);
  ctx.placeById.set(id, placeRecord);
  mergeCoordinates(id, place.map, ctx);
  ctx.placesCreated += 1;
  importPlaceCitations(id, place.citations, ctx);
  importPlaceNotes(id, place.notes, ctx);
  if (!ctx.placeIds.has(joined)) {
    ctx.placeIds.set(joined, id);
  }
  return id;
}
