import { ADOPTION_PHRASE_TAG } from '../gedcomPhraseMarker';
import type {
  Calendar,
  DateFields,
  DateValue as GedcomDateValue,
  ExtensionStructure,
  PersonalName,
} from '@doru/gedcom';
import type {
  AddressStructure,
  AgeStructure,
  ChangeDate,
  CreationDate,
  DateExactStructure,
  DatePeriodStructure,
  DateStructure,
  EventDetail,
  FactFlag as GedcomFactFlag,
  FamilyRecord as GedcomFamilyRecord,
  GedcomDataset,
  GedcomRecord,
  IndividualRecord as GedcomIndividualRecord,
  MultimediaLink,
  NoteStructure,
  PersonalNamePieces,
  PersonalNameStructure,
  PlaceStructure,
  SourceCitation,
  SortDateStructure,
  SourceRecord as GedcomSourceRecord,
  TimeValue as GedcomTimeValue,
  TitleRecord as GedcomTitleRecord,
} from '@doru/gedcom';
import { isFamilyRecord, isIndividualRecord, isPlaceRecord } from '@doru/gedcom';
import { isCalendarExplicit } from '@doru/gedcom';
import type {
  OccurrenceRecord as GedcomOccurrenceRecord,
  TodoRecord as GedcomTodoRecord,
  TodoStructure,
} from '@doru/gedcom';
import type { TreeRepository } from '../db/repository';
import { isAttachmentTargetAllowed } from '../model/targetPolicy';
import {
  isImagePath,
  mediaTitleFromPath,
  mergeDateBounds,
  normalizeTaskPriority,
  normalizeTaskStatus,
} from '../model/types';
import { detectParentCycles } from '../validate/validator';
import type {
  AssociationRecord,
  CitationRecord,
  ContactRecord,
  DateComponent,
  DateValue,
  FactFlag,
  FactRecord,
  FamilyChildLink,
  FamilyPartnerLink,
  NamePart,
  PersonName,
  PlaceName,
  PlaceRecord,
  Sex,
  TaskRecord,
} from '../model/types';

/**
 * GEDCOM dataset → tree mapping. The GEDCOM object model is the subject
 * source; the tree model is Dóru's own. This module is the single place
 * where the two meet, so every projection decision (calendars, name pieces,
 * citations, …) lives here and nowhere else.
 *
 * Deliberately not imported:
 * - media bytes are not read here: the host prepares project-relative paths
 *   (GEDZIP bytes, resolvable FILE paths) and passes them as `mediaPaths`;
 *   unresolved paths stay external references.
 * - the evidence/research records (`_EVID`, `_RDOC`, `_RACT`), the
 *   MagiKey census record (`_CENR`), the Legacy custom event definitions
 *   (`_EVENT_DEFN`), the organisational tag records (`_TAG`) and the LDS
 *   ordinance structures (BAPL/CONL/ENDL/INIL/SLGC/SLGS): the parser keeps
 *   them, but the tree has no such layers — they are counted as dropped.
 *   Census data from real files arrives as CENS facts on persons.
 * - vendor-only structures (§3.2 of the schema plan): GenoPro entity
 *   records, MyHeritage tree tags, published sites, groups, USM types,
 *   vendor IDs (FamilySearch/MyHeritage/Ancestry), raw extension records,
 *   `_ALIA` duplicate-candidate records (they carry a single person pointer
 *   and have no second-person slot in our model).
 * - the 5.5.1-only `RFN`/`AFN` person identifiers, `RIN`, `UID`, `EXID`,
 *   `REFN` and every vendor identifier: the parser keeps them, the tree
 *   stores no GEDCOM identifiers at all.
 * - source citations on notes (`NOTE.SOUR`/`SNOTE.SOUR`): a note is not an
 *   attachment target in the tree.
 *
 * Record timestamps are the exception to the "wire metadata is dropped" rule:
 * structured `CREA`/`CHAN` and the known vendor `_CREAT`/`_CREA`/`_CRE`/`_UPD`
 * spellings fill the root's `createdAt`/`updatedAt` when they carry a complete
 * exact date. Typed fields win; the same tags left in generic extensions are
 * read as a fallback. The values stay Dóru-local and are never written back.
 * Whole dropped vendor record types are counted into `droppedStructures`;
 * HEAD/SUBN, SCHMA and raw extension/unknown structures are wire metadata
 * and are not counted.
 */

export interface GedcomImportResult {
  importedPersons: number;
  importedFamilies: number;
  importedSources: number;
  importedPlaces: number;
  importedMedia: number;
  totalPersons: number;
  /**
   * Whole vendor record families that were deliberately not imported.
   * HEAD/SUBN, SCHMA and raw extension/unknown structures are wire metadata
   * and are not counted.
   */
  droppedStructures: number;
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

interface ImportContext {
  repo: TreeRepository;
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
  submitterIds: Map<string, string>;
  /** Vendor Ancestris/TMG TITL records, keyed by xref; flattened into sources. */
  vendorTitles: Map<string, GedcomTitleRecord>;
  /** Individual xref → display name, for TITL.AUTH pointer authors. */
  individualNames: Map<string, string>;
  noteTexts: Map<string, ImportedSharedNote>;
  /** Dedupe of places by their joined name within this import. */
  placeIds: Map<string, string>;
  /** Place-card xref → place id. */
  placeCardIds: Map<string, string>;
  /** Place id → parent links resolved after all cards are imported. */
  placeParents: Map<string, Array<{ parentXref: string; type?: string | undefined; date?: DateValue | undefined }>>;
  /** Media record xref → the one or more cards split from that record. */
  mediaIds: Map<string, ImportedMediaCard[]>;
  /** Number of media cards created (after multi-FILE splitting). */
  mediaCreated: number;
  /** Original GEDCOM FILE path → project-relative path prepared by the host. */
  mediaPaths: ReadonlyMap<string, string>;
  /** Skip media cards whose FILE payload the host did not prepare. */
  requirePreparedMedia: boolean;
  /** Person xref → the dates carried by their FAMS links, keyed by family xref. */
  spouseLinkDates: Map<string, Map<string, DateStructure | undefined>>;
  /** Person xref → the notes carried by their FAMS links, keyed by family xref. */
  spouseLinkNotes: Map<string, Map<string, NoteStructure[] | undefined>>;
  /** Event-family links held until the family xrefs have ids. */
  pendingFactFamilies: Array<{
    factId: string;
    familyXref: string;
    adoptedBy?: 'HUSB' | 'WIFE' | 'BOTH' | undefined;
    phrase?: string | undefined;
    position: number;
  }>;
  /** Families imported with only a WIFE slot (the exporter moves them to HUSB). */
  singleWifeFamilies: Set<string>;
  /** `personXref\0familyXref` pairs already linked through a CHIL row. */
  linkedChildPairs: Set<string>;
  /** Person xref → family xref → the FAMC link details (pedigree, status, relations). */
  childLinkDetails: Map<
    string,
    Map<
      string,
      {
        pedigree?: string | undefined;
        pedigreePhrase?: string | undefined;
        status?: string | undefined;
        statusPhrase?: string | undefined;
        fatherRelation?: string | undefined;
        motherRelation?: string | undefined;
        notes?: NoteStructure[] | undefined;
      }
    >
  >;
  dropped: number;
}

/**
 * Writes the dataset into the repository in one transaction. Record ids are
 * fresh UUIDs; GEDCOM cross-references are transient import keys used only to
 * resolve pointers.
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
  repo: TreeRepository,
  mediaPaths: ReadonlyMap<string, string> = new Map(),
  options: GedcomImportOptions = {},
): GedcomImportResult {
  const ctx: ImportContext = {
    repo,
    importedAt: Date.now(),
    personIds: new Map(),
    familyIds: new Map(),
    sourceIds: new Map(),
    sourceIdsReady: false,
    pendingCitations: [],
    repositoryIds: new Map(),
    submitterIds: new Map(),
    vendorTitles: new Map(),
    individualNames: new Map(),
    noteTexts: new Map(),
    placeIds: new Map(),
    placeCardIds: new Map(),
    placeParents: new Map(),
    mediaIds: new Map(),
    mediaCreated: 0,
    mediaPaths,
    requirePreparedMedia: options.requirePreparedMedia === true,
    spouseLinkDates: new Map(),
    spouseLinkNotes: new Map(),
    pendingFactFamilies: [],
    singleWifeFamilies: new Set(),
    linkedChildPairs: new Set(),
    childLinkDetails: new Map(),
    dropped: 0,
  };

  let importedPersons = 0;
  let importedFamilies = 0;
  let importedSources = 0;
  repo.transaction(() => {
    importSharedNotes(dataset.records, ctx);
    collectIndividualNames(dataset.records, ctx);
    collectVendorTitles(dataset.records, ctx);
    importRepositories(dataset.records, ctx);
    // Media records come first: submitter media links resolve their xrefs
    // through ctx.mediaIds.
    importMediaRecords(dataset.records, ctx);
    importSubmitters(dataset.records, ctx);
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
    linkPlaceHierarchy(ctx);
    importResearchRecords(dataset.records, ctx);
    const cycles = detectParentCycles(repo.toTreeDocument());
    if (cycles.length > 0) {
      throw new Error(`GEDCOM import contains a parent cycle: ${cycles[0]?.message ?? 'unknown cycle'}`);
    }
  });
  return {
    importedPersons,
    importedFamilies,
    importedSources,
    importedPlaces: ctx.placeIds.size,
    importedMedia: ctx.mediaCreated,
    totalPersons: repo.countPersons(),
    droppedStructures: ctx.dropped,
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
      submitters?: string[];
      creationDate?: CreationDate;
      changeDate?: ChangeDate;
      extensions?: ExtensionStructure[];
    };
    const id = crypto.randomUUID();
    if (repository.xref !== undefined) {
      ctx.repositoryIds.set(repository.xref, id);
    }
    let addressId: string | undefined;
    if (repository.address) {
      addressId = importAddress(repository.address, ctx);
    }
    ctx.repo.insertRepository({
      id,
      name: repository.name,
      addressId,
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
    importSubmitterLinks(repository.submitters, 'repository', id, ctx);
  }
}

function importSubmitters(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (record.tag !== 'SUBM') {
      continue;
    }
    const submitter = record as unknown as {
      xref?: string;
      name: string;
      address?: AddressStructure;
      languages?: string[];
      automatedRecordId?: string;
      notes?: NoteStructure[];
      phone?: string[];
      email?: string[];
      fax?: string[];
      www?: string[];
      skypeId?: string;
      jabberId?: string;
      media?: MultimediaLink[];
      submitters?: string[];
      creationDate?: CreationDate;
      changeDate?: ChangeDate;
      extensions?: ExtensionStructure[];
    };
    const id = crypto.randomUUID();
    if (submitter.xref !== undefined) {
      ctx.submitterIds.set(submitter.xref, id);
    }
    let addressId: string | undefined;
    if (submitter.address) {
      addressId = importAddress(submitter.address, ctx);
    }
    ctx.repo.insertSubmitter({
      id,
      name: submitter.name,
      addressId,
      languages: submitter.languages,
      ...importedRecordTimes(submitter, ctx),
    });
    importNotes(submitter.notes, 'submitter', id, ctx);
    importMediaLinks(submitter.media, 'submitter', id, ctx);
    importContacts(
      'submitter',
      id,
      [
        ...(submitter.email ?? []).map((value) => ({ kind: 'email', value })),
        ...(submitter.phone ?? []).map((value) => ({ kind: 'phone', value })),
        ...(submitter.fax ?? []).map((value) => ({ kind: 'fax', value })),
        ...(submitter.www ?? []).map((value) => ({ kind: 'www', value })),
        ...(submitter.skypeId !== undefined ? [{ kind: 'skype', value: submitter.skypeId }] : []),
        ...(submitter.jabberId !== undefined ? [{ kind: 'jabber', value: submitter.jabberId }] : []),
        ...addressContacts(submitter.address),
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
      const display = displayPersonName(name.payload, name.pieces);
      if (display !== '') {
        ctx.individualNames.set(record.xref, display);
      }
    }
  }
}

function displayPersonName(name: PersonalName | undefined, pieces: PersonalNamePieces | undefined): string {
  const prefix = pieces?.namePrefixes?.join(' ') ?? '';
  const given = pieces?.givenNames?.join(' ') || name?.given || '';
  const surnamePrefix = pieces?.surnamePrefixes?.join(' ') ?? '';
  const structuredSurname = pieces?.surnames?.join(' ') ?? '';
  let surname: string;
  if (structuredSurname !== '') {
    surname = [surnamePrefix, structuredSurname].filter((part) => part !== '').join(' ');
  } else if (surnamePrefix !== '') {
    const fallback = name?.surname ?? '';
    surname =
      fallback === surnamePrefix || fallback.startsWith(`${surnamePrefix} `)
        ? fallback
        : [surnamePrefix, fallback].filter((part) => part !== '').join(' ');
  } else {
    surname = name?.surname ?? '';
  }
  const suffix = pieces?.nameSuffixes?.join(' ') || name?.suffix || '';
  return [prefix, given, surname, suffix]
    .filter((part) => part !== '')
    .join(' ')
    .trim();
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

/** True when an ADDR block carries address data rather than only contacts. */
function addressStructureHasData(address: AddressStructure): boolean {
  return (
    [
      address.payload,
      address.line1,
      address.line2,
      address.line3,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ].some((value) => value !== undefined && value.trim() !== '') || (address.notes?.length ?? 0) > 0
  );
}

/**
 * GEDCOM 7 keeps the full address in the ADDR payload; the ADR1-3 copies are
 * deprecated. Store the payload as the address and never keep the line copies
 * beside it: when the payload exists it wins, and a legacy structured-only
 * address (5.5.5, or ADR without a payload) is folded into the text.
 */
function importAddress(address: AddressStructure, ctx: ImportContext): string {
  const id = crypto.randomUUID();
  const payload = address.payload?.trim() === '' ? undefined : address.payload;
  const legacyLines = [address.line1, address.line2, address.line3].filter(
    (line): line is string => line !== undefined && line.trim() !== '',
  );
  const text = (payload ?? legacyLines.join('\n')).replace(/\r\n?/g, '\n').trim();
  ctx.repo.insertAddress({
    id,
    ...(text !== '' ? { address: text } : {}),
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  });
  importNotes(address.notes, 'address', id, ctx);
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
    ctx.repo.insertSource({
      id,
      title: firstText(source.title, vendor?.payload),
      abbreviation: firstText(source.abbreviation, vendor?.abbreviation),
      author: firstText(source.author, vendorAuthor),
      publication: firstText(source.publication, vendor?.publisher),
      publicationDate: source.publicationDetails?.date ? mapDate(source.publicationDetails.date) : undefined,
      publicationPlace: source.publicationDetails?.place,
      agency: source.data?.agency,
      repositoryId,
      text,
      ...times,
    });
    // SOUR.DATA.NOTE annotates the source content; Dóru keeps it as an ordinary
    // source note, together with the record-level SOUR.NOTE structures.
    importNotes([...(source.data?.notes ?? []), ...(source.notes ?? [])], 'source', id, ctx);
    importMediaLinks(source.media, 'source', id, ctx);
    importSubmitterLinks(source.submitters, 'source', id, ctx);
    imported += 1;
  }
  return imported;
}

// ---------------------------------------------------------------------------
// Persons
// ---------------------------------------------------------------------------

function importPerson(record: GedcomIndividualRecord, ctx: ImportContext): void {
  const id = crypto.randomUUID();
  if (record.xref !== undefined) {
    ctx.personIds.set(record.xref, id);
  }
  // FAMS dates are carried on the person side in GEDCOM; families look them
  // up when building their partner links.
  const famsDates = new Map<string, DateStructure | undefined>();
  const famsNotes = new Map<string, NoteStructure[] | undefined>();
  for (const link of record.spouseFamilies ?? []) {
    const known = famsDates.get(link.family);
    if (!famsDates.has(link.family) || (known === undefined && link.date !== undefined)) {
      famsDates.set(link.family, link.date);
    }
    if (link.notes !== undefined && link.notes.length > 0) {
      famsNotes.set(link.family, [...(famsNotes.get(link.family) ?? []), ...link.notes]);
    }
  }
  if (record.xref !== undefined) {
    ctx.spouseLinkDates.set(record.xref, famsDates);
    ctx.spouseLinkNotes.set(record.xref, famsNotes);
  }
  const famcDetails = new Map<
    string,
    {
      pedigree?: string | undefined;
      pedigreePhrase?: string | undefined;
      status?: string | undefined;
      statusPhrase?: string | undefined;
      fatherRelation?: string | undefined;
      motherRelation?: string | undefined;
      notes?: NoteStructure[] | undefined;
    }
  >();
  for (const link of record.childFamilies ?? []) {
    const previous = famcDetails.get(link.family);
    const pedigree = link.pedigree?.payload.toLowerCase();
    const status = link.status?.payload.toLowerCase();
    famcDetails.set(link.family, {
      pedigree: pedigree ?? previous?.pedigree,
      pedigreePhrase: pedigree !== undefined ? link.pedigree?.phrase : previous?.pedigreePhrase,
      status: status ?? previous?.status,
      statusPhrase: status !== undefined ? link.status?.phrase : previous?.statusPhrase,
      fatherRelation: link.fatherRelation ?? previous?.fatherRelation,
      motherRelation: link.motherRelation ?? previous?.motherRelation,
      notes: [...(previous?.notes ?? []), ...(link.notes ?? [])],
    });
  }
  if (record.xref !== undefined) {
    ctx.childLinkDetails.set(record.xref, famcDetails);
  }

  const structures = (record.names ?? []).map((structure) => ({ structure, name: mapName(structure, ctx) }));
  const names = structures.map((entry) => entry.name);
  const factStructures = [...(record.events ?? []), ...(record.attributes ?? [])];
  const facts = factStructures.map((structure) =>
    mapFact(
      {
        id: crypto.randomUUID(),
        personId: id,
        tag: structure.tag,
        type: structure.type,
        payload: structure.payload,
      },
      structure.detail,
      structure.detail?.age,
      ctx,
      structure as EventFamilyRef,
    ),
  );
  for (const nonEvent of record.nonEvents ?? []) {
    facts.push({
      id: crypto.randomUUID(),
      personId: id,
      tag: nonEvent.payload,
      negation: true,
      date: mapDatePeriod(nonEvent.date),
    });
  }
  // PAF and similar exporters put the person's postal address directly under
  // INDI. GEDCOM 7 has no such slot: the standard carrier is a RESI attribute
  // with ADDR. Preserve the vendor data as a synthetic residence fact.
  if (record.address !== undefined && addressStructureHasData(record.address)) {
    facts.push({
      id: crypto.randomUUID(),
      personId: id,
      tag: 'RESI',
      addressId: importAddress(record.address, ctx),
    });
  }
  const factChanges = factStructures.map((structure) => exactDateToTimestamp(structure.detail?.changeDate));
  ctx.repo.insertPerson({
    id,
    sex: mapSex(record.sex),
    ...(record.deceased === true
      ? { deathStatus: 'dead' as const }
      : record.deceased === false
        ? { deathStatus: 'alive' as const }
        : {}),
    ...importedRecordTimes(record, ctx, factChanges),
    names,
    facts,
  });

  for (const { structure, name } of structures) {
    importCitations(structure.citations, 'name', name.id, ctx);
    importNotes(structure.notes, 'name', name.id, ctx);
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
  record.nonEvents?.forEach((nonEvent, index) => {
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
  importSubmitterLinks(record.submitters, 'person', id, ctx);
  importSubmitterLinks(record.ancestorInterests, 'person', id, ctx, 'ancestor_interest');
  importSubmitterLinks(record.descendantInterests, 'person', id, ctx, 'descendant_interest');
  for (const structure of record.todos ?? []) {
    importGedcomTodoStructure(structure, 'person', id, ctx);
  }
  // Associations and aliases need the other persons — deferred
  // to importPersonRelations, resolved after every person and family exists.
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
      adoptedBy: structure.adoptionFamily.adoption?.payload as 'HUSB' | 'WIFE' | 'BOTH' | undefined,
      phrase: structure.adoptionFamily.adoption?.phrase ?? marker?.payload,
      position: 0,
    });
    return;
  }
  if ((structure?.tag === 'BIRT' || structure?.tag === 'CHR') && structure.familyChild !== undefined) {
    ctx.pendingFactFamilies.push({ factId, familyXref: structure.familyChild, position: 0 });
  }
}

function linkFactFamilies(ctx: ImportContext): void {
  for (const pending of ctx.pendingFactFamilies) {
    const familyId = ctx.familyIds.get(pending.familyXref);
    if (familyId === undefined) {
      continue;
    }
    const movedToHusband =
      ctx.singleWifeFamilies.has(pending.familyXref) && (pending.adoptedBy === 'WIFE' || pending.adoptedBy === 'BOTH');
    ctx.repo.insertFactEventFamilyLink(pending.factId, {
      id: crypto.randomUUID(),
      familyId,
      adoptedBy: movedToHusband ? 'HUSB' : pending.adoptedBy,
      phrase: pending.phrase,
      position: pending.position,
    });
  }
}

function mapFact(
  base: {
    id: string;
    personId?: string | undefined;
    familyId?: string | undefined;
    tag: string;
    type?: string | undefined;
    payload?: string | number | undefined;
  },
  detail: EventDetail | undefined,
  age: AgeStructure | undefined,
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
  return {
    id: base.id,
    personId: base.personId,
    familyId: base.familyId,
    tag: base.tag,
    type: base.type,
    value: base.payload === undefined || base.payload === 'Y' ? undefined : String(base.payload),
    date:
      dateStructureHasEpoch(detail?.date) || dateStructureHasEpoch(detail?.endDate)
        ? undefined
        : mergeDateBounds(
            mapDate(detail?.date),
            mapDate(detail?.endDate),
            'range',
            calendarHintOfStructures(detail?.date, detail?.endDate),
          ),
    sortDate: mapSortDate(detail?.sortDate),
    placeId: detail?.place ? importPlace(detail.place, ctx) : undefined,
    place: mapPlaceText(detail?.place),
    ...(detail?.additionalPlaces !== undefined
      ? {
          additionalPlaceIds: detail.additionalPlaces.flatMap((additional) => {
            const placeId = importPlace(additional, ctx);
            return placeId !== undefined ? [placeId] : [];
          }),
        }
      : {}),
    addressId: detail?.address ? importAddress(detail.address, ctx) : undefined,
    placePrefix: detail?.placePrefix,
    eventNumber: detail?.eventNumber,
    birthLength: detail?.birthLength,
    birthWeight: detail?.birthWeight,
    cemetery: detail?.cemetery,
    fna: detail?.fna === true ? true : undefined,
    descriptionAware: detail?.descriptionAware,
    map:
      detail?.map !== undefined
        ? {
            latitude: mapCoordinate(detail.map.latitude, 'S') ?? 0,
            longitude: mapCoordinate(detail.map.longitude, 'W') ?? 0,
          }
        : undefined,
    agency: detail?.agency,
    religiousAffiliation: detail?.religiousAffiliation,
    cause: detail?.cause,
    sentence: detail?.sentence,
    quality: detail?.quality,
    ages: mapAges(age),
    participants: mapParticipants(detail, ctx),
    flags: factFlags(detail),
    primary: detail?.primary === true ? true : undefined,
  };
}

/** The GEDCOM wire flags mapped to the lowercase core vocabulary. */
const GEDCOM_TO_CORE_FACT_FLAG: Readonly<Record<GedcomFactFlag, FactFlag>> = {
  PRIVATE: 'private',
  PREFERRED: 'preferred',
  TENTATIVE: 'tentative',
  REJECTED: 'rejected',
};

/** The Family Historian `_FLGS` flags; `_PRI` is mapped to `primary` separately. */
function factFlags(detail: EventDetail | undefined): FactFlag[] | undefined {
  const flags = detail?.factFlags;
  if (flags === undefined || flags.length === 0) {
    return undefined;
  }
  return [...new Set(flags.map((flag) => GEDCOM_TO_CORE_FACT_FLAG[flag]))];
}

function mapAges(age: AgeStructure | undefined): FactRecord['ages'] {
  if (age === undefined) {
    return undefined;
  }
  return [mapAge(age, undefined)];
}

function mapAge(age: AgeStructure, role: string | undefined): NonNullable<FactRecord['ages']>[number] {
  return {
    id: crypto.randomUUID(),
    role,
    bound: age.payload?.bound,
    years: age.payload?.years,
    months: age.payload?.months,
    weeks: age.payload?.weeks,
    days: age.payload?.days,
    phrase: age.phrase ?? age.payload?.description,
  };
}

function mapParticipants(detail: EventDetail | undefined, ctx: ImportContext): FactRecord['participants'] {
  const participants: NonNullable<FactRecord['participants']> = [];
  for (const witness of detail?.witnesses ?? []) {
    participants.push({ id: crypto.randomUUID(), value: witness, role: 'WITN', position: participants.length });
  }
  for (const godparent of detail?.godparents ?? []) {
    participants.push({ id: crypto.randomUUID(), value: godparent, role: 'GODP', position: participants.length });
  }
  for (const association of detail?.associations ?? []) {
    const personId = association.individual === '@VOID@' ? undefined : ctx.personIds.get(association.individual);
    participants.push({
      id: crypto.randomUUID(),
      personId,
      value: personId === undefined ? association.phrase : undefined,
      role: association.role?.payload ?? association.relationship,
      position: participants.length,
    });
  }
  return participants.length > 0 ? participants : undefined;
}

function extensionText(extensions: ExtensionStructure[] | undefined, tag: string): string | undefined {
  return extensions?.find((extension) => extension.tag === tag)?.payload;
}

function mapName(structure: PersonalNameStructure, ctx: ImportContext): PersonName {
  const payload = structure.payload;
  const pieces = structure.pieces;
  const parts = nameParts(payload, pieces);
  const full = extensionText(structure.extensions, '_FULL') ?? joinName(payload, pieces);
  const language = extensionText(structure.extensions, '_LANG');
  const type = structure.type
    ? structure.type.payload.toLowerCase() === 'other' && structure.type.phrase !== undefined
      ? structure.type.phrase
      : structure.type.payload.toLowerCase()
    : undefined;
  const name: PersonName = {
    id: crypto.randomUUID(),
    type,
    primary: structure.primary,
    ...(language !== undefined ? { language } : {}),
    full: full || undefined,
    ...(structure.callName !== undefined ? { callName: structure.callName } : {}),
    ...(structure.middleName !== undefined ? { middleName: structure.middleName } : {}),
    ...(structure.patronymic !== undefined ? { patronymic: structure.patronymic } : {}),
    ...(structure.marriedName !== undefined ? { marriedName: structure.marriedName } : {}),
    ...(structure.alsoKnownAs !== undefined && structure.alsoKnownAs.length > 0
      ? { aka: structure.alsoKnownAs.join(', ') }
      : {}),
    ...(structure.hebrewName !== undefined ? { hebrewName: structure.hebrewName } : {}),
    ...(structure.title !== undefined ? { title: structure.title } : {}),
    ...(structure.shortName !== undefined ? { shortName: structure.shortName } : {}),
    ...(structure.nameAsRecorded !== undefined ? { nameAsRecorded: structure.nameAsRecorded } : {}),
    ...(structure.givenNameUsed !== undefined ? { givenNameUsed: structure.givenNameUsed } : {}),
    parts: parts.length > 0 ? parts : undefined,
    ...(structure.date !== undefined ? { date: mapDate(structure.date) } : {}),
  };
  const variants = [
    ...(structure.translations ?? []).map((translation) =>
      mapNameVariant(translation.payload, translation.pieces, 'translation', translation.language),
    ),
    ...(structure.phonetic ?? []).map((variation) =>
      mapNameVariant(variation.payload, variation.pieces, 'phonetic', undefined, variation.type),
    ),
    ...(structure.romanized ?? []).map((variation) =>
      mapNameVariant(variation.payload, variation.pieces, 'romanized', undefined, variation.type),
    ),
  ];
  if (variants.length > 0) {
    name.variants = variants;
  }
  importMediaLinks(structure.media, 'name', name.id, ctx);
  return name;
}

function mapNameVariant(
  payload: PersonalName,
  pieces: PersonalNamePieces | undefined,
  kind: 'translation' | 'phonetic' | 'romanized',
  language: string | undefined,
  variantType?: string,
): PersonName {
  const parts = nameParts(payload, pieces);
  return {
    id: crypto.randomUUID(),
    kind,
    language,
    ...(variantType !== undefined ? { variantType } : {}),
    full: joinName(payload, pieces) || undefined,
    parts: parts.length > 0 ? parts : undefined,
  };
}

function nameParts(payload: PersonalName, pieces: PersonalNamePieces | undefined): NamePart[] {
  const parts: NamePart[] = [];
  const push = (kind: NamePart['kind'], values: string[]): void => {
    for (const value of values) {
      if (value.trim() !== '') {
        parts.push({ id: crypto.randomUUID(), kind, value, position: parts.length });
      }
    }
  };
  push('prefix', pieces?.namePrefixes ?? []);
  push('given', pieces?.givenNames ?? (payload.given ? [payload.given] : []));
  push('nickname', pieces?.nicknames ?? []);
  push('surnamePrefix', pieces?.surnamePrefixes ?? []);
  push('surname', pieces?.surnames ?? (payload.surname ? [payload.surname] : []));
  push('suffix', pieces?.nameSuffixes ?? (payload.suffix ? [payload.suffix] : []));
  return parts;
}

function joinName(payload: PersonalName, pieces: PersonalNamePieces | undefined): string {
  const given = pieces?.givenNames?.join(' ') || payload.given || '';
  const surname = pieces?.surnames?.join(' ') || payload.surname || '';
  const suffix = pieces?.nameSuffixes?.join(' ') || payload.suffix || '';
  return [given, surname, suffix].filter((part) => part !== '').join(' ');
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
      continue;
    }
    const date = ctx.spouseLinkDates.get(link.partner)?.get(record.xref ?? '');
    const notes = ctx.spouseLinkNotes.get(link.partner)?.get(record.xref ?? '');
    const partnerLink: FamilyPartnerLink = {
      id: crypto.randomUUID(),
      personId,
      preferred: link.preferred,
      date: date ? mapDate(date) : undefined,
      phrase: link.phrase,
      name: link.name
        ? [link.name.payload.given, link.name.payload.surname].filter((part) => part !== undefined).join(' ')
        : undefined,
      civilStatus: link.civilStatus,
      marriageNumber: link.marriageNumber !== undefined ? String(link.marriageNumber) : undefined,
    };
    partnerLinks.push(partnerLink);
    importNotes(notes, 'family_partner', partnerLink.id, ctx);
  }
  const husbandResolved = record.husband !== undefined && ctx.personIds.get(record.husband.partner) !== undefined;
  const wifeResolved = record.wife !== undefined && ctx.personIds.get(record.wife.partner) !== undefined;
  if (record.xref !== undefined && !husbandResolved && wifeResolved) {
    ctx.singleWifeFamilies.add(record.xref);
  }
  const childLinks: FamilyChildLink[] = [];
  const childLinkByPerson = new Map<string, FamilyChildLink>();
  for (const link of record.children ?? []) {
    const personId = ctx.personIds.get(link.child);
    if (personId === undefined) {
      continue;
    }
    if (record.xref !== undefined) {
      ctx.linkedChildPairs.add(`${link.child}\u0000${record.xref}`);
    }
    if (childLinkByPerson.has(personId)) {
      // The schema keeps one link per child; repeated CHIL rows add their
      // notes to that link (handled below) rather than a second link.
      continue;
    }
    const pedigree = link.pedigrees?.[0]?.pedigree;
    const details = ctx.childLinkDetails.get(link.child)?.get(record.xref ?? '');
    const childLink: FamilyChildLink = {
      id: crypto.randomUUID(),
      childId: personId,
      pedigree: pedigree?.payload.toLowerCase() ?? details?.pedigree,
      pedigreePhrase: pedigree?.phrase ?? details?.pedigreePhrase,
      status: details?.status,
      statusPhrase: details?.statusPhrase,
      fatherRelation: link.fatherRelation ?? details?.fatherRelation,
      motherRelation: link.motherRelation ?? details?.motherRelation,
      preferred: link.preferred,
      multiplicity: link.multiplicity,
    };
    childLinks.push(childLink);
    childLinkByPerson.set(personId, childLink);
  }
  const marriageStatuses = (record.marriageStatuses ?? []).map((status) => ({
    mapped: {
      id: crypto.randomUUID(),
      status: status.payload,
      date: mapDate(status.date),
      placeId: status.place ? importPlace(status.place, ctx) : undefined,
    },
    source: status,
  }));
  const factChanges = [...(record.events ?? []), ...(record.attributes ?? [])].map((structure) =>
    exactDateToTimestamp(structure.detail?.detail?.changeDate),
  );
  ctx.repo.insertFamily({
    id,
    preferred: record.preferred,
    sameSex: record.sameSexUnion,
    unionKind: record.unionKind,
    unionStatus: record.unionStatus,
    marriageBeginStatus: record.marriageBeginningStatus,
    marriageEndStatus: record.marriageEndingStatus,
    witnesses: record.witnesses,
    ...importedRecordTimes(record, ctx, factChanges),
    marriageStatuses: marriageStatuses.map((entry) => entry.mapped),
    partners: partnerLinks.map((link) => link.personId),
    children: childLinks.map((link) => link.childId),
    partnerLinks,
    childLinks,
  });
  for (const entry of marriageStatuses) {
    importNotes(entry.source.notes, 'family_marriage_status', entry.mapped.id, ctx);
    importCitations(entry.source.citations, 'family_marriage_status', entry.mapped.id, ctx);
  }
  const childRowsByPerson = new Map<string, Array<{ xref: string; notes: NoteStructure[] | undefined }>>();
  for (const child of record.children ?? []) {
    const personId = ctx.personIds.get(child.child);
    if (personId !== undefined) {
      const rows = childRowsByPerson.get(personId) ?? [];
      rows.push({ xref: child.child, notes: child.notes });
      childRowsByPerson.set(personId, rows);
    }
  }
  for (const link of childLinks) {
    const rows = childRowsByPerson.get(link.childId) ?? [];
    // Person-side FAMC notes belong to the child, not to each repeated CHIL
    // row: collect them once, then append each row's own notes.
    const firstRow = rows[0];
    const personNotes =
      firstRow !== undefined ? (ctx.childLinkDetails.get(firstRow.xref)?.get(record.xref ?? '')?.notes ?? []) : [];
    const rowNotes = rows.flatMap((row) => row.notes ?? []);
    const mergedNotes = [...personNotes, ...rowNotes];
    importNotes(mergedNotes.length > 0 ? mergedNotes : undefined, 'family_child', link.id, ctx);
  }

  const factStructures = [...(record.events ?? []), ...(record.attributes ?? [])];
  const facts: FactRecord[] = [];
  for (const structure of factStructures) {
    const detail = structure.detail?.detail;
    const fact = mapFact(
      {
        id: crypto.randomUUID(),
        familyId: id,
        tag: structure.tag,
        type: structure.type,
        payload: structure.payload,
      },
      detail,
      undefined,
      ctx,
      structure,
    );
    const husbandAge = structure.detail?.husband?.age;
    const wifeAge = structure.detail?.wife?.age;
    if (husbandAge !== undefined || wifeAge !== undefined) {
      const ages: NonNullable<FactRecord['ages']> = [];
      // The exporter normalizes a wife-only family to the HUSB slot, so the
      // wife's age must follow that slot too.
      const wifeOnly = !husbandResolved && wifeResolved;
      if (husbandAge !== undefined) {
        // An unmatched husband slot has no person to attach to.
        ages.push(mapAge(husbandAge, wifeOnly ? undefined : 'HUSB'));
      }
      if (wifeAge !== undefined) {
        ages.push(mapAge(wifeAge, wifeOnly ? 'HUSB' : 'WIFE'));
      }
      fact.ages = ages;
    }
    facts.push(fact);
  }
  for (const nonEvent of record.nonEvents ?? []) {
    facts.push({
      id: crypto.randomUUID(),
      familyId: id,
      tag: nonEvent.payload,
      negation: true,
      date: mapDatePeriod(nonEvent.date),
    });
  }
  facts.forEach((fact, index) => {
    ctx.repo.insertFact(fact);
    const structure = factStructures[index];
    const detail = structure?.detail?.detail;
    importCitations(detail?.citations, 'fact', fact.id, ctx);
    importNotes(detail?.notes, 'fact', fact.id, ctx);
  });
  record.nonEvents?.forEach((nonEvent, index) => {
    const fact = facts[factStructures.length + index];
    if (fact !== undefined) {
      importCitations(nonEvent.citations, 'fact', fact.id, ctx);
      importNotes(nonEvent.notes, 'fact', fact.id, ctx);
    }
  });

  importCitations(record.citations, 'family', id, ctx);
  importNotes(record.notes, 'family', id, ctx);
  importMediaLinks(record.media, 'family', id, ctx);
  importSubmitterLinks(record.submitters, 'family', id, ctx);
  for (const structure of record.todos ?? []) {
    importGedcomTodoStructure(structure, 'family', id, ctx);
  }
  for (const association of record.associations ?? []) {
    const otherPersonId = ctx.personIds.get(association.individual);
    if (otherPersonId === undefined) {
      continue;
    }
    const associationId = crypto.randomUUID();
    ctx.repo.insertAssociation({
      id: associationId,
      familyId: id,
      otherPersonId,
      role: association.role?.payload,
      relationship: association.relationship,
      phrase: association.phrase,
      primary: association.primary,
      specificType: association.specificType,
      confidence: association.confidence,
      period:
        dateStructureHasEpoch(association.period?.start) || dateStructureHasEpoch(association.period?.end)
          ? undefined
          : mergeDateBounds(
              mapDate(association.period?.start),
              mapDate(association.period?.end),
              'period',
              calendarHintOfStructures(association.period?.start, association.period?.end),
            ),
    });
    importCitations(association.citations, 'association', associationId, ctx);
    importNotes(association.notes, 'association', associationId, ctx);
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
    // link. Keep its pedigree/status/relations/notes instead of dropping it.
    for (const [familyXref, details] of ctx.childLinkDetails.get(record.xref ?? '') ?? []) {
      if (ctx.linkedChildPairs.has(`${record.xref ?? ''}\u0000${familyXref}`)) {
        continue;
      }
      const familyId = ctx.familyIds.get(familyXref);
      if (familyId === undefined) {
        continue;
      }
      const family = ctx.repo.getFamily(familyId);
      if (
        family === undefined ||
        family.partners.includes(personId) ||
        family.children.includes(personId) ||
        (family.childLinks ?? []).some((link) => link.childId === personId)
      ) {
        continue;
      }
      const link: FamilyChildLink = {
        id: crypto.randomUUID(),
        childId: personId,
        pedigree: details.pedigree,
        pedigreePhrase: details.pedigreePhrase,
        status: details.status,
        statusPhrase: details.statusPhrase,
        fatherRelation: details.fatherRelation,
        motherRelation: details.motherRelation,
      };
      ctx.repo.updateFamily({
        ...family,
        children: [...family.children, personId],
        childLinks: [...(family.childLinks ?? []), link],
      });
      importNotes(details.notes, 'family_child', link.id, ctx);
    }
    for (const association of record.associations ?? []) {
      const otherId = association.individual === '@VOID@' ? undefined : ctx.personIds.get(association.individual);
      if (otherId === undefined) {
        continue;
      }
      const mapped: AssociationRecord = {
        id: crypto.randomUUID(),
        personId,
        otherPersonId: otherId,
        role: association.role?.payload,
        // 5.5.1 RELA lands in the 7.0 parser as a free-form ROLE phrase.
        relationship: association.relationship ?? association.role?.phrase,
        phrase: association.phrase,
        primary: association.primary,
        specificType: association.specificType,
        confidence: association.confidence,
        period:
          dateStructureHasEpoch(association.period?.start) || dateStructureHasEpoch(association.period?.end)
            ? undefined
            : mergeDateBounds(
                mapDate(association.period?.start),
                mapDate(association.period?.end),
                'period',
                calendarHintOfStructures(association.period?.start, association.period?.end),
              ),
      };
      ctx.repo.insertAssociation(mapped);
      importCitations(association.citations, 'association', mapped.id, ctx);
      importNotes(association.notes, 'association', mapped.id, ctx);
    }
    for (const alias of record.aliases ?? []) {
      const aliasId = ctx.personIds.get(alias.individual);
      if (aliasId !== undefined) {
        ctx.repo.insertAlias(crypto.randomUUID(), personId, aliasId);
      }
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
        importOccurrence(record as GedcomOccurrenceRecord, ctx);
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

/** Resolves a `_TODO.REPO` pointer to a repository target link, when it exists. */
function taskRepositoryTarget(
  taskId: string,
  repository: string | undefined,
  ctx: ImportContext,
): TaskRecord['targets'][number] | undefined {
  if (repository === undefined) {
    return undefined;
  }
  const repositoryId = ctx.repositoryIds.get(repository);
  if (repositoryId === undefined) {
    return undefined;
  }
  return { id: crypto.randomUUID(), taskId, targetType: 'repository', targetId: repositoryId };
}

function importGedcomTodoRecord(record: GedcomTodoRecord, ctx: ImportContext): void {
  // _TODO.REPO becomes an ordinary repository target link: a task has no
  // direct repository field. _TODO._CAT (category), _TODO._LOCL (locality),
  // and _TODO._TTIL (title) are deliberately ignored. `_TODO._UID` is parsed
  // by `@doru/gedcom` but dropped here: Dóru stores no GEDCOM identifiers at
  // all. Status and priority are normalized immediately; unknown values become
  // open and medium rather than lingering in the database.
  const id = crypto.randomUUID();
  const repository = taskRepositoryTarget(id, record.repository, ctx);
  const times = importedTaskTimes(
    parseTaskTextDate(record.createdDate),
    [exactDateToTimestamp(record.changed)],
    record.extensions,
    ctx.importedAt,
  );
  ctx.repo.insertTask({
    id,
    text: record.payload || '',
    targets: repository === undefined ? [] : [repository],
    priority: normalizeTaskPriority(record.priority),
    status: normalizeTaskStatus(record.status),
    ...times,
    remindAt: parseTaskTextDate(record.reminderDate) ?? parseTaskTextDate(record.scheduledDate),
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
  // _TODO.REPO becomes an extra repository target alongside the enclosing
  // person/family target. _TODO._CAT, _TODO._LOCL, _TODO.TYPE, and _TODO.DATA
  // are deliberately ignored: see importGedcomTodoRecord. Dóru has no
  // task-type taxonomy or separate task-result field. GEDCOM-L DATE is the
  // creation date; the reminder date is the only future date a task carries.
  const id = crypto.randomUUID();
  const targets: TaskRecord['targets'] = [{ id: crypto.randomUUID(), taskId: id, targetType, targetId }];
  const repository = taskRepositoryTarget(id, structure.repository, ctx);
  if (repository !== undefined) {
    targets.push(repository);
  }
  const times = importedTaskTimes(
    parseTaskTextDate(structure.createdDate) ??
      dateValueToTimestamp(mapDate(structure.date), structure.date?.time, structure.date?.interpreted),
    [],
    structure.extensions,
    ctx.importedAt,
  );
  const mapped: TaskRecord = {
    id,
    text: structure.payload ?? structure.description ?? '',
    targets,
    priority: normalizeTaskPriority(structure.priority),
    status: normalizeTaskStatus(structure.status),
    ...times,
    remindAt: dateValueToTimestamp(
      mapDate(structure.reminderDate),
      structure.reminderDate?.time,
      structure.reminderDate?.interpreted,
    ),
  };
  ctx.repo.insertTask(mapped);
  importNotes(structure.notes, 'task', mapped.id, ctx);
}

function importOccurrence(record: GedcomOccurrenceRecord, ctx: ImportContext): void {
  const participants = (record.participants ?? []).map((participant) => ({
    personId: ctx.personIds.get(participant.individual),
    role: participant.role,
  }));
  if (participants.length === 0) {
    ctx.dropped += 1;
    return;
  }
  for (const participant of participants) {
    if (participant.personId === undefined) {
      continue;
    }
    const fact: FactRecord = {
      id: crypto.randomUUID(),
      personId: participant.personId,
      tag: 'EVEN',
      type: record.type,
      date: mapDate(record.date),
      placeId: record.place ? importPlace(record.place, ctx) : undefined,
      place: mapPlaceText(record.place),
      agency: record.agency,
      religiousAffiliation: record.religion,
      cause: record.cause,
      participants: participants.map((entry, position) => ({
        id: crypto.randomUUID(),
        personId: entry.personId,
        role: entry.role,
        position,
      })),
    };
    ctx.repo.insertFact(fact);
  }
}

// ---------------------------------------------------------------------------
// Shared mapping helpers
// ---------------------------------------------------------------------------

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
    return;
  }
  // Only the simplified core is mapped: PAGE, the first non-empty DATA.TEXT
  // and QUAY.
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
    quality: citation.quality,
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  };
  ctx.repo.insertCitation(mapped);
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
      copied.add(structure.note);
      ctx.repo.insertNote({
        id: crypto.randomUUID(),
        text: shared.text,
        targetType,
        targetId,
        createdAt: shared.createdAt,
        updatedAt: shared.updatedAt,
      });
      continue;
    }
    ctx.repo.insertNote({
      id: crypto.randomUUID(),
      text: structure.payload,
      targetType,
      targetId,
      createdAt: ctx.importedAt,
      updatedAt: ctx.importedAt,
    });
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
      continue;
    }
    const mapped: ContactRecord = {
      id: crypto.randomUUID(),
      targetType,
      targetId,
      kind: contact.kind,
      value: contact.value,
    };
    ctx.repo.insertContact(mapped);
  }
}

function importSubmitterLinks(
  submitters: string[] | undefined,
  targetType: string,
  targetId: string,
  ctx: ImportContext,
  kind: 'contributor' | 'ancestor_interest' | 'descendant_interest' = 'contributor',
): void {
  for (const submitter of submitters ?? []) {
    if (
      !isAttachmentTargetAllowed('submitterLink', targetType) ||
      (kind !== 'contributor' && targetType !== 'person')
    ) {
      ctx.dropped += 1;
      continue;
    }
    const submitterId = ctx.submitterIds.get(submitter);
    if (submitterId !== undefined) {
      ctx.repo.insertSubmitterLink(crypto.randomUUID(), submitterId, targetType, targetId, kind);
    }
  }
}

// ---------------------------------------------------------------------------
// Dates and places
// ---------------------------------------------------------------------------

function mapDate(structure: DateStructure | undefined): DateValue | undefined {
  return structure === undefined ? undefined : mapDateStructure(structure.value);
}

function mapSortDate(structure: SortDateStructure | undefined): DateValue | undefined {
  return structure === undefined ? undefined : mapDateStructure(structure.value);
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
function mapDateStructure(value: GedcomDateValue | undefined): DateValue | undefined {
  if (value === undefined || valueHasEpoch(value)) {
    return undefined;
  }
  const date = mapDateValue(value);
  if (date === undefined || (date.component === undefined && date.end === undefined)) {
    return undefined;
  }
  return date;
}

function mapDatePeriod(structure: DatePeriodStructure | undefined): DateValue | undefined {
  const value = structure?.value;
  if (value === undefined || fieldsHaveEpoch(value.from) || fieldsHaveEpoch(value.to)) {
    return undefined;
  }
  const component = value.from ? mapDateFields(value.from) : undefined;
  const end = value.to ? mapDateFields(value.to) : undefined;
  if (component === undefined && end === undefined) {
    return undefined;
  }
  const calendar = calendarOfBounds(value.from, value.to).calendar;
  return {
    kind: 'period',
    ...(calendar !== undefined ? { calendar } : {}),
    ...(component !== undefined ? { component } : {}),
    ...(end !== undefined ? { end } : {}),
  };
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
  return component === undefined ? undefined : { kind: 'exact', component };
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
  return place.payload.join(', ');
}

/** Postal codes with their optional dated validity rows. */
function mapPostalCodes(
  codes: Array<{ code: string; date?: DateStructure | undefined }>,
): NonNullable<PlaceRecord['postalCodes']> {
  return codes.map((postal) => {
    const date = postal.date !== undefined ? mapDate(postal.date) : undefined;
    return {
      id: crypto.randomUUID(),
      code: postal.code,
      ...(date !== undefined ? { date } : {}),
    };
  });
}

/** Signed coordinate from a GEDCOM MAP direction (S/W are negative). */
function mapCoordinate(
  value: { direction: string; degrees: number } | undefined,
  negativeDirection: string,
): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value.direction === negativeDirection ? -value.degrees : value.degrees;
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
      continue;
    }
    for (const file of files) {
      const preparedPath = ctx.mediaPaths.get(file.payload);
      if (ctx.requirePreparedMedia && preparedPath === undefined) {
        continue;
      }
      const id = crypto.randomUUID();
      const title =
        [file.title, record.title].find((value) => value !== undefined && value !== '') ??
        mediaTitleFromPath(file.payload);
      const date = record.date !== undefined ? mapDate(record.date) : undefined;
      ctx.repo.insertMedia({
        id,
        ...(title !== undefined ? { title } : {}),
        path: preparedPath ?? file.payload,
        ...(date !== undefined ? { date } : {}),
        ...importedRecordTimes(record, ctx),
      });
      ctx.mediaCreated += 1;
      importCitations(record.citations, 'media', id, ctx);
      importNotes(record.notes, 'media', id, ctx);
      importSubmitterLinks(record.submitters, 'media', id, ctx);
      if (record.xref !== undefined) {
        const ids = ctx.mediaIds.get(record.xref) ?? [];
        ids.push({ id, image: isImagePath(preparedPath ?? file.payload) });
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

/** Imports OBJE links under a structure into the media_link table. */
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
  for (const link of links ?? []) {
    const mediaCards = ctx.mediaIds.get(link.object) ?? [];
    // GEDCOM CROP is a link-level field that applies to the first FILE with
    // a defined pixel unit. A Dóru card is one file, so give it to the
    // first image card of a split record.
    const cropCardId = mediaCards.find((card) => card.image)?.id;
    for (const card of mediaCards) {
      ctx.repo.addMediaLink(card.id, {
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
      });
    }
  }
}

/** Imports the shared place cards (`_LOC`/`_PLAC`) before anything references them. */
function importPlaceRecords(records: GedcomRecord[], ctx: ImportContext): void {
  for (const record of records) {
    if (!isPlaceRecord(record)) {
      continue;
    }
    const id = crypto.randomUUID();
    if (record.xref !== undefined) {
      ctx.placeCardIds.set(record.xref, id);
    }
    const names = (record.names ?? []).map((entry, position) => {
      const abbreviation = entry.abbreviations?.[0];
      return {
        id: crypto.randomUUID(),
        kind: (extensionText(entry.extensions, '_KIND') ?? 'official') as PlaceName['kind'],
        ...(entry.language !== undefined ? { language: entry.language } : {}),
        ...(extensionText(entry.extensions, '_TYPE') !== undefined
          ? { type: extensionText(entry.extensions, '_TYPE') as string }
          : {}),
        position,
        value: entry.name,
        ...(entry.date !== undefined ? { date: mapDate(entry.date) } : {}),
        ...(entry.addition !== undefined ? { addition: entry.addition } : {}),
        ...(abbreviation !== undefined
          ? {
              abbreviation: abbreviation.abbreviation,
              ...(abbreviation.type !== undefined ? { abbreviationType: abbreviation.type } : {}),
            }
          : {}),
      };
    });
    if (names.length === 0 && record.payload !== '') {
      names.push({ id: crypto.randomUUID(), kind: 'official', position: 0, value: record.payload });
    }
    const official = names
      .filter((name) => name.kind === 'official')
      .sort((a, b) => a.position - b.position)
      .map((name) => name.value);
    const joined = official.length > 0 ? official.join(', ') : record.payload;
    const rememberPlace = (name: string): void => {
      if (!ctx.placeIds.has(name)) {
        ctx.placeIds.set(name, id);
      }
    };
    if (joined !== '') {
      rememberPlace(joined);
    }
    if (record.xref !== undefined && record.payload !== '') {
      rememberPlace(record.payload);
    }
    const verified = record.extensions?.some(
      (extension) => extension.tag === '_VERI' && (extension.payload === 'Y' || extension.payload === '1'),
    );
    const latitude = mapCoordinate(record.map?.latitude, 'S');
    const longitude = mapCoordinate(record.map?.longitude, 'W');
    ctx.repo.insertPlace({
      id,
      ...(latitude !== undefined ? { latitude } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
      ...(verified === true ? { verified: true } : {}),
      ...(record.form !== undefined ? { form: record.form.split(',') } : {}),
      ...(record.abbreviation !== undefined ? { abbreviation: record.abbreviation } : {}),
      ...(record.preposition !== undefined ? { preposition: record.preposition } : {}),
      ...(record.maidenhead !== undefined ? { maidenhead: record.maidenhead } : {}),
      ...(record.types !== undefined && record.types.length > 0 ? { placeType: record.types[0]?.type } : {}),
      names,
      ...(record.postalCodes !== undefined && record.postalCodes.length > 0
        ? { postalCodes: mapPostalCodes(record.postalCodes) }
        : {}),
      ...importedRecordTimes(record, ctx),
    });
    importCitations(record.citations, 'place', id, ctx);
    importNotes(record.notes, 'place', id, ctx);
    importMediaLinks(record.media, 'place', id, ctx);
    if (record.parents !== undefined && record.parents.length > 0) {
      ctx.placeParents.set(
        id,
        record.parents.map((parent) => ({
          parentXref: parent.parent,
          ...(parent.type !== undefined ? { type: parent.type.toLowerCase() } : {}),
          ...(parent.date !== undefined ? { date: mapDate(parent.date) } : {}),
        })),
      );
    }
  }
}

/** Resolves card parent links after every card has an id. */
function linkPlaceHierarchy(ctx: ImportContext): void {
  for (const [childId, parents] of ctx.placeParents) {
    const place = ctx.repo.getPlace(childId);
    if (place === undefined) {
      continue;
    }
    const hierarchy = parents.flatMap((parent) => {
      const parentId = ctx.placeCardIds.get(parent.parentXref);
      return parentId !== undefined
        ? [
            {
              id: crypto.randomUUID(),
              parentId,
              ...(parent.type !== undefined ? { type: parent.type } : {}),
              ...(parent.date !== undefined ? { date: parent.date } : {}),
            },
          ]
        : [];
    });
    if (hierarchy.length > 0) {
      ctx.repo.updatePlace({ ...place, hierarchy });
    }
  }
}

/**
 * Creates (or reuses, by joined name) the place row for a GEDCOM place
 * structure, carrying the jurisdiction names, coordinates and variants.
 */
function importPlace(place: PlaceStructure, ctx: ImportContext): string | undefined {
  const cardId = place.location !== undefined ? ctx.placeCardIds.get(place.location) : undefined;
  if (cardId !== undefined) {
    return cardId;
  }
  const joined = mapPlaceText(place);
  if (joined === undefined) {
    return undefined;
  }
  const existing = ctx.placeIds.get(joined);
  if (existing !== undefined) {
    return existing;
  }
  const id = crypto.randomUUID();
  const names = place.payload.map((value, position) => ({
    id: crypto.randomUUID(),
    kind: 'official' as const,
    ...(place.language !== undefined ? { language: place.language } : {}),
    position,
    value,
  }));
  const variants = [
    ...(place.translations ?? []).map((translation) => ({
      id: crypto.randomUUID(),
      kind: 'translation' as const,
      language: translation.language,
      position: 0,
      value: translation.payload.join(', '),
    })),
    ...(place.phonetic ?? []).map((variation) => ({
      id: crypto.randomUUID(),
      kind: 'phonetic' as const,
      type: variation.type,
      position: 0,
      value: variation.payload.join(', '),
    })),
    ...(place.romanized ?? []).map((variation) => ({
      id: crypto.randomUUID(),
      kind: 'romanized' as const,
      type: variation.type,
      position: 0,
      value: variation.payload.join(', '),
    })),
  ];
  const latitude = mapCoordinate(place.map?.latitude, 'S');
  const longitude = mapCoordinate(place.map?.longitude, 'W');
  ctx.repo.insertPlace({
    id,
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
    ...(place.verified === true ? { verified: true } : {}),
    ...(place.form !== undefined && place.form.length > 0 ? { form: place.form } : {}),
    names: [...names, ...variants],
    ...(place.postalCodes !== undefined && place.postalCodes.length > 0
      ? { postalCodes: mapPostalCodes(place.postalCodes) }
      : {}),
    createdAt: ctx.importedAt,
    updatedAt: ctx.importedAt,
  });
  importCitations(place.citations, 'place', id, ctx);
  importNotes(place.notes, 'place', id, ctx);
  if (!ctx.placeIds.has(joined)) {
    ctx.placeIds.set(joined, id);
  }
  return id;
}
