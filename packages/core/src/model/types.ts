/**
 * The tree domain model shared by the database layer, the operation layer
 * and the renderer (over IPC). Pure data shapes plus a handful of helpers;
 * no database or UI code lives here.
 */

export * from './targetPolicy';

export type Sex = 'M' | 'F' | 'X' | 'U';

// ---------------------------------------------------------------------------
// Record timestamps
// ---------------------------------------------------------------------------

/**
 * Operational timestamps shared by the top-level record roots. They are
 * Dóru-local epoch-millisecond instants, not genealogical dates and not a
 * change log: `createdAt` records the first write (the GEDCOM creation date
 * when import can parse one, otherwise the import instant), and `updatedAt`
 * the last edit of the aggregate's own content. Attachment and link changes
 * do not update it.
 */
export interface RecordTimestamps {
  /** Creation instant, epoch milliseconds. */
  createdAt?: number | undefined;
  /** Last content edit instant, epoch milliseconds. */
  updatedAt?: number | undefined;
}

/**
 * Stamps a new record. An explicit `createdAt` is kept (GEDCOM import and
 * undo restore pass one); `updatedAt` always starts at `now`.
 */
export function stampNewRecord<T extends RecordTimestamps>(record: T, now: number): T {
  return { ...record, createdAt: record.createdAt ?? now, updatedAt: now };
}

/**
 * Stamps an edit: the stored creation instant survives, the edit instant is
 * always the application's clock rather than a caller-supplied value.
 */
export function stampRecordEdit<T extends RecordTimestamps>(before: T, after: T, now: number): T {
  return { ...after, createdAt: before.createdAt, updatedAt: now };
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/**
 * The form of a date assertion, i.e. which GEDCOM date production it came
 * from. `about`, `calculated` and `estimated` are the three approximation
 * kinds (GEDCOM ABT/CAL/EST); `range` is `BET … AND …`, `period` is an
 * open or closed `FROM … TO …`, and `unknown` carries only a phrase.
 */
export type DateKind =
  | 'exact'
  | 'about'
  | 'calculated'
  | 'estimated'
  | 'before'
  | 'after'
  | 'range'
  | 'period'
  | 'unknown';

/**
 * One calendar date with partial precision: any of year/month/day may be
 * unknown. Years are 1-based common-era years. The calendar belongs to the
 * whole `DateValue`, so both bounds of a range share it.
 */
export interface DateComponent {
  year?: number | undefined;
  /**
   * The canonical GEDCOM month code: JAN…DEC for Gregorian and Julian,
   * VEND…FRUC plus COMP for French Republican, TSH…ELL for Hebrew, or an
   * extension month tag.
   */
  month?: string | undefined;
  day?: number | undefined;
}

export interface DateValue {
  /** The date row id, when the date is addressable (for edits and citations). */
  id?: string | undefined;
  kind: DateKind;
  /**
   * The date's calendar: absent for Gregorian, 'julian',
   * 'french_republican' or 'hebrew' for the other GEDCOM calendars; unknown
   * values (extension calendars) are kept verbatim and treated as opaque.
   * A period/range shares this calendar across both bounds.
   */
  calendar?: string | undefined;
  /** The primary date; absent when only `phrase` is known. */
  component?: DateComponent | undefined;
  /** The end bound for `range` and `period`; it shares the date's calendar. */
  end?: DateComponent | undefined;
  /**
   * The free-text form of the date: a GEDCOM PHRASE, the 5.5.1 phrase or
   * interpreted date, a dual year, or the raw payload when the date could
   * not be parsed.
   */
  phrase?: string | undefined;
}

/** The year of a date component. */
export function dateYear(component: DateComponent | undefined): number | undefined {
  return component?.year;
}

/**
 * Merges two independently stored date bounds into one value. `_DATE2` is a
 * range (`BET … AND …`); the extension `_PERIOD` is a period (`FROM …`,
 * `TO …`, `FROM … TO …`). A lone `_DATE2` bound stays a plain date (one
 * bound is not a range); a lone `_PERIOD` bound keeps the period kind so an
 * open `FROM`/`TO` survives a round trip.
 */
export function mergeDateBounds(
  start: DateValue | undefined,
  end: DateValue | undefined,
  kind: 'range' | 'period',
  calendarHint?: DateCalendarHint,
): DateValue | undefined {
  const merged = mergeDateBoundsValue(start, end, kind);
  if (merged === undefined) {
    return undefined;
  }
  // A date period has one calendar. The hint preserves an explicit Gregorian
  // choice that the canonical DateValue cannot distinguish from absence; it
  // is used by the import of split _DATE2/_PERIOD bounds. Otherwise the start
  // wins when the two bounds disagree.
  const calendar = calendarHint?.declared ? calendarHint.calendar : (start?.calendar ?? end?.calendar);
  if (calendar === undefined) {
    // A declared Gregorian hint or two Gregorian bounds must not inherit a
    // calendar from the raw merged object.
    const gregorian = { ...merged };
    delete gregorian.calendar;
    return gregorian;
  }
  return { ...merged, calendar };
}

/**
 * The calendar declared by the original GEDCOM bounds before canonicalization.
 * `declared` distinguishes an explicit Gregorian bound from one without a
 * calendar; `calendar` is undefined for Gregorian.
 */
export interface DateCalendarHint {
  declared: boolean;
  calendar?: string | undefined;
}

function mergeDateBoundsValue(
  start: DateValue | undefined,
  end: DateValue | undefined,
  kind: 'range' | 'period',
): DateValue | undefined {
  if (start === undefined) {
    if (end === undefined) {
      return undefined;
    }
    const endComponent = end.component ?? end.end;
    if (endComponent?.year === undefined) {
      return end.phrase !== undefined ? { kind: 'unknown', phrase: end.phrase } : undefined;
    }
    return {
      kind,
      end: endComponent,
      ...(end.phrase !== undefined ? { phrase: end.phrase } : {}),
    };
  }
  if (end === undefined) {
    if (kind === 'period') {
      if (start.end !== undefined) {
        return { ...start, kind: 'period' };
      }
      const component = start.component ?? start.end;
      return {
        kind: 'period',
        ...(component !== undefined ? { component } : {}),
        ...(start.phrase !== undefined ? { phrase: start.phrase } : {}),
      };
    }
    return start;
  }
  if (end.component === undefined && end.end === undefined) {
    if (start.kind !== kind || start.end === undefined) {
      // A phrase-only secondary date adds no bound; keep the primary qualifier
      // (BEF stays BEF instead of becoming an open-ended FROM range).
      return start.phrase === undefined && end.phrase !== undefined ? { ...start, phrase: end.phrase } : start;
    }
    return {
      kind,
      ...(start.component !== undefined ? { component: start.component } : {}),
      end: start.end,
      ...(start.phrase !== undefined
        ? { phrase: start.phrase }
        : end.phrase !== undefined
          ? { phrase: end.phrase }
          : {}),
    };
  }
  const endComponent = end.component ?? end.end;
  if (endComponent === undefined) {
    return start;
  }
  const startComponent = start.component ?? start.end;
  // A bound without a year cannot be spelled as a GEDCOM range/period
  // endpoint. Keep the exportable side instead of storing an invalid bound.
  if (endComponent.year === undefined) {
    // A period start may already carry its own end bound (for example
    // `FROM 1 JAN TO 1910`); keep it even when the secondary `_END` has no
    // year.
    if (start.end?.year !== undefined) {
      return { ...start, kind };
    }
    const component = start.component?.year !== undefined ? start.component : undefined;
    if (component === undefined) {
      const phrase = start.phrase ?? end.phrase;
      return phrase !== undefined ? { kind: 'unknown', phrase } : undefined;
    }
    return kind === 'period'
      ? {
          kind: 'period',
          component,
          ...(start.phrase !== undefined ? { phrase: start.phrase } : {}),
        }
      : start;
  }
  if (startComponent?.year === undefined) {
    return {
      kind,
      end: endComponent,
      ...(start.phrase !== undefined
        ? { phrase: start.phrase }
        : end.phrase !== undefined
          ? { phrase: end.phrase }
          : {}),
    };
  }
  // A phrase from the end bound cannot be attached to the range: the split
  // would put it on the start bound. Keep it only when the start is a phrase.
  const phrase = start.phrase ?? (start.component === undefined ? end.phrase : undefined);
  return {
    kind,
    ...(start.component !== undefined ? { component: start.component } : {}),
    end: endComponent,
    ...(phrase !== undefined ? { phrase } : {}),
  };
}

/**
 * Splits a range or period value back into its two bounds for consumers that
 * still have two slots (the GEDCOM `_PERIOD` extension). A non-range date
 * becomes the start bound; a value with one bound yields only that bound.
 */
export function splitDateBounds(date?: DateValue): { start?: DateValue; end?: DateValue } {
  if (date === undefined) {
    return {};
  }
  if (date.kind !== 'range' && date.kind !== 'period') {
    return { start: date };
  }
  const start =
    date.component !== undefined
      ? {
          // An open period keeps the FROM qualifier in the start slot so it
          // survives a round trip.
          kind: date.end === undefined && date.kind === 'period' ? ('period' as const) : ('exact' as const),
          ...(date.calendar !== undefined ? { calendar: date.calendar } : {}),
          component: date.component,
          ...(date.phrase !== undefined ? { phrase: date.phrase } : {}),
        }
      : undefined;
  const end =
    date.end !== undefined
      ? {
          kind: 'exact' as const,
          ...(date.calendar !== undefined ? { calendar: date.calendar } : {}),
          component: date.end,
          ...(start === undefined && date.phrase !== undefined ? { phrase: date.phrase } : {}),
        }
      : undefined;
  if (start === undefined && end === undefined && date.phrase !== undefined) {
    return { start: { kind: 'unknown', phrase: date.phrase } };
  }
  return {
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  };
}

// ---------------------------------------------------------------------------
// Persons, families, facts
// ---------------------------------------------------------------------------

/**
 * One piece of a person's name: a given name, a surname, a prefix, … The
 * pieces are stored as rows; any number of each kind is allowed. `full` is a
 * special kind holding the display form verbatim when it cannot be derived
 * from the pieces.
 */
export type NamePartKind = 'full' | 'prefix' | 'given' | 'nickname' | 'surnamePrefix' | 'surname' | 'suffix';

export interface NamePart {
  id: string;
  kind: NamePartKind;
  value: string;
  position: number;
}

/**
 * One name of a person. A person can carry several names (birth name,
 * married name, alias, …) and each name can carry variants (translations,
 * phonetic and romanized forms) as nested `variants`. `id` keeps the name
 * addressable across edits (citations and notes may target it).
 *
 * The flat fields (`full`, `given`, `surname`, …) are projections of the
 * first part of each kind — kept for the renderer and the agents; the parts
 * themselves live in `parts`. When `parts` is absent on write, the flat
 * fields are turned into parts by the repository.
 */
/**
 * Every addressable name id of a person: the top-level names and all nested
 * variants. Attachments target the individual `person_name` rows, so the
 * whole tree has to be walked before names are replaced or deleted.
 */
export function collectNameIds(names: PersonName[]): string[] {
  const ids: string[] = [];
  const visit = (name: PersonName): void => {
    ids.push(name.id);
    for (const variant of name.variants ?? []) {
      visit(variant);
    }
  };
  for (const name of names) {
    visit(name);
  }
  return ids;
}

/** Every name part id, including parts of nested variants. */
export function collectNamePartIds(names: PersonName[]): string[] {
  const ids: string[] = [];
  const visit = (name: PersonName): void => {
    for (const part of name.parts ?? []) {
      ids.push(part.id);
    }
    for (const variant of name.variants ?? []) {
      visit(variant);
    }
  };
  for (const name of names) {
    visit(name);
  }
  return ids;
}

export interface PersonName {
  id: string;
  /** Translation/phonetic/romanized variant of another name; undefined for a top-level name. */
  kind?: 'translation' | 'phonetic' | 'romanized' | undefined;
  language?: string | undefined;
  /** The name's kind: 'birth', 'maiden', 'married', 'aka', … */
  type?: string | undefined;
  /** The transliteration method of a phonetic/romanized variant (FONE/ROMN TYPE). */
  variantType?: string | undefined;
  /** The preferred name of the person. */
  primary?: boolean | undefined;
  date?: DateValue | undefined;
  /** The verbatim display form, when a 'full' part is stored; consumers join the pieces otherwise. */
  full?: string | undefined;
  given?: string | undefined;
  surname?: string | undefined;
  /** Non-indexing pre-part of the surname ('van', 'de', 'von', …). */
  surnamePrefix?: string | undefined;
  nickname?: string | undefined;
  prefix?: string | undefined;
  suffix?: string | undefined;
  /** Vendor name fields kept verbatim (GEDCOM-L/FamilySearch/MyHeritage). */
  callName?: string | undefined;
  middleName?: string | undefined;
  patronymic?: string | undefined;
  marriedName?: string | undefined;
  aka?: string | undefined;
  hebrewName?: string | undefined;
  title?: string | undefined;
  shortName?: string | undefined;
  nameAsRecorded?: string | undefined;
  givenNameUsed?: string | undefined;
  parts?: NamePart[] | undefined;
  variants?: PersonName[] | undefined;
}

/**
 * The Family Historian fact flags (`_FLGS`). Stored in lowercase in the
 * `fact_flag` table and edited as checkboxes; the GEDCOM wire form is the
 * uppercase `FactFlag` of `@doru/gedcom`. The AGES! `_PRI` marker is a
 * separate concept and lives in `FactRecord.primary`.
 */
export const FACT_FLAGS = ['private', 'preferred', 'tentative', 'rejected'] as const;

export type FactFlag = (typeof FACT_FLAGS)[number];

/**
 * A fact about a person or a family: a life event (birth, death, marriage)
 * or an attribute (occupation, residence). The `tag` names the kind
 * ('BIRT', 'DEAT', 'MARR', 'OCCU', …; 'EVEN'/'FACT' carry their subtype in
 * `type`), `value` holds the payload — an attribute value, a free-text
 * description, or the assertion marker on events.
 */
export interface FactRecord {
  id: string;
  /** The owning person; exactly one of `personId` / `familyId` is set. */
  personId?: string | undefined;
  /** The owning family; exactly one of `personId` / `familyId` is set. */
  familyId?: string | undefined;
  tag: string;
  /** Free-text subtype refining the tag (required for generic EVEN/FACT). */
  type?: string | undefined;
  value?: string | undefined;
  /** The fact asserts the event did NOT happen (GEDCOM NO). */
  negation?: boolean | undefined;
  /** The event date; a period is a `range` value with `component` and `end`. */
  date?: DateValue | undefined;
  /** Sort date (GEDCOM SDATE): orders the fact when the display date cannot. */
  sortDate?: DateValue | undefined;
  /** The place entity this fact happened at; the raw string stays in `place`. */
  placeId?: string | undefined;
  /** The place as typed/displayed. */
  place?: string | undefined;
  /** Additional places of the event (vendor `_PLAC`). */
  additionalPlaceIds?: string[] | undefined;
  addressId?: string | undefined;
  agency?: string | undefined;
  religiousAffiliation?: string | undefined;
  cause?: string | undefined;
  /** Display sentence template (GEDCOM SENT). */
  sentence?: string | undefined;
  quality?: string | undefined;
  /** Ages at the fact (the subject's, or per partner role on family facts). */
  ages?: FactAge[] | undefined;
  /** Witnesses and other participants. */
  participants?: FactParticipant[] | undefined;
  /** The Family Historian `_FLGS` flags. */
  flags?: FactFlag[] | undefined;
  /** The fact is the primary one of its kind (AGES! `_PRI`). */
  primary?: boolean | undefined;
  /** Families referenced by the event (GEDCOM event-level FAMC). */
  familyLinks?: FactFamilyLink[] | undefined;
  /** The place prefix (vendor `_PPFX`). */
  placePrefix?: string | undefined;
  /** The vendor event number (vendor `_EVN`). */
  eventNumber?: string | undefined;
  birthLength?: string | undefined;
  birthWeight?: string | undefined;
  cemetery?: string | undefined;
  /** The event carries a full recorded name (vendor `_FNA`). */
  fna?: boolean | undefined;
  descriptionAware?: boolean | undefined;
  /** Event coordinates (vendor `_COR`). */
  map?: { latitude: number; longitude: number } | undefined;
}

/** The family an event belongs to (GEDCOM event-level FAMC). */
export interface FactFamilyLink {
  id: string;
  familyId: string;
  /** The parent(s) who adopted the subject (ADOP only): HUSB | WIFE | BOTH. */
  adoptedBy?: 'HUSB' | 'WIFE' | 'BOTH' | undefined;
  phrase?: string | undefined;
  position: number;
}

/** An age at a fact: the subject's (no person/role) or a partner's (HUSB/WIFE). */
export interface FactAge {
  id: string;
  role?: string | undefined;
  bound?: string | undefined;
  years?: number | undefined;
  months?: number | undefined;
  weeks?: number | undefined;
  days?: number | undefined;
  phrase?: string | undefined;
}

/** A witness or participant of a fact: a linked person or a free-text name. */
export interface FactParticipant {
  id: string;
  personId?: string | undefined;
  value?: string | undefined;
  role?: string | undefined;
  position: number;
}

/** A user-defined fact type (custom event/attribute definitions). */
export interface PersonRecord extends RecordTimestamps {
  id: string;
  sex: Sex;
  /** The parser's ISDEAD vital flag: alive | dead; undefined = unknown. */
  deathStatus?: 'alive' | 'dead' | undefined;
  /** The person's own address (GEDCOM INDI.ADDR), shared with other records. */
  addressId?: string | undefined;
  names: PersonName[];
  /** The person's facts (events and attributes), including birth and death. */
  facts: FactRecord[];
}

/** The person's fact with the given tag, if any (e.g. 'BIRT'). */
export function factOf(person: PersonRecord, tag: string): FactRecord | undefined {
  return person.facts.find((fact) => fact.tag === tag);
}

/** The year of the person's fact with the given tag, if known. */
export function factYear(person: PersonRecord | undefined, tag: string): number | undefined {
  return person ? dateYear(factOf(person, tag)?.date?.component) : undefined;
}

/** One partner slot of a family, with its addressable id and details. */
export interface FamilyPartnerLink {
  id: string;
  personId: string;
  preferred?: boolean | undefined;
  date?: DateValue | undefined;
  /** The role phrase on the partner slot (GEDCOM HUSB/WIFE PHRASE). */
  phrase?: string | undefined;
  /** The partner's name as written on the link (vendor `_NAM`). */
  name?: string | undefined;
  /** Civil status of the union (vendor `_ZVST`). */
  civilStatus?: string | undefined;
  /** Marriage number (vendor `_NR`). */
  marriageNumber?: string | undefined;
}

/** One child slot of a family, with its addressable id and link details. */
export interface FamilyChildLink {
  id: string;
  childId: string;
  pedigree?: string | undefined;
  pedigreePhrase?: string | undefined;
  status?: string | undefined;
  statusPhrase?: string | undefined;
  fatherRelation?: string | undefined;
  motherRelation?: string | undefined;
  preferred?: boolean | undefined;
  /** Birth multiplicity as written on the link (vendor `_STAT`). */
  multiplicity?: string | undefined;
}

/** A dated marriage-status entry of a family (GEDCOM-L `_STAT`). */
export interface FamilyMarriageStatus {
  id: string;
  status: string;
  date?: DateValue | undefined;
  placeId?: string | undefined;
}

export interface FamilyRecord extends RecordTimestamps {
  id: string;
  /** The partners, ordered (the first is the "leftmost" in the UI) — projection of `partnerLinks`. */
  partners: string[];
  children: string[];
  /** The ordered partner slots; the repository always fills them. */
  partnerLinks?: FamilyPartnerLink[] | undefined;
  childLinks?: FamilyChildLink[] | undefined;
  preferred?: boolean | undefined;
  sameSex?: boolean | undefined;
  /** Union kind (vendor UTYP). */
  unionKind?: string | undefined;
  /** Union status (vendor `_UST`). */
  unionStatus?: string | undefined;
  /** Marriage beginning/ending status (vendor `_MSTAT`/`_MEND`). */
  marriageBeginStatus?: string | undefined;
  marriageEndStatus?: string | undefined;
  marriageStatuses?: FamilyMarriageStatus[] | undefined;
  /**
   * Free-text family witnesses (vendor `_WITN`/`_GODT`). These are names,
   * not person pointers, and deliberately have no stable row identity in
   * the model: they are not attachment targets. Use `association` for
   * witnesses that need notes, sources or tasks.
   */
  witnesses?: string[] | undefined;
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/**
 * One jurisdiction level of a place name ('Moscow' in 'Moscow, Russia').
 * A place carries several name rows: the official name (one row per
 * jurisdiction) plus translations/phonetic/romanized rows.
 */
export interface PlaceName {
  id: string;
  kind?: 'official' | 'translation' | 'phonetic' | 'romanized' | undefined;
  language?: string | undefined;
  type?: string | undefined;
  position: number;
  value: string;
  /** The period the name was in force (GEDCOM-L NAME.DATE). */
  date?: DateValue | undefined;
  /** An addition to the name (GEDCOM-L NAMC). */
  addition?: string | undefined;
  /** A short form of the name (GEDCOM-L ABBR). */
  abbreviation?: string | undefined;
  abbreviationType?: string | undefined;
}

export interface PlaceRecord extends RecordTimestamps {
  id: string;
  latitude?: number | undefined;
  longitude?: number | undefined;
  verified?: boolean | undefined;
  /** The jurisdiction-type list (GEDCOM PLAC.FORM). */
  form?: string[] | undefined;
  abbreviation?: string | undefined;
  preposition?: string | undefined;
  maidenhead?: string | undefined;
  placeType?: string | undefined;
  names: PlaceName[];
  hierarchy?: Array<{ id: string; parentId: string; type?: string; date?: DateValue }> | undefined;
  postalCodes?: { id: string; code: string; date?: DateValue }[] | undefined;
}

/**
 * Case-folds text for user-facing substring matching. Unicode lowercasing
 * maps word-final Greek sigma to ς, so a query ending in Σ would miss the
 * same letters inside a word; fold it to σ on both sides.
 */
export function foldCase(value: string): string {
  return value.toLowerCase().replaceAll('ς', 'σ');
}

/** The joined display form of a place: jurisdictions smallest first. */
export function placeName(place: PlaceRecord | undefined): string {
  if (!place) {
    return '';
  }
  return place.names
    .filter((name) => name.kind === undefined || name.kind === 'official')
    .sort((a, b) => a.position - b.position)
    .map((name) => name.value)
    .filter((value) => value !== '')
    .join(', ');
}

// ---------------------------------------------------------------------------
// Sources, citations, notes, media
// ---------------------------------------------------------------------------

export interface SourceRecord extends RecordTimestamps {
  id: string;
  title?: string | undefined;
  abbreviation?: string | undefined;
  author?: string | undefined;
  publication?: string | undefined;
  publicationDate?: DateValue | undefined;
  publicationPlace?: string | undefined;
  agency?: string | undefined;
  /** The bibliographic work (7.0 TITL record) this source cites. */
  titleId?: string | undefined;
  /** The verbatim source text (GEDCOM `TEXT`); one text only. */
  text?: string | undefined;
  repositories?:
    | Array<{ id: string; repositoryId: string; callNumbers?: Array<{ id: string; value: string; medium?: string }> }>
    | undefined;
}

/**
 * A source attached to some part of the tree (a person, family, fact, name,
 * …). A task and a note are never targets: a citation is evidence for a
 * genealogical assertion, while a task is a work item that asserts nothing
 * and a note is a leaf annotation. `page` is the location within the source,
 * `quality` the reliability assessment for this claim.
 */
export interface CitationRecord extends RecordTimestamps {
  id: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  page?: string | undefined;
  /** The source extract relevant to this citation (GEDCOM `DATA.TEXT`); one text only. */
  text?: string | undefined;
  quality?: string | undefined;
}

/**
 * The citation fields a caller can supply while creating a citation. The
 * source and target are implied by the creation call.
 */
export type CitationDetails = Pick<CitationRecord, 'page' | 'text' | 'quality'>;

/**
 * A note: a leaf annotation owned by exactly one target. The text is the
 * whole note content; MIME type, languages, translations and a GEDCOM xref
 * are deliberately not stored. Shared GEDCOM notes are copied per target on
 * import, and export writes every note as an inline NOTE.
 */
export interface NoteRecord {
  id: string;
  text: string;
  /** The record this note annotates. */
  targetType: string;
  targetId: string;
  /** Creation instant, epoch milliseconds. */
  createdAt?: number | undefined;
  /** Last text edit instant, epoch milliseconds. */
  updatedAt?: number | undefined;
}

/** A media record attached to some target, with the link's usage details. */
export interface MediaLinkRecord extends RecordTimestamps {
  id: string;
  mediaId: string;
  targetType: string;
  targetId: string;
  crop?: { top?: number; left?: number; height?: number; width?: number } | undefined;
  primary?: boolean | undefined;
}

/**
 * A media record: exactly one file plus zero or more target links. A record
 * without links stays in the library; `targetType`/`targetId` are projections
 * of the first link, kept for the renderer.
 */
export interface MediaRecord extends RecordTimestamps {
  id: string;
  /** The single card title; a GEDCOM FILE.TITL or a record-level TITL. */
  title?: string | undefined;
  /** Project-relative path under the media folder, or an external URL. */
  path: string;
  /** Historical media date (`_DATE`), not the file's EXIF timestamp. */
  date?: DateValue | undefined;
  targetType?: string | undefined;
  targetId?: string | undefined;
  links?: MediaLinkRecord[] | undefined;
}

/**
 * Media extensions the renderer can display directly. This is a capability
 * list, not an ingestion policy: existing projects may still contain these
 * files even though new media is stored as AVIF.
 */
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif'] as const;

/** Input extensions accepted for new media; the stored copy is always AVIF. */
export const MEDIA_INGEST_EXTENSIONS = ['jpg', 'jpeg', 'avif'] as const;

/** The lower-case extension of a local path or URL, without query or fragment. */
function mediaExtension(path: string | undefined): string | undefined {
  if (!path) {
    return undefined;
  }
  const normalized = path.replaceAll('\\', '/');
  const query = isExternalMediaPath(path) ? normalized.search(/[?#]/) : -1;
  const withoutQuery = query === -1 ? normalized : normalized.slice(0, query);
  const segment = withoutQuery.slice(withoutQuery.lastIndexOf('/') + 1);
  const dot = segment.lastIndexOf('.');
  return dot > 0 ? segment.slice(dot + 1).toLowerCase() : undefined;
}

export function isImagePath(path: string | undefined): boolean {
  const extension = mediaExtension(path);
  return extension !== undefined && (IMAGE_EXTENSIONS as readonly string[]).includes(extension);
}

/** True for input files the media ingestion policy accepts. */
export function isIngestMediaPath(path: string | undefined): boolean {
  const extension = mediaExtension(path);
  return extension !== undefined && (MEDIA_INGEST_EXTENSIONS as readonly string[]).includes(extension);
}

/** True when a stored path points inside the project's media folder. */
export function isProjectMediaPath(path: string): boolean {
  const normalized = path.replaceAll('\\', '/');
  return normalized.startsWith('media/') && !normalized.split('/').includes('..');
}

/** True when a stored path is an external URL rather than a project file. */
export function isExternalMediaPath(path: string): boolean {
  return /^(?:https?|ftp|file):\/\//i.test(path.replaceAll('\\', '/'));
}

/**
 * Normalizes a user-entered media link. A missing scheme becomes HTTPS;
 * anything outside HTTP(S) (or an unparsable value) is rejected.
 */
export function normalizeMediaUrl(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  const candidate = trimmed.startsWith('//')
    ? `https:${trimmed}`
    : /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return undefined;
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

/** The last non-empty segment of a slash-separated path, percent-decoded. */
function lastMediaPathSegment(path: string): string | undefined {
  const segments = path
    .replaceAll('\\', '/')
    .split('/')
    .filter((segment) => segment !== '');
  const last = segments[segments.length - 1];
  if (last === undefined) {
    return undefined;
  }
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * The file name part of a local path or URL, percent-decoded for display. A
 * URL without a path falls back to its host name.
 */
export function mediaFileName(path: string): string | undefined {
  if (isExternalMediaPath(path)) {
    try {
      const url = new URL(path);
      return lastMediaPathSegment(url.pathname) ?? (url.hostname === '' ? undefined : url.hostname);
    } catch {
      return undefined;
    }
  }
  return lastMediaPathSegment(path);
}

/** The file name without its last extension, or undefined when nothing is left. */
function mediaTitleFromName(name: string): string | undefined {
  const dot = name.lastIndexOf('.');
  const title = (dot > 0 ? name.slice(0, dot) : name).trim();
  return title === '' ? undefined : title;
}

/**
 * A human title derived from a media file name or URL: `photos/family-1920.jpg`
 * becomes `family-1920`. Host-only URLs keep the host as the title.
 */
export function mediaTitleFromPath(path: string): string | undefined {
  if (isExternalMediaPath(path)) {
    try {
      const url = new URL(path);
      const name = lastMediaPathSegment(url.pathname);
      if (name === undefined) {
        return url.hostname === '' ? undefined : url.hostname;
      }
      return mediaTitleFromName(name);
    } catch {
      return undefined;
    }
  }
  const name = lastMediaPathSegment(path);
  return name === undefined ? undefined : mediaTitleFromName(name);
}

/**
 * The best human-readable name for a media record: its title, or the file
 * name / URL fragment for records that never had one.
 */
export function mediaDisplayName(media: Pick<MediaRecord, 'title' | 'path'>): string | undefined {
  const title = media.title?.trim();
  if (title !== undefined && title !== '') {
    return title;
  }
  return mediaFileName(media.path);
}

/**
 * True when a media card should appear in the UI: a project-relative file or
 * an external URL. External cards render a silent placeholder and are never
 * fetched by the renderer.
 */
export function isVisibleMedia(media: Pick<MediaRecord, 'path'>): boolean {
  return isProjectMediaPath(media.path) || isExternalMediaPath(media.path);
}

// ---------------------------------------------------------------------------
// Repositories, submitters, addresses, header
// ---------------------------------------------------------------------------

/** One address line. The id makes the row a stable attachment target. */
export interface AddressLine {
  id: string;
  value: string;
}

export interface AddressRecord extends RecordTimestamps {
  id: string;
  lines: AddressLine[];
  city?: string | undefined;
  state?: string | undefined;
  postalCode?: string | undefined;
  country?: string | undefined;
}

export interface RepositoryRecord extends RecordTimestamps {
  id: string;
  name: string;
  addressId?: string | undefined;
}

export interface SubmitterRecord extends RecordTimestamps {
  id: string;
  name: string;
  addressId?: string | undefined;
  languages?: string[] | undefined;
}

// ---------------------------------------------------------------------------
// Attachments
// ---------------------------------------------------------------------------

/**
 * A contact detail on a target that GEDCOM can carry one for (see
 * `CONTACT_TARGET_TYPES` in `targetPolicy.ts`). `kind` is deliberately open:
 * every kind is offered on every supported target, and unknown values survive
 * a round trip. `www` is the canonical website kind; `url` is a legacy alias.
 */
export interface ContactRecord {
  id: string;
  targetType: string;
  targetId: string;
  kind: string;
  value: string;
}

/** A submitter link: contributor or an ANCI/DESI research interest. */
export interface SubmitterLink {
  id: string;
  submitterId: string;
  targetType: string;
  targetId: string;
  /** Missing on legacy/caller snapshots means an ordinary contributor. */
  kind?: 'contributor' | 'ancestor_interest' | 'descendant_interest' | undefined;
}

/** Attachments of a target nested inside a larger snapshot (e.g. a media record). */
export interface NestedAttachmentSnapshot {
  targetType: string;
  targetId: string;
  attachments: AttachmentsSnapshot;
}

/** Everything attached to one target, for op snapshots and cascades. */
export interface AttachmentsSnapshot {
  notes: NoteRecord[];
  citations: CitationRecord[];
  /** Attachments of citations that would be deleted with this target. */
  citationAttachments: NestedAttachmentSnapshot[];
  mediaLinks: Array<{ media: MediaRecord; link: MediaLinkRecord }>;
  /** Attachments of media records that would be deleted with this target. */
  mediaAttachments: NestedAttachmentSnapshot[];
  contacts: ContactRecord[];
  /** Task links targeting this record; the tasks themselves survive. */
  taskLinks: TaskTargetLink[];
  submitterLinks: SubmitterLink[];
}

export function emptyAttachments(): AttachmentsSnapshot {
  return {
    notes: [],
    citations: [],
    citationAttachments: [],
    mediaLinks: [],
    mediaAttachments: [],
    contacts: [],
    taskLinks: [],
    submitterLinks: [],
  };
}

// ---------------------------------------------------------------------------
// Relations and the research layer
// ---------------------------------------------------------------------------

/** A GEDCOM ASSO: a person association or a family↔person association. */
export interface AssociationRecord {
  id: string;
  /** The owning person (INDI.ASSO); exactly one of personId/familyId is set. */
  personId?: string | undefined;
  /** The owning family (FAM.ASSO); exactly one of personId/familyId is set. */
  familyId?: string | undefined;
  otherPersonId: string;
  role?: string | undefined;
  relationship?: string | undefined;
  phrase?: string | undefined;
  primary?: boolean | undefined;
  specificType?: string | undefined;
  confidence?: string | undefined;
  /** The period of the association; a range value when both bounds are known. */
  period?: DateValue | undefined;
}

/** The canonical task statuses, in UI order. */
export const TASK_STATUSES = ['open', 'waiting', 'in-progress', 'closed'] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

/**
 * Vendor spellings mapped onto the canonical statuses. The key is the
 * lowercased value with spaces, hyphens, and underscores removed, so
 * `InProgress`, `in-progress`, and `in progress` share one entry. The
 * GEDCOM corpus uses `Open`, `Completed`, `INPROGRESS`, and `InProgress`.
 */
const TASK_STATUS_ALIASES: Readonly<Record<string, TaskStatus>> = {
  open: 'open',
  opened: 'open',
  new: 'open',
  notstarted: 'open',
  waiting: 'waiting',
  pending: 'waiting',
  onhold: 'waiting',
  hold: 'waiting',
  deferred: 'waiting',
  blocked: 'waiting',
  inprogress: 'in-progress',
  progress: 'in-progress',
  started: 'in-progress',
  active: 'in-progress',
  wip: 'in-progress',
  working: 'in-progress',
  closed: 'closed',
  completed: 'closed',
  complete: 'closed',
  done: 'closed',
  finished: 'closed',
  resolved: 'closed',
};

/** Map a known vendor spelling to a canonical status; unknown text has no mapping. */
export function canonicalizeTaskStatus(status: string | undefined): TaskStatus | undefined {
  if (status === undefined) {
    return undefined;
  }
  const key = status
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  return Object.prototype.hasOwnProperty.call(TASK_STATUS_ALIASES, key) ? TASK_STATUS_ALIASES[key] : undefined;
}

/** Unknown, empty, and missing statuses mean open. */
export function normalizeTaskStatus(status: string | undefined): TaskStatus {
  return canonicalizeTaskStatus(status) ?? 'open';
}

/** The canonical task priorities, in UI order. */
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/**
 * Unknown, empty, and missing priorities mean medium. The GEDCOM corpus uses
 * both words (`HIGH`, `High`, `normal`) and the numeric 1–9 scale, where 1 is
 * the highest priority and 9 the lowest.
 */
export function normalizeTaskPriority(priority: string | undefined): TaskPriority {
  const trimmed = priority?.trim();
  if (trimmed === undefined || trimmed === '') {
    return 'medium';
  }
  if (/^\d+$/.test(trimmed)) {
    const value = Number(trimmed);
    if (value === 0) {
      return 'medium';
    }
    if (value <= 3) {
      return 'high';
    }
    if (value <= 6) {
      return 'medium';
    }
    return 'low';
  }
  const key = trimmed.toLowerCase().replace(/[\s_-]+/g, '');
  if (key === 'low' || key === 'minor') {
    return 'low';
  }
  if (key === 'high' || key === 'urgent' || key === 'critical') {
    return 'high';
  }
  return 'medium';
}

/** A polymorphic reference to one tree row. */
export interface TargetRef {
  targetType: string;
  targetId: string;
}

/** A link from a task to one related record. */
export interface TaskTargetLink extends TargetRef {
  id: string;
  taskId: string;
}

/**
 * A task, linked to any number of entities or free-standing.
 *
 * Dóru deliberately has no direct task-to-repository field: the GEDCOM `TODO`
 * `REPO` slot is imported as an ordinary repository target in `targets` and is
 * not written back on export. A task whose only target is a repository is
 * therefore omitted from GEDCOM export. Task category, locality, title, type,
 * and result text (`_CAT`, `_LOCL`, `_TTIL`, `TYPE`, and `DATA`) are parsed by
 * `@doru/gedcom` but ignored by the import/export boundary.
 */
export interface TaskRecord {
  id: string;
  text: string;
  /** The records this task relates to; empty for a free-standing task. */
  targets: TaskTargetLink[];
  /** Canonical priorities; unknown, empty, and missing values mean medium. */
  priority?: string | undefined;
  /** Canonical statuses; unknown, empty, and missing values mean open. */
  status?: string | undefined;
  /** Creation instant, epoch milliseconds. Set once when the task is created. */
  createdAt?: number | undefined;
  /** Last content edit instant, epoch milliseconds. */
  updatedAt?: number | undefined;
  /** The user-chosen reminder instant, epoch milliseconds. */
  remindAt?: number | undefined;
}

/** A bibliographic work (GEDCOM 7.0 TITL record), cited by sources. */
export interface TitleRecord extends RecordTimestamps {
  id: string;
  name?: string | undefined;
  author?: string | undefined;
  publisher?: string | undefined;
  series?: string | undefined;
  abbreviation?: string | undefined;
  repositoryId?: string | undefined;
  callNumber?: string | undefined;
  sequence?: number | undefined;
}

// ---------------------------------------------------------------------------
// Whole-tree helpers
// ---------------------------------------------------------------------------

/**
 * The whole tree as plain maps — the shape the validator and one-shot
 * analyses consume. The repository builds it on demand.
 */
export interface TreeDocument {
  persons: Map<string, PersonRecord>;
  families: Map<string, FamilyRecord>;
}

export function emptyDocument(): TreeDocument {
  return { persons: new Map(), families: new Map() };
}
