/**
 * The tree domain model shared by the database layer, the operation layer
 * and the renderer (over IPC). Pure data shapes plus a handful of helpers;
 * no database or UI code lives here.
 */

import type { FactType } from './factTypes';

export * from './targetPolicy';

export type Sex = 'M' | 'F' | 'X' | 'U';

// ---------------------------------------------------------------------------
// Record timestamps
// ---------------------------------------------------------------------------

/**
 * Operational timestamps shared by every addressable record that carries
 * them. They are Dóru-local epoch-millisecond instants, not genealogical
 * dates and not a change log: `createdAt` records the first write (the
 * GEDCOM creation date when import can parse one, otherwise the import
 * instant), and `updatedAt` the last content edit of the aggregate,
 * including a nested fact. Attachment changes do not update it.
 */
export interface RecordTimestamps {
  /** Creation instant, epoch milliseconds. */
  createdAt: number;
  /** Last content edit instant, epoch milliseconds. */
  updatedAt: number;
}

/** A new record as callers supply it: timestamps are optional until stamped. */
export type NewRecord<T extends RecordTimestamps> = Omit<T, keyof RecordTimestamps> & {
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
};

/** Fills missing timestamps for a record entering storage. */
export function stampStoredRecord<T extends RecordTimestamps>(
  record: NewRecord<T>,
  existing?: Partial<RecordTimestamps>,
  now = Date.now(),
): T {
  const createdAt = record.createdAt ?? existing?.createdAt ?? now;
  const updatedAt = record.updatedAt ?? existing?.updatedAt ?? createdAt;
  return { ...record, createdAt, updatedAt } as T;
}

/**
 * Stamps a new record. An explicit `createdAt` is kept (GEDCOM import and
 * undo restore pass one); `updatedAt` always starts at `now`.
 */
export function stampNewRecord<T extends object>(record: T, now: number): T & RecordTimestamps {
  const timestamps = record as Partial<RecordTimestamps>;
  return { ...record, createdAt: timestamps.createdAt ?? now, updatedAt: now };
}

/**
 * Stamps an edit: the stored creation instant survives, the edit instant is
 * always the application's clock rather than a caller-supplied value.
 */
export function stampRecordEdit<T extends RecordTimestamps>(before: T, after: NewRecord<T>, now: number): T {
  return { ...after, createdAt: before.createdAt, updatedAt: now } as T;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/**
 * The form of a date assertion, i.e. which GEDCOM date production it came
 * from. `about`, `calculated` and `estimated` are the three approximation
 * kinds (GEDCOM ABT/CAL/EST); `range` is `BET … AND …`; `period` is an
 * open or closed `FROM … TO …`.
 */
export type DateKind = 'exact' | 'about' | 'calculated' | 'estimated' | 'before' | 'after' | 'range' | 'period';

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
  /** The primary date; absent for an empty value. */
  component?: DateComponent | undefined;
  /** The end bound for `range` and `period`; it shares the date's calendar. */
  end?: DateComponent | undefined;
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
      return undefined;
    }
    return { kind, end: endComponent };
  }
  if (end === undefined) {
    if (kind === 'period') {
      if (start.end !== undefined) {
        return { ...start, kind: 'period' };
      }
      const component = start.component ?? start.end;
      return component !== undefined ? { kind: 'period', component } : undefined;
    }
    return start;
  }
  if (end.component === undefined && end.end === undefined) {
    if (start.kind !== kind || start.end === undefined) {
      // A secondary date without a bound adds nothing.
      return start;
    }
    return {
      kind,
      ...(start.component !== undefined ? { component: start.component } : {}),
      end: start.end,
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
      return undefined;
    }
    return kind === 'period' ? { kind: 'period', component } : start;
  }
  if (startComponent?.year === undefined) {
    return { kind, end: endComponent };
  }
  return {
    kind,
    ...(start.component !== undefined ? { component: start.component } : {}),
    end: endComponent,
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
        }
      : undefined;
  const end =
    date.end !== undefined
      ? {
          kind: 'exact' as const,
          ...(date.calendar !== undefined ? { calendar: date.calendar } : {}),
          component: date.end,
        }
      : undefined;
  return {
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  };
}

// ---------------------------------------------------------------------------
// Persons, families, facts
// ---------------------------------------------------------------------------

/**
 * The structured parts of one name. The fields correspond to the GEDCOM name
 * piece kinds: NPFX, the first GIVN, the remaining GIVN (`middleName` is a
 * Dóru projection, not a GEDCOM tag), SPFX, SURN, NSFX and NICK. The vendor
 * patronymic (GEDKeeper's `_PATN`/`_PATR`) is kept as a structured part too:
 * it participates in the display payload but stays a separate GEDCOM child.
 */
export interface NameParts {
  /** NPFX — a title or prefix before the given name. */
  namePrefix?: string | undefined;
  /** The first GIVN. */
  givenName?: string | undefined;
  /** Every GIVN after the first, joined into one display string. */
  middleName?: string | undefined;
  /** The vendor patronymic kept verbatim (`_PATN`/`_PATR`). */
  patronymic?: string | undefined;
  /** SPFX — a non-indexing surname prefix (von, de, …). */
  surnamePrefix?: string | undefined;
  /** SURN — the family name. */
  surname?: string | undefined;
  /** NSFX — a suffix after the given and surname parts. */
  nameSuffix?: string | undefined;
  /** NICK — a descriptive or familiar name. */
  nickname?: string | undefined;
}

/**
 * The display payload rebuilt from the fields: NPFX + GIVN + middle GIVN +
 * patronymic + SPFX + SURN + NSFX. NICK is not part of the spoken name and
 * stays out of the payload. The GEDCOM NAME payload keeps the standard order
 * and writes the patronymic as a separate `_PATN` child.
 */
export function namePayload(name: NameParts): string {
  return [
    name.namePrefix,
    name.givenName,
    name.middleName,
    name.patronymic,
    name.surnamePrefix,
    name.surname,
    name.nameSuffix,
  ]
    .map((value) => (value ?? '').trim())
    .filter((value) => value !== '')
    .join(' ');
}

/**
 * The name-type vocabulary the tree offers. An untyped name (`type`
 * undefined) is the ordinary hand-entered default and is not part of this
 * list. The values are the GEDCOM 7 `NAME.TYPE` enum except `OTHER`, plus
 * `religious`: GEDCOM has no enum value for it, so it travels as a
 * user-defined `TYPE` value on 5.5.1 and as `OTHER` + `PHRASE` on 7.0.
 * Unknown incoming types are rejected; GEDCOM import canonizes them to `aka`.
 */
export const NAME_TYPES = ['birth', 'maiden', 'married', 'immigrant', 'aka', 'professional', 'religious'] as const;

export type NameType = (typeof NAME_TYPES)[number];

/**
 * One name of a person. A person can carry several names (birth name,
 * married name, alias, …); every name is a top-level `person_name` row with
 * flat structured parts and no nested variants. `id` keeps the name
 * addressable across edits; names are not attachment targets.
 *
 * `type` is the name-type vocabulary used by the tree (see `NAME_TYPES`).
 * Names are an unordered set: no stored order and no primary flag — the
 * display order and the default name are derived (see `compareNames`).
 */
export interface PersonName extends NameParts {
  id: string;
  /** The mapped NAME.TYPE; undefined = the default name. */
  type?: string | undefined;
}

/** The minimal shape the name ordering helpers need. */
export type NameOrderable = NameParts & {
  type?: string | undefined;
  id?: string | undefined;
};

/**
 * The display rank of a name type. An untyped name is the ordinary
 * hand-entered default and ranks first; a birth name follows. The rest run
 * from the most identity-bearing to the least. Comparison is
 * case-insensitive so a `Birth` still ranks as `birth`.
 */
export function nameTypeRank(type: string | undefined): number {
  switch ((type ?? '').trim().toLowerCase()) {
    case '':
      return 0;
    case 'birth':
      return 1;
    case 'maiden':
      return 2;
    case 'married':
      return 3;
    case 'immigrant':
      return 4;
    case 'aka':
      return 5;
    case 'professional':
      return 6;
    case 'religious':
      return 7;
    default:
      return 8;
  }
}

/**
 * The canonical name order: type rank, then the case-folded payload (so
 * `middleName` participates as a tie-break), then the id. Two names with the
 * same type and payload are ordered stably by their addressable id.
 */
export function compareNames(a: NameOrderable, b: NameOrderable): number {
  const byRank = nameTypeRank(a.type) - nameTypeRank(b.type);
  if (byRank !== 0) {
    return byRank;
  }
  const aPayload = foldCase(namePayload(a));
  const bPayload = foldCase(namePayload(b));
  if (aPayload !== bPayload) {
    return aPayload < bPayload ? -1 : 1;
  }
  const aId = a.id ?? '';
  const bId = b.id ?? '';
  if (aId !== bId) {
    return aId < bId ? -1 : 1;
  }
  return 0;
}

/** Returns the names in canonical order without mutating the input. */
export function sortNames<T extends NameOrderable>(names: readonly T[]): T[] {
  return [...names].sort(compareNames);
}

/**
 * The name shown for the person: the canonically first name with a non-empty
 * display payload. When every name has an empty payload (for example only a
 * nickname or a vendor title is stored), the canonically first name is
 * returned.
 */
export function defaultName<T extends NameOrderable>(names: readonly T[]): T | undefined {
  let best: T | undefined;
  let bestHasPayload = false;
  for (const name of names) {
    const hasPayload = namePayload(name) !== '';
    if (
      best === undefined ||
      (hasPayload && !bestHasPayload) ||
      (hasPayload === bestHasPayload && compareNames(name, best) < 0)
    ) {
      best = name;
      bestHasPayload = hasPayload;
    }
  }
  return best;
}

/**
 * The stored display form of a person: the canonically first name with a
 * non-empty payload, or `undefined` when the person record is missing or has
 * no usable name. The value is returned as stored; the UI layer substitutes
 * its localized placeholder. It never falls back to the record id.
 */
export function personDisplayName(person: Pick<PersonRecord, 'names'> | undefined): string | undefined {
  if (person === undefined) {
    return undefined;
  }
  const name = defaultName(person.names);
  if (name === undefined) {
    return undefined;
  }
  const payload = namePayload(name);
  return payload !== '' ? payload : undefined;
}

/** Which parent(s) in a family adopted the subject (GEDCOM `ADOP`). */
export type FactAdoptedBy = 'HUSB' | 'WIFE' | 'BOTH';

/**
 * A fact about a person or a family: a life event (birth, death, marriage)
 * or an attribute (occupation, residence). `type` names the kind — one of the
 * concrete GEDCOM 7 event/attribute tags ('BIRT', 'DEAT', 'MARR', 'OCCU', …);
 * generic `EVEN`/`FACT` containers and their subtypes are not stored. `value`
 * holds the payload — an attribute value, a free-text description, or the
 * assertion marker on events.
 *
 * The record stores the GEDCOM 7 event/attribute core that Dóru models.
 * Event-level vendor fields, the `SDATE` sorting hint, ages and event
 * participants are parsed by `@doru/gedcom` but deliberately dropped here.
 */
export interface FactRecord {
  id: string;
  /** The owning person; exactly one of `personId` / `familyId` is set. */
  personId?: string | undefined;
  /** The owning family; exactly one of `personId` / `familyId` is set. */
  familyId?: string | undefined;
  /** The family an event belongs to (GEDCOM event-level FAMC, 0:1). */
  eventFamilyId?: string | undefined;
  /** The parent(s) who adopted the subject (ADOP only). */
  adoptedBy?: FactAdoptedBy | undefined;
  /** The ADOP.FAMC phrase of the event family reference. */
  adoptionPhrase?: string | undefined;
  /** The concrete GEDCOM 7 event or attribute tag. */
  type: FactType;
  value?: string | undefined;
  /** The fact asserts the event did NOT happen (GEDCOM NO). */
  negation?: boolean | undefined;
  /** The event date; a period is a `range` value with `component` and `end`. */
  date?: DateValue | undefined;
  /** The place entity this fact happened at. */
  placeId?: string | undefined;
  addressId?: string | undefined;
  agency?: string | undefined;
  religiousAffiliation?: string | undefined;
  cause?: string | undefined;
}

/** A user-defined fact type (custom event/attribute definitions). */
export interface PersonRecord extends RecordTimestamps {
  id: string;
  sex: Sex;
  names: PersonName[];
  /** The person's facts (events and attributes), including birth and death. */
  facts: FactRecord[];
}

/**
 * The life status summarized from the person's death facts. A positive
 * `DEAT` fact means dead. Without one, a date-less negated `DEAT`
 * (`NO DEAT`) means alive: a dated negation only covers its period and
 * leaves the summary unknown. Without a date-less negation the status is
 * unknown. Conflicting facts are allowed evidence, and a positive assertion
 * wins the summary.
 */
export type DeathStatus = 'alive' | 'dead';

/** The summary life status of a person (see `DeathStatus`). */
export function deathStatusOf(person: NewRecord<PersonRecord>): DeathStatus | undefined {
  if (person.facts.some((fact) => fact.type === 'DEAT' && fact.negation !== true)) {
    return 'dead';
  }
  if (person.facts.some((fact) => fact.type === 'DEAT' && fact.negation === true && fact.date === undefined)) {
    return 'alive';
  }
  return undefined;
}

/**
 * The person's asserting fact with the given type, if any (e.g. 'BIRT').
 * Negated facts (`NO DEAT` and other `NO` claims) are skipped; use
 * `negatedFactOf` to find those.
 */
export function factOf(person: NewRecord<PersonRecord>, type: FactType): FactRecord | undefined {
  return person.facts.find((fact) => fact.type === type && fact.negation !== true);
}

/** The person's negated fact with the given type, if any. */
export function negatedFactOf(person: NewRecord<PersonRecord>, type: FactType): FactRecord | undefined {
  return person.facts.find((fact) => fact.type === type && fact.negation === true);
}

/** The year of the person's asserting fact with the given type, if known. */
export function factYear(person: NewRecord<PersonRecord> | undefined, type: FactType): number | undefined {
  return person ? dateYear(factOf(person, type)?.date?.component) : undefined;
}

/** One partner slot of a family, with its addressable id. */
export interface FamilyPartnerLink {
  id: string;
  personId: string;
}

/** One child slot of a family, with its addressable id and link details. */
export interface FamilyChildLink {
  id: string;
  childId: string;
  /** The relation of the child to the first partner in the derived order (slot 0): birth | adopted | foster | step. */
  parent1Relation?: string | undefined;
  /** The relation of the child to the second partner in the derived order (slot 1): birth | adopted | foster | step. */
  parent2Relation?: string | undefined;
}

export interface FamilyRecord extends RecordTimestamps {
  id: string;
  /**
   * The partners in the derived display/export order — projection of
   * `partnerLinks`, never a stored position.
   */
  partners: string[];
  /** The children in the derived display/export order — projection of `childLinks`. */
  children: string[];
  /** The partner slots in the derived display/export order. */
  partnerLinks?: FamilyPartnerLink[] | undefined;
  /** The child slots in the derived display/export order. */
  childLinks?: FamilyChildLink[] | undefined;
}

/** One partner slot of a family as the label builder consumes it. */
export interface FamilyDisplayPartner {
  personId: string;
  /** Whether the person record exists in the current snapshot. */
  present: boolean;
  /** The stored person name, or undefined when missing or unnamed. */
  name: string | undefined;
}

/** The raw data the UI layer turns into a localized family label. */
export interface FamilyDisplayNameParts {
  partners: FamilyDisplayPartner[];
  /** The first child with a usable name, used when the family has no partners. */
  childName: string | undefined;
}

/**
 * Raw family label parts: partner presence and names, plus the first named
 * child fallback. No placeholders live here — the UI layer supplies localized
 * text for missing records and unnamed partners.
 */
export function familyDisplayNameParts(
  family: Pick<FamilyRecord, 'partners' | 'children'> & Partial<NewRecord<FamilyRecord>>,
  personById: ReadonlyMap<string, Pick<PersonRecord, 'names'>>,
): FamilyDisplayNameParts {
  const partners = family.partners.map((personId) => {
    const person = personById.get(personId);
    return {
      personId,
      present: person !== undefined,
      name: personDisplayName(person),
    };
  });
  let childName: string | undefined;
  for (const childId of family.children) {
    const name = personDisplayName(personById.get(childId));
    if (name !== undefined) {
      childName = name;
      break;
    }
  }
  return { partners, childName };
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

/**
 * A place row. `place` is the full place text as imported or typed; the four
 * structured fields are optional refinements that are joined after it on
 * export. The order is fixed; empty fields are omitted.
 */
export interface PlaceRecord extends RecordTimestamps {
  id: string;
  /** The full place text (GEDCOM PLAC payload). */
  place: string;
  municipality?: string | undefined;
  county?: string | undefined;
  state?: string | undefined;
  country?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

/** The text fields of a place; enough to build its display text. */
export type PlaceNameParts = Pick<PlaceRecord, 'place'> & {
  id?: string | undefined;
  municipality?: string | undefined;
  county?: string | undefined;
  state?: string | undefined;
  country?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
};

/** The non-empty place fields in export order. */
export function placeLines(place: PlaceNameParts): string[] {
  return [place.place, place.municipality, place.county, place.state, place.country]
    .map((value) => value?.trim() ?? '')
    .filter((value) => value !== '');
}

/** The field labels matching the non-empty place fields, in the same order. */
export function placeFieldLabels(place: NewRecord<PlaceRecord>): string[] {
  return [
    ['Place', place.place],
    ['Municipality', place.municipality],
    ['County', place.county],
    ['State', place.state],
    ['Country', place.country],
  ]
    .filter(([, value]) => (value ?? '').trim() !== '')
    .map(([label]) => label as string);
}

/**
 * Case-folds text for user-facing substring matching. Unicode lowercasing
 * maps word-final Greek sigma to ς, so a query ending in Σ would miss the
 * same letters inside a word; fold it to σ on both sides.
 */
export function foldCase(value: string): string {
  return value.toLowerCase().replaceAll('ς', 'σ');
}

/** The joined display form of a place: non-empty fields smallest first. */
export function placeName(place: PlaceNameParts | undefined): string {
  return place ? placeLines(place).join(', ') : '';
}

/**
 * The stored display form of a place, or undefined when the record is
 * missing or every place field is empty.
 */
export function placeDisplayName(place: PlaceNameParts | undefined): string | undefined {
  const name = placeName(place);
  return name === '' ? undefined : name;
}

// ---------------------------------------------------------------------------
// Sources, citations, notes, media
// ---------------------------------------------------------------------------

export interface SourceRecord extends RecordTimestamps {
  id: string;
  /** The source title (GEDCOM `SOUR.TITL`); vendor `TITL` records are flattened here. */
  title?: string | undefined;
  abbreviation?: string | undefined;
  author?: string | undefined;
  publication?: string | undefined;
  publicationDate?: DateValue | undefined;
  publicationPlace?: string | undefined;
  agency?: string | undefined;
  /** The one repository that holds this source (GEDCOM `SOUR.REPO`; first wins). */
  repositoryId?: string | undefined;
  /** The verbatim source text (GEDCOM `TEXT`); one text only. */
  text?: string | undefined;
}

/**
 * The stored display form of a source: its title as stored, or undefined
 * when the record is missing or the title is empty.
 */
export function sourceDisplayName(source: Pick<SourceRecord, 'title'> | undefined): string | undefined {
  const title = source?.title;
  return title === undefined || title === '' ? undefined : title;
}

/**
 * The GEDCOM `QUAY` values Dóru stores. The standard has four levels 0–3;
 * the non-standard GEDBAS level 4 and `_`-prefixed extension values are
 * deliberately dropped on import.
 */
export const CITATION_QUALITY_VALUES = [0, 1, 2, 3] as const;

/** A stored citation reliability assessment (GEDCOM `QUAY`). */
export type CitationQuality = (typeof CITATION_QUALITY_VALUES)[number];

/** Whether a runtime value is one of the four standard citation qualities. */
export function isCitationQuality(value: unknown): value is CitationQuality {
  return value === 0 || value === 1 || value === 2 || value === 3;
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
  quality?: CitationQuality | undefined;
}

/**
 * The citation fields a caller can supply while creating a citation. The
 * source and target are implied by the creation call.
 */
export type CitationDetails = Pick<CitationRecord, 'page' | 'text' | 'quality'>;

/**
 * The stored display form of a citation: the label of its source when the
 * source exists, or undefined when the citation or source is missing. The
 * UI layer substitutes the source or citation placeholder.
 */
export function citationDisplayName(
  citation: Pick<CitationRecord, 'sourceId'> | undefined,
  source: Pick<SourceRecord, 'title'> | undefined,
): string | undefined {
  if (citation === undefined || source === undefined) {
    return undefined;
  }
  return sourceDisplayName(source);
}

/**
 * A note: a leaf annotation owned by exactly one target. The text is the
 * whole note content; MIME type, languages, translations and a GEDCOM xref
 * are deliberately not stored. Shared GEDCOM notes are copied per target on
 * import, and export writes every note as an inline NOTE.
 */
export interface NoteRecord extends RecordTimestamps {
  id: string;
  text: string;
  /** The record this note annotates. */
  targetType: string;
  targetId: string;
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

export type NewMediaLinkRecord = NewRecord<MediaLinkRecord>;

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

export type NewMediaRecord = Omit<NewRecord<MediaRecord>, 'links'> & {
  links?: NewMediaLinkRecord[] | undefined;
};

/**
 * Media extensions the renderer can display directly. Every local file is
 * stored as AVIF; remote URLs keep their own extension.
 */
export const IMAGE_EXTENSIONS = ['avif'] as const;

/** Image extensions recognized in external media URLs (not local storage). */
export const REMOTE_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif'] as const;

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

/** True for an external URL whose path has an image extension. */
export function isRemoteImagePath(path: string | undefined): boolean {
  if (path === undefined || !isExternalMediaPath(path)) {
    return false;
  }
  const extension = mediaExtension(path);
  return extension !== undefined && (REMOTE_IMAGE_EXTENSIONS as readonly string[]).includes(extension);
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
 * The stored display form of a media record: its title as stored, or
 * undefined when the record is missing or untitled. Paths, file names and
 * URLs are never shown as names.
 */
export function mediaDisplayName(media: Pick<MediaRecord, 'title'> | undefined): string | undefined {
  const title = media?.title;
  return title === undefined || title === '' ? undefined : title;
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
// Repositories, addresses, header
// ---------------------------------------------------------------------------

/**
 * A postal address: the GEDCOM 7 ADDR payload as one multiline text, plus the
 * optional CITY/STAE/POST/CTRY pieces used for indexing and sorting. The
 * deprecated ADR1-3 line copies are not stored.
 */
export interface AddressRecord extends RecordTimestamps {
  id: string;
  address?: string | undefined;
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

/** The stored display form of a repository: its name, or undefined when empty. */
export function repositoryDisplayName(repository: Pick<RepositoryRecord, 'name'> | undefined): string | undefined {
  const name = repository?.name;
  return name === undefined || name === '' ? undefined : name;
}

/** Normalize an address fragment for component comparisons. */
function normalizeAddressFragment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * The comma- or newline-delimited components of an address payload, plus
 * every consecutive join of those components. Joins matter when a structured
 * value itself contains a comma, as in `Washington, D.C.`.
 */
function addressComponents(payload: string): string[] {
  const parts = payload
    .split(/[,\n]+/)
    .map(normalizeAddressFragment)
    .filter((part) => part !== '');
  const components = new Set<string>();
  for (let start = 0; start < parts.length; start += 1) {
    for (let end = start + 1; end <= parts.length; end += 1) {
      components.add(parts.slice(start, end).join(' '));
    }
  }
  return [...components];
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) {
    return [items.slice()];
  }
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

/**
 * True when a structured part is already represented by a whole payload
 * component. Components may combine several structured parts, as in
 * `UT 84150 USA`, so permutations of the other parts are checked too. Matching
 * whole components keeps a street `12 New York Avenue` from suppressing the
 * separate `New York` city.
 */
function payloadContainsPart(
  payload: string,
  part: string | undefined,
  structuredParts: ReadonlyArray<string | undefined>,
): boolean {
  if (part === undefined || part.trim() === '') {
    return true;
  }
  const components = new Set(addressComponents(payload));
  const normalizedPart = normalizeAddressFragment(part);
  if (components.has(normalizedPart)) {
    return true;
  }
  const parts = [
    ...new Set(
      structuredParts
        .map((value) => (value === undefined ? '' : normalizeAddressFragment(value)))
        .filter((value) => value !== ''),
    ),
  ];
  for (let mask = 1; mask < 1 << parts.length; mask += 1) {
    const subset = parts.filter((_, index) => (mask & (1 << index)) !== 0);
    for (const permutation of permutations(subset)) {
      if (!permutation.includes(normalizedPart)) {
        continue;
      }
      if (components.has(permutation.join(' '))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * The one-line display form of an address: the formatted payload plus any
 * structured parts the payload does not already contain. Real GEDCOM files
 * often carry only the street in ADDR and put the city/country in CITY/CTRY,
 * so the structured pieces must not be dropped just because a payload exists.
 */
export function formatAddress(address: NewRecord<AddressRecord> | undefined): string {
  if (!address) {
    return '';
  }
  const payload = address.address?.trim();
  if (payload === undefined || payload === '') {
    return [address.city, address.state, address.postalCode, address.country]
      .filter((part) => part !== undefined && part.trim() !== '')
      .join(', ');
  }
  const base = payload.replace(/\n+/g, ', ');
  const structured = [address.city, address.state, address.postalCode, address.country];
  const missing = structured.filter(
    (part) => part !== undefined && part !== '' && !payloadContainsPart(base, part, structured),
  );
  return [base, ...missing].join(', ');
}

/**
 * The stored display form of an address: its one-line formatted text, or
 * undefined when the record is missing or has no address fields.
 */
export function addressDisplayName(address: NewRecord<AddressRecord> | undefined): string | undefined {
  const text = formatAddress(address);
  return text === '' ? undefined : text;
}

// ---------------------------------------------------------------------------
// Attachments
// ---------------------------------------------------------------------------

/**
 * A contact detail on a target that GEDCOM can carry one for (see
 * `CONTACT_TARGET_TYPES` in `targetPolicy.ts`). `kind` is deliberately open:
 * every kind is offered on every supported target, and unknown values survive
 * a round trip. `www` is the canonical website kind.
 */
export interface ContactRecord extends RecordTimestamps {
  id: string;
  targetType: string;
  targetId: string;
  kind: string;
  value: string;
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
  };
}

// ---------------------------------------------------------------------------
// Relations and the research layer
// ---------------------------------------------------------------------------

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
 * Dóru deliberately has no task-to-repository link: repositories are only
 * note and contact targets. The GEDCOM `TODO` `REPO` slot is parsed by
 * `@doru/gedcom` but ignored on import, and is not written on export. Task
 * category, locality, title, type, and result text (`_CAT`, `_LOCL`, `_TTIL`,
 * `TYPE`, and `DATA`) are also parsed but ignored by the import/export
 * boundary.
 */
export interface TaskRecord extends RecordTimestamps {
  id: string;
  text: string;
  /** The records this task relates to; empty for a free-standing task. */
  targets: TaskTargetLink[];
  /** Canonical priorities; unknown, empty, and missing values mean medium. */
  priority?: string | undefined;
  /** Canonical statuses; unknown, empty, and missing values mean open. */
  status?: string | undefined;
  /** The user-chosen reminder instant, epoch milliseconds. */
  remindAt?: number | undefined;
}

/** The stored display form of a task: its text as stored, or undefined when empty. */
export function taskDisplayName(task: Pick<TaskRecord, 'text'> | undefined): string | undefined {
  const text = task?.text;
  return text === undefined || text === '' ? undefined : text;
}

// ---------------------------------------------------------------------------
// Family-aware relative creation
// ---------------------------------------------------------------------------

/** A relative that can be created from a person card on the canvas. */
export type RelativeRelation = 'child' | 'spouse' | 'parent' | 'sibling';

/**
 * The family context for a quick-add operation. `family` links to an existing
 * union; `new-union` creates a union around the anchor; `new-parent-family`
 * creates a parent family for a child.
 */
export type FamilyTarget =
  | { kind: 'family'; familyId: string }
  | { kind: 'new-union'; anchorPersonId: string }
  | { kind: 'new-parent-family'; childId: string };

export interface RelativeIntent {
  relation: RelativeRelation;
  anchorPersonId: string;
  target: FamilyTarget;
}

// ---------------------------------------------------------------------------
// Whole-tree helpers
// ---------------------------------------------------------------------------

/**
 * The whole tree as plain maps — the shape the validator and one-shot
 * analyses consume. The repository builds it on demand.
 */
export interface GenealogyDocument {
  persons: Map<string, PersonRecord>;
  families: Map<string, FamilyRecord>;
}

export function emptyDocument(): GenealogyDocument {
  return { persons: new Map(), families: new Map() };
}
