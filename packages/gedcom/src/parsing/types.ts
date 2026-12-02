/**
 * Strict parsers for the GEDCOM payload data types (chapter 2 of both
 * specifications). Each parser accepts the version's lexical form and
 * produces the model value; every deviation is a typed error.
 */

import type { SourcePosition } from '../errors';
import { DOCUMENT_START, fail } from '../errors';
import type {
  AgeBound,
  AgeValue,
  Calendar,
  DateApprox,
  DateBound,
  DateExact,
  DateFields,
  DatePeriodValue,
  DateRange,
  DateValue,
  EmptyDateValue,
  Epoch,
  ExtensionTag,
  GedcomMonth,
  GregorianMonth,
  Latitude,
  ListText,
  Longitude,
  PersonalName,
  PlainDate,
  TagDefinitionValue,
  TimeValue,
} from '../primitives';
import {
  FRENCH_REPUBLICAN_MONTHS,
  GREGORIAN_MONTHS,
  HEBREW_MONTHS,
  LANGUAGE_IDS_551,
  MULTIMEDIA_FORMATS_551,
  MULTIMEDIA_FORMATS_555,
} from '../primitives';
import { RESTRICTION_ENUM_VALUES } from '../enumerations';
import type { RestrictionEnum } from '../enumerations';

/** The GEDCOM 7.0 §2.4 month order, January first. */
const GREGORIAN_MONTH_CODES: readonly GregorianMonth[] = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

const CALENDAR_NAMES: ReadonlyMap<string, Calendar> = new Map([
  ['GREGORIAN', 'GREGORIAN'],
  ['JULIAN', 'JULIAN'],
  ['FRENCH_R', 'FRENCH_R'],
  ['HEBREW', 'HEBREW'],
]);

/**
 * Whether the source date explicitly named its calendar. The parsed
 * `DateFields.calendar` is always filled (GREGORIAN is the default), so the
 * distinction survives only as parse metadata. It matters when one bound of
 * a GEDCOM range/period declares GREGORIAN and the other declares another
 * calendar: the core import keeps the start only when it was explicit.
 */
const explicitCalendars = new WeakSet<DateFields>();

function markCalendarExplicit<T extends DateFields>(fields: T): T {
  explicitCalendars.add(fields);
  return fields;
}

/** True when the parsed fields came from an explicit calendar token. */
export function isCalendarExplicit(fields: DateFields | undefined): boolean {
  return fields !== undefined && explicitCalendars.has(fields);
}

/** 5.5.1 calendar escapes (@#D…@) and the calendars they select. */
const CALENDAR_ESCAPES_551: ReadonlyMap<string, Calendar> = new Map([
  ['@#DGREGORIAN@', 'GREGORIAN'],
  ['@#DJULIAN@', 'JULIAN'],
  ['@#DFRENCH R@', 'FRENCH_R'],
  ['@#DHEBREW@', 'HEBREW'],
  // The D-less spelling (`@#JULIAN@`, the gedcom_single-person royal
  // exports) is the same Julian escape with the calendar marker
  // dropped — accepted as an alias.
  ['@#JULIAN@', 'JULIAN'],
]);

/** Month tags valid in each standard calendar. */
function monthTable(calendar: Calendar): Readonly<Record<string, string>> | null {
  if (calendar === 'GREGORIAN' || calendar === 'JULIAN') {
    return GREGORIAN_MONTHS;
  }
  if (calendar === 'FRENCH_R') {
    return FRENCH_REPUBLICAN_MONTHS;
  }
  if (calendar === 'HEBREW') {
    return HEBREW_MONTHS;
  }
  return null;
}

/**
 * Resolves a SCHMA-declared extension tag to its URIs (GEDCOM 7.0
 * §2.14 / §1.5): the header's SCHMA block documents the meaning of the
 * document's extension tags, and one tag may be declared with several
 * URIs when the named concepts cannot appear in the same place (e.g.
 * `_LOC` as a record and as a pointer). A documented extension calendar
 * whose URI is `g7:cal-<name>` abbreviates that standard calendar, and
 * a documented extension month whose URI is `g7:month-<tag>` abbreviates
 * that standard month — both keep their extension spelling in the
 * model.
 */
export type TagResolver = (tag: string) => string[] | undefined;

/** The GEDCOM 7.0 calendar-term URI prefix (`g7:cal-…`). */
const CALENDAR_URI_PREFIX = 'https://gedcom.io/terms/v7/cal-';
/** The GEDCOM 7.0 month-term URI prefix (`g7:month-…`). */
const MONTH_URI_PREFIX = 'https://gedcom.io/terms/v7/month-';

/** The standard calendar a documented extension calendar abbreviates,
 *  or the extension calendar itself when its URI names none. */
function resolvedCalendar(calendar: Calendar, resolve: TagResolver | undefined): Calendar {
  if (resolve === undefined || !calendar.startsWith('_')) {
    return calendar;
  }
  const uris = resolve(calendar);
  if (uris === undefined) {
    return calendar;
  }
  // The one URI naming a standard calendar wins (GEDCOM 7.0 §1.5.1
  // permits one tag for several URIs whose concepts cannot appear in
  // the same place); several or none keep the extension calendar.
  const candidates = uris.filter((uri) => uri.startsWith(CALENDAR_URI_PREFIX));
  if (candidates.length !== 1) {
    return calendar;
  }
  const name = (candidates[0] as string).slice(CALENDAR_URI_PREFIX.length);
  return name === 'GREGORIAN' || name === 'JULIAN' || name === 'FRENCH_R' || name === 'HEBREW' ? name : calendar;
}

/**
 * Validates a month token for the calendar (case-insensitive; the
 * canonical tag is returned) and returns the canonical tag. A
 * documented extension month (SCHMA → g7:month-…) abbreviates a
 * standard month of this calendar (GEDCOM 7.0 §1.5, the
 * documented-extension clause of §7.0.4); it keeps its extension
 * spelling. With several declarations (GEDCOM 7.0 §1.5.1) the one URI
 * naming a standard month of this calendar counts; several matching
 * URIs are ambiguous and rejected like an undeclared tag.
 */
function monthOf(calendar: Calendar, token: string, position: SourcePosition, resolve?: TagResolver): GedcomMonth {
  if (calendar === 'GREGORIAN' || calendar === 'JULIAN' || calendar === 'FRENCH_R' || calendar === 'HEBREW') {
    const table = monthTable(calendar) as Readonly<Record<string, string>>;
    if (token in table) {
      return token as GedcomMonth;
    }
    const key = Object.keys(table).find((month) => month.toLowerCase() === token.toLowerCase());
    if (key !== undefined) {
      return key as GedcomMonth;
    }
    if (token.startsWith('_') && resolve !== undefined) {
      const uris = resolve(token);
      if (uris !== undefined && uris.filter((uri) => uri.startsWith(MONTH_URI_PREFIX)).length === 1) {
        return token as GedcomMonth;
      }
    }
  } else if (token.startsWith('_')) {
    // Extension months require an extension calendar.
    return token as GedcomMonth;
  }
  fail('date.bad-month', `"${token}" is not a month of the ${calendar} calendar`, position);
}

/** Looks up a month token without failing: returns undefined for
 *  non-month tokens (used by the lenient date forms — a lone month
 *  name, a month-first spelling). */
function tryMonth(calendar: Calendar, token: string, resolve?: TagResolver): GedcomMonth | undefined {
  try {
    return monthOf(calendar, token, DOCUMENT_START, resolve);
  } catch {
    return undefined;
  }
}

/** Validates an epoch token for the calendar. */
function epochOf(calendar: Calendar, token: string, position: SourcePosition): Epoch {
  if (token === 'BCE') {
    if (calendar === 'GREGORIAN' || calendar === 'JULIAN') {
      return 'BCE';
    }
    fail('date.bad-epoch', `The BCE epoch is not permitted in the ${calendar} calendar`, position);
  }
  if (token.startsWith('_')) {
    if (!calendar.startsWith('_')) {
      fail('date.bad-epoch', 'Extension epochs require an extension calendar', position);
    }
    return token as Epoch;
  }
  fail('date.bad-epoch', `Unknown epoch marker "${token}"`, position);
}

/** Validates the day against the calendar and month. */
function checkDay(
  calendar: Calendar,
  month: GedcomMonth | undefined,
  day: number,
  year: number,
  epoch: Epoch | undefined,
  position: SourcePosition,
): void {
  if (!Number.isInteger(day) || day < 1) {
    fail('date.bad-day', `Invalid day ${day}`, position);
  }
  let max: number;
  if (calendar === 'GREGORIAN' || calendar === 'JULIAN') {
    const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const index = monthNames.indexOf(month as string);
    max = monthLengths[index] as number;
    if (month === 'FEB') {
      // The astronomical year (1 BCE is year 0); monthOf guarantees a
      // GREGORIAN/JULIAN month here, so the epoch is BCE or absent.
      const astro = epoch === 'BCE' ? 1 - year : year;
      const leap =
        calendar === 'JULIAN' ? astro % 4 === 0 : astro % 4 === 0 && (astro % 100 !== 0 || astro % 400 === 0);
      max = leap ? 29 : 28;
    }
  } else if (calendar === 'FRENCH_R') {
    // The 7.0 specification lists the French Republican months
    // (GEDCOM 7.0 §6.1) without stating their lengths — no French
    // month length is enforced, so the days validate against the
    // uniform 30-day grid (the official FamilySearch test file
    // date.ged exercises `23 COMP`, which must parse).
    max = 30;
  } else if (calendar === 'HEBREW') {
    max = 30;
  } else {
    // Extension calendars define their own month lengths; the largest
    // known maximum is 36 (GEDCOM 7.0 §2.4).
    max = 36;
  }
  if (day > max) {
    fail(
      'date.bad-day',
      `Day ${day} exceeds the maximum of ${max} for ${month ?? 'this month'} in the ${calendar} calendar`,
      position,
    );
  }
}

/** The maximum day of each Gregorian month; FEB is 29 because the
 * year-less GEDCOM 5.5.5 date form has no year to decide the leap. */
const GREGORIAN_DAY_MAX: Readonly<Record<GregorianMonth, number>> = {
  JAN: 31,
  FEB: 29,
  MAR: 31,
  APR: 30,
  MAY: 31,
  JUN: 30,
  JUL: 31,
  AUG: 31,
  SEP: 30,
  OCT: 31,
  NOV: 30,
  DEC: 31,
};

/** Converts a validated digit token to a number, rejecting values Number cannot hold exactly. */
function safeInteger(token: string, position: SourcePosition, code: 'date.bad-year' | 'integer.out-of-range'): number {
  const value = Number(token);
  if (!Number.isSafeInteger(value)) {
    fail(code, `The integer "${token}" is beyond the exactly representable range`, position);
  }
  return value;
}

/** Parses a bare year token (digits). */
function parseYear(token: string, position: SourcePosition): number {
  if (!/^\d+$/.test(token)) {
    fail('date.bad-year', `Invalid year "${token}"`, position);
  }
  return safeInteger(token, position, 'date.bad-year');
}

/** Builds a DateFields object, keeping absent components unset. */
function makeFields(
  calendar: Calendar,
  year: number | undefined,
  day: number | undefined,
  month: GedcomMonth | undefined,
  epoch: Epoch | undefined,
  explicit: boolean,
): DateFields {
  const fields: DateFields = { calendar, ...(year === undefined ? {} : { year }) };
  if (day !== undefined) {
    fields.day = day;
  }
  if (month !== undefined) {
    fields.month = month;
  }
  if (epoch !== undefined) {
    fields.epoch = epoch;
  }
  return explicit ? markCalendarExplicit(fields) : fields;
}

/** Parses the `[calendar] [[day] month] year [epoch]` production. */
function parseDateFields(
  tokens: string[],
  calendar: Calendar,
  version: '7.0' | '5.5.1',
  position: SourcePosition,
  resolve?: TagResolver,
  explicit = false,
): DateFields {
  let rest = tokens;
  if (rest.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }
  let epoch: Epoch | undefined;
  const last = rest[rest.length - 1] as string;
  const lastUpper = last.toUpperCase();
  if (version === '7.0' && lastUpper === 'BCE') {
    if (calendar !== 'GREGORIAN' && calendar !== 'JULIAN') {
      fail('date.bad-epoch', `The BCE epoch is not permitted in the ${calendar} calendar`, position);
    }
    epoch = 'BCE';
    rest = rest.slice(0, -1);
  } else if (version === '7.0' && last.startsWith('_')) {
    epoch = epochOf(calendar, last, position);
    rest = rest.slice(0, -1);
  } else if (version === '5.5.1' && lastUpper === 'B.C.') {
    // GEDCOM 5.5.1 DATE_GREG permits [B.C.] only on the year-only form.
    if (rest.length !== 1) {
      fail('date.bad-epoch', 'The B.C. suffix is only permitted on a year-only date', position);
    }
    epoch = 'BCE';
    rest = rest.slice(0, -1);
  }
  if (rest.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }

  // One token: a year — or a lone month name (a month-only date, the
  // full-leniency container rule). Two tokens: month year. Three: day
  // month year — or month day year (the month-first spelling files in
  // the wild carry). A documented extension calendar (SCHMA →
  // g7:cal-…) validates its months against the standard calendar it
  // abbreviates.
  const monthCalendar = resolvedCalendar(calendar, resolve);
  let year: number | undefined;
  let month: GedcomMonth | undefined;
  let day: number | undefined;
  if (rest.length === 1) {
    const loneMonth = tryMonth(monthCalendar, rest[0] as string, resolve);
    if (loneMonth !== undefined) {
      month = loneMonth;
    } else {
      year = parseYear(rest[0] as string, position);
    }
  } else if (rest.length === 2) {
    month = monthOf(monthCalendar, rest[0] as string, position, resolve);
    year = parseYear(rest[1] as string, position);
  } else if (rest.length === 3) {
    if (!/^\d+$/.test(rest[0] as string)) {
      const monthFirst = tryMonth(monthCalendar, rest[0] as string, resolve);
      if (monthFirst !== undefined && /^\d+$/.test(rest[1] as string)) {
        // The month-first spelling ("FEB 12 1900").
        day = Number(rest[1]);
        month = monthFirst;
        year = parseYear(rest[2] as string, position);
      } else {
        fail('date.bad-day', `Invalid day "${rest[0]}"`, position);
      }
    } else {
      day = Number(rest[0]);
      month = monthOf(monthCalendar, rest[1] as string, position, resolve);
      year = parseYear(rest[2] as string, position);
      // The day is kept verbatim: files in the wild carry impossible
      // days (31 NOV, 170), and dropping the whole date loses more
      // than the unvalidated day (the full-leniency container rule).
    }
  } else {
    fail('date.invalid', `Too many date components: "${rest.join(' ')}"`, position);
  }
  return makeFields(calendar, year, day, month, epoch, explicit);
}

/**
 * Parses a GEDCOM 7.0 DateValue (the whole payload). The empty payload
 * yields the `unknown` variant. The optional resolver maps SCHMA-declared
 * extension tags to their URIs (see TagResolver).
 */
/**
 * Normalizes the wild date spellings real files carry into the
 * standard grammar (the full-leniency container rule — nothing is
 * dropped, nothing is guessed beyond the obvious):
 * - `Unknown`/`?`/`—` become the empty (unknown) date;
 * - an ISO date `2020-04-19` becomes `19 APR 2020`;
 * - a bare year range `1900-1939` becomes `BET 1900 AND 1939`;
 * - a decade `1980s` becomes `BET 1980 AND 1989`;
 * - the inaccuracy prefixes `ABT.`/`ABOUT`/`CIRCA`/`CA.`/`CA` become
 *   the standard `ABT`;
 * - full month names (`February`, `November`, …) become the standard
 *   three-letter spellings.
 */
export function normalizeDateText(text: string): string {
  const trimmed = text.trim();
  if (trimmed === '') {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower === 'unknown' ||
    lower === 'inconnu' ||
    lower === 'unbekannt' ||
    lower === 'unbek' ||
    lower === 'n/a' ||
    trimmed === '?' ||
    trimmed === '—' ||
    trimmed === '-' ||
    lower === 'y'
  ) {
    return '';
  }
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (iso !== null) {
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][
      Number(iso[2]) - 1
    ];
    if (month !== undefined && Number(iso[3]) >= 1 && Number(iso[3]) <= 31) {
      return `${Number(iso[3])} ${month} ${iso[1]}`;
    }
  }
  // The European numeric spellings (`23.8.2024`, `10-08-2011`,
  // `9-10-2015` — the German exports; `04/12/2023` — the Ahnen2GED
  // header dates) — day first, like the GEDCOM date itself. The
  // separator must be the same on both positions (a mixed `4/12-2023`
  // is no date spelling).
  const european = /^(\d{1,2})([-./])(\d{1,2})\2(\d{4})$/.exec(trimmed);
  if (european !== null) {
    const day = Number(european[1]);
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][
      Number(european[3]) - 1
    ];
    if (month !== undefined && day >= 1 && day <= 31) {
      return `${day} ${month} ${european[4]}`;
    }
  }
  // The PAF-era dash spelling with a month name (`23-Apr-98`): the
  // two-digit year is the 20th-century one.
  const dashedNamed = /^(\d{1,2})-([A-Za-z]{3,9})-(\d{2})$/.exec(trimmed);
  if (dashedNamed !== null) {
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'].find((m) =>
      m.startsWith((dashedNamed[2] as string).toUpperCase().slice(0, 3)),
    );
    const day = Number(dashedNamed[1]);
    if (month !== undefined && day >= 1 && day <= 31) {
      return `${day} ${month} 19${dashedNamed[3]}`;
    }
  }
  // The American month-first spelling (`FEB 13 2026`, the WIJA
  // exports): the month name leads and the day follows — swapped to
  // the GEDCOM day-first order.
  const american = /^([A-Za-z]{3,9})\s+(\d{1,2})\s+(\d{4})$/.exec(trimmed);
  if (american !== null) {
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'].find((m) =>
      m.startsWith((american[1] as string).toUpperCase().slice(0, 3)),
    );
    const day = Number(american[2]);
    if (month !== undefined && day >= 1 && day <= 31) {
      return `${day} ${month} ${american[3]}`;
    }
  }
  // The all-numeric European spelling (`20 10 1996`, the Kgene
  // exports): day first, like the GEDCOM date itself.
  const numeric = /^(\d{1,2})\s+(\d{1,2})\s+(\d{4})$/.exec(trimmed);
  if (numeric !== null) {
    const day = Number(numeric[1]);
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][
      Number(numeric[2]) - 1
    ];
    if (month !== undefined && day >= 1 && day <= 31) {
      return `${day} ${month} ${numeric[3]}`;
    }
  }
  const range = /^(\d{1,4})-(\d{1,4})$/.exec(trimmed);
  if (range !== null) {
    return `BET ${range[1]} AND ${range[2]}`;
  }
  const decade = /^(\d{3})0s$/i.exec(trimmed);
  if (decade !== null) {
    return `BET ${decade[1]}0 AND ${decade[1]}9`;
  }
  const between = /^BETWEEN\s+(.+)\s+AND\s+(.+)$/i.exec(trimmed);
  if (between !== null) {
    return `BET ${between[1]} AND ${between[2]}`;
  }
  const circa = /^c\.?\s*a\.?\s*(\d+)$/i.exec(trimmed);
  if (circa !== null) {
    return `ABT ${circa[1]}`;
  }
  // A leading weekday name (`Friday, 20th November 1992`, the PAF
  // royal-family exports) names no data the date grammar carries.
  const withoutWeekday = trimmed.replace(/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)[\s,]+/i, '');
  let out = withoutWeekday.replace(/^(ABT\.|ABOUT|CIRCA|CA\.|CA|AFT\.|BEFORE)\s+/i, (prefix) =>
    prefix.toUpperCase().startsWith('ABT') ||
    prefix.toUpperCase().startsWith('CIRCA') ||
    prefix.toUpperCase().startsWith('CA') ||
    prefix.toUpperCase().startsWith('ABOUT')
      ? 'ABT '
      : prefix.toUpperCase().startsWith('AFT')
        ? 'AFT '
        : 'BEF ',
  );
  // Ordinal day suffixes (20th → 20).
  out = out.replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, '$1');
  // The Spanish/French connective "de"/"of" between date parts.
  out = out.replace(/\b(?:de|of|del)\s+/gi, '');
  // The German month abbreviations carry a trailing dot (`Jan. 2015`,
  // the gedbas exports): the dot is stripped before the month lookup.
  out = out.replace(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\./gi, '$1');
  out = out.replace(
    /\b(JANUARY|FEBRUARY|MARCH|APRIL|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|SEPT)\b/gi,
    (name) => name.slice(0, 3).toUpperCase(),
  );
  return out;
}

/**
 * An ISO-8601 timestamp parsed into the date fields and the GEDCOM time.
 * The timestamp forms are `YYYY-MM-DD[T ]HH:MM[:SS[.fraction]][Z]`: the
 * same spelling the DateExact parser has always accepted for CHAN/CREA.
 * Numeric UTC offsets are not modelled (`TimeValue` has no offset), so
 * they are not recognized here and fall back to normal date parsing.
 */
export interface IsoTimestampFields {
  year: number;
  month: GregorianMonth;
  day: number;
  time: TimeValue;
}

/** Parses the ISO-8601 timestamp form accepted by GEDCOM DateExact slots. */
export function parseIsoTimestamp(text: string): IsoTimestampFields | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z)?$/.exec(text.trim());
  if (iso === null) {
    return undefined;
  }
  const year = Number(iso[1]);
  const month = GREGORIAN_MONTH_CODES[Number(iso[2]) - 1];
  const day = Number(iso[3]);
  const hour = Number(iso[4]);
  const minute = Number(iso[5]);
  const second = iso[6] === undefined ? undefined : Number(iso[6]);
  if (
    month === undefined ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    (second !== undefined && (second < 0 || second > 59)) ||
    !isValidGregorianDay(year, month, day)
  ) {
    return undefined;
  }
  return {
    year,
    month,
    day,
    time: {
      hour,
      minute,
      ...(second === undefined ? {} : { second }),
      ...(iso[7] === undefined ? {} : { fraction: iso[7] }),
      ...(iso[8] === undefined ? {} : { utc: true }),
    },
  };
}

/** Whether a day exists in the proleptic Gregorian month. */
function isValidGregorianDay(year: number, month: GregorianMonth, day: number): boolean {
  const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const monthIndex = GREGORIAN_MONTH_CODES.indexOf(month);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const max = monthIndex === 1 && leap ? 29 : (monthLengths[monthIndex] as number);
  return day >= 1 && day <= max;
}

/** Normalizes the wild time spellings real files carry: a trailing
 *  timezone word (`UTC`, `GMT`, `GMT±n`) is dropped (the offset has no
 *  model slot and the local reading is what the files intend), a bare
 *  hour `01` becomes `01:00`, the 12-hour spellings `2:00pm`/`2 pm`
 *  (with the `am`/`pm`/`a.m.`/`p.m.` suffix) convert to the 24-hour
 *  clock, and trailing white space is trimmed. */
export function normalizeTimeText(text: string): string {
  const trimmed = text.trim();
  if (/^\d{1,2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  const tz = /^(.*?)\s+(?:UTC|GMT(?:[+-]\d{1,2})?)$/i.exec(trimmed);
  const base = tz !== null ? (tz[1] as string).trim() : trimmed;
  // The 12-hour clock (files in the wild write `2:00pm`): converts to
  // the 24-hour clock. `12am` is midnight, `12pm` is noon; the hours
  // 1–11 map straight (am) or +12 (pm). An out-of-range hour keeps the
  // original text for the strict grammar to reject.
  const twelveHour = /^(\d{1,2})(?::(\d{1,2}))?\s*(a\.?m\.?|p\.?m\.?)$/i.exec(base);
  if (twelveHour !== null) {
    const hour = Number(twelveHour[1]);
    if (hour >= 1 && hour <= 12) {
      const isPm = /^p/i.test(twelveHour[3] as string);
      const hour24 = hour === 12 ? (isPm ? 12 : 0) : isPm ? hour + 12 : hour;
      const minutes = twelveHour[2] === undefined ? '00' : twelveHour[2].padStart(2, '0');
      return `${String(hour24).padStart(2, '0')}:${minutes}`;
    }
  }
  return base;
}

/**
 * The lenient parsing of a personal name whose slashes do not form
 * the standard given/surname/suffix shape: the whole text is kept as
 * the given name (the full-leniency container rule — nothing is
 * dropped).
 */
function fallbackPersonalName(text: string): PersonalName {
  const name: PersonalName = {};
  const trimmed = text.trim();
  if (trimmed !== '') {
    name.given = trimmed;
  }
  return name;
}

export function parseDateValue70(text: string, position: SourcePosition, resolve?: TagResolver): DateValue {
  text = normalizeDateText(text);
  if (text.trim() === '') {
    return { kind: 'unknown' } satisfies EmptyDateValue;
  }
  const tokens = text.trim().split(/ +/);
  const first = tokens[0] as string;
  const firstUpper = first.toUpperCase();
  if (firstUpper === 'FROM' || firstUpper === 'TO') {
    return parsePeriod70(tokens, position, resolve);
  }
  if (firstUpper === 'BET') {
    return parseRange70(tokens, position, resolve);
  }
  if (firstUpper === 'AFT' || firstUpper === 'BEF') {
    const date = parseDate70(tokens.slice(1), position, resolve);
    return { kind: 'bound', modifier: firstUpper, date: plainFields(date) } satisfies DateBound;
  }
  if (firstUpper === 'ABT' || firstUpper === 'CAL' || firstUpper === 'EST') {
    const date = parseDate70(tokens.slice(1), position, resolve);
    return { kind: 'approx', modifier: firstUpper, date: plainFields(date) } satisfies DateApprox;
  }
  return parseDate70(tokens, position, resolve);
}

/**
 * Drops the `kind` discriminator of a parsed 7.0 date. The boundary
 * dates of ranges, bounds, approximations and periods are plain
 * `DateFields` in the model (their kind is always `date`), matching
 * the 5.5.1 parser's shape, so cross-version round trips compare
 * equal.
 */
function plainFields(date: PlainDate): DateFields {
  const fields: DateFields = {};
  if (date.calendar !== undefined) {
    fields.calendar = date.calendar;
  }
  if (date.day !== undefined) {
    fields.day = date.day;
  }
  if (date.month !== undefined) {
    fields.month = date.month;
  }
  if (date.year !== undefined) {
    fields.year = date.year;
  }
  if (date.epoch !== undefined) {
    fields.epoch = date.epoch;
  }
  if (isCalendarExplicit(date)) {
    markCalendarExplicit(fields);
  }
  return fields;
}

/** Parses the plain `date` production of GEDCOM 7.0. */
export function parseDate70(tokens: string[], position: SourcePosition, resolve?: TagResolver): PlainDate {
  if (tokens.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }
  let calendar: Calendar = 'GREGORIAN';
  let calendarExplicit = false;
  let rest = tokens;
  const first = tokens[0] as string;
  if (CALENDAR_NAMES.has(first)) {
    calendar = CALENDAR_NAMES.get(first) as Calendar;
    calendarExplicit = true;
    rest = tokens.slice(1);
  } else if (first.startsWith('_')) {
    calendar = first as Calendar;
    calendarExplicit = true;
    rest = tokens.slice(1);
  }
  const fields = parseDateFields(rest, calendar, '7.0', position, resolve, calendarExplicit);
  const date: PlainDate = { kind: 'date', ...fields };
  return calendarExplicit ? markCalendarExplicit(date) : date;
}

/** Parses `FROM date [TO date]` / `TO date` of GEDCOM 7.0. */
function parsePeriod70(tokens: string[], position: SourcePosition, resolve?: TagResolver): DatePeriodValue {
  const first = (tokens[0] as string).toUpperCase();
  if (first === 'TO') {
    return { kind: 'period', to: plainFields(parseDate70(tokens.slice(1), position, resolve)) };
  }
  const toIndex = tokens.findIndex((token) => token.toUpperCase() === 'TO');
  if (toIndex === -1) {
    return { kind: 'period', from: plainFields(parseDate70(tokens.slice(1), position, resolve)) };
  }
  const from = plainFields(parseDate70(tokens.slice(1, toIndex), position, resolve));
  const to = plainFields(parseDate70(tokens.slice(toIndex + 1), position, resolve));
  return { kind: 'period', from, to };
}

/** Parses `BET date AND date` of GEDCOM 7.0. */
function parseRange70(tokens: string[], position: SourcePosition, resolve?: TagResolver): DateRange {
  const andIndex = tokens.findIndex((token) => token.toUpperCase() === 'AND');
  if (andIndex === -1) {
    fail('date.invalid', 'A BET date must contain AND: "BET <date> AND <date>"', position);
  }
  const start = plainFields(parseDate70(tokens.slice(1, andIndex), position, resolve));
  const end = plainFields(parseDate70(tokens.slice(andIndex + 1), position, resolve));
  return { kind: 'range', start, end };
}

/**
 * Parses a GEDCOM 7.0 DatePeriod (used by NO.DATE and DATA.DATE); the
 * empty payload is permitted.
 */
export function parseDatePeriod70(text: string, position: SourcePosition, resolve?: TagResolver): DatePeriodValue {
  if (text.trim() === '') {
    return { kind: 'period' };
  }
  const tokens = text.trim().split(/ +/);
  const first = (tokens[0] as string).toUpperCase();
  if (first === 'FROM' || first === 'TO') {
    return parsePeriod70(tokens, position, resolve);
  }
  // A plain date in the period slot (`3 DATE 5 JUL 1776` under
  // SOUR.DATA.EVEN, the GEDCOM.NET test tree): the period is the
  // single date.
  const date = parseDateValue(text, position, resolve).value;
  if (date.kind === 'date' && date.year !== undefined) {
    const from: DateFields = {
      ...(date.calendar === undefined ? {} : { calendar: date.calendar }),
      ...(date.day === undefined ? {} : { day: date.day }),
      ...(date.month === undefined ? {} : { month: date.month }),
      year: date.year,
      ...(date.epoch === undefined ? {} : { epoch: date.epoch }),
    };
    if (isCalendarExplicit(date)) {
      markCalendarExplicit(from);
    }
    return {
      kind: 'period',
      from,
    };
  }
  fail('date.invalid', `Invalid date period "${text}"; expected FROM/TO`, position);
}

/** Parses a GEDCOM 7.0 DateExact (`day month year`, Gregorian). */
export function parseDateExact70(text: string, position: SourcePosition): DateExact {
  const tokens = text.trim().split(/ +/);
  if (tokens.length !== 3) {
    fail('date.invalid', `Invalid DateExact "${text}"; expected "<day> <month> <year>"`, position);
  }
  if (!/^\d+$/.test(tokens[0] as string)) {
    fail('date.bad-day', `Invalid day "${tokens[0]}"`, position);
  }
  const day = Number(tokens[0]);
  const month = monthOf('GREGORIAN', tokens[1] as string, position);
  const year = parseYear(tokens[2] as string, position);
  checkDay('GREGORIAN', month, day, year, undefined, position);
  return {
    day,
    month: month as 'JAN' | 'FEB' | 'MAR' | 'APR' | 'MAY' | 'JUN' | 'JUL' | 'AUG' | 'SEP' | 'OCT' | 'NOV' | 'DEC',
    year,
  };
}

/**
 * Parses a GEDCOM 5.5.1 DateValue, including calendar escapes, the B.C.
 * suffix, dual years, the INT prefix and parenthesized phrases. Returns
 * the value plus the flags the assembler needs: whether the year had the
 * dual form (the raw text goes to a PHRASE) and whether an INT/plain
 * phrase was present.
 */
export function parseDateValue551(
  text: string,
  position: SourcePosition,
): { value: DateValue; dualYear: boolean; phrase?: string; interpreted?: boolean } {
  const trimmed = normalizeDateText(text);
  if (trimmed === '') {
    return { value: { kind: 'unknown' }, dualYear: false };
  }

  // Phrase-only form: "(<DATE_PHRASE>)".
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && !trimmed.slice(1, -1).includes('(')) {
    return { value: { kind: 'unknown' }, dualYear: false, phrase: trimmed.slice(1, -1) };
  }

  // INT form: "INT <date> (<phrase>)".
  const intMatch = /^INT (.*)\(([^()]*)\)$/.exec(trimmed);
  if (intMatch) {
    const inner = parseDate551Body(intMatch[1] as string, position);
    return {
      value: inner.value,
      dualYear: inner.dualYear,
      phrase: (intMatch[2] as string).trim(),
      interpreted: true,
    };
  }

  // A trailing parenthesized phrase after a plain date (the same
  // INT-less form the shared parseDateValue accepts).
  const trailingPhrase = /^(.*)\(([^()]*)\)$/.exec(trimmed);
  if (trailingPhrase !== null) {
    const inner = parseDate551Body((trailingPhrase[1] as string).trim(), position);
    return { value: inner.value, dualYear: inner.dualYear, phrase: (trailingPhrase[2] as string).trim() };
  }

  return parseDate551Body(trimmed, position);
}

/**
 * Parses a DateValue: every 5.5.1 form (calendar escapes, INT,
 * parenthesized phrases, dual years, the B.C./BCE/BC suffix, the AM
 * prefix, the year-less day+month form) plus the 7.0 forms (calendar
 * keywords, extension calendars and epochs, SCHMA-resolved months, the
 * epoch on every date form). The version declared in the file selects
 * none of it — both pipelines parse the same grammar (see the README's
 * Known strict decisions).
 */
export function parseDateValue(
  text: string,
  position: SourcePosition,
  resolve?: TagResolver,
): { value: DateValue; dualYear: boolean; phrase?: string; interpreted?: boolean } {
  const trimmed = normalizeDateText(text);
  if (trimmed === '') {
    return { value: { kind: 'unknown' }, dualYear: false };
  }
  // Phrase-only form: "(<DATE_PHRASE>)".
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && !trimmed.slice(1, -1).includes('(')) {
    return { value: { kind: 'unknown' }, dualYear: false, phrase: trimmed.slice(1, -1) };
  }
  // INT form: "INT <date> (<phrase>)".
  const intMatch = /^INT (.*)\(([^()]*)\)$/.exec(trimmed);
  if (intMatch) {
    const inner = parseDateBody(intMatch[1] as string, position, resolve, true);
    return {
      value: inner.value,
      dualYear: inner.dualYear,
      phrase: (intMatch[2] as string).trim(),
      interpreted: true,
    };
  }
  // A trailing parenthesized phrase after a plain date (`1 Jan 2026
  // (Ancestry source: Publisher date)`, the GEDCOM.NET test tree):
  // the phrase rides along without the INT keyword.
  const trailingPhrase = /^(.*)\(([^()]*)\)$/.exec(trimmed);
  if (trailingPhrase !== null) {
    const inner = parseDateBody((trailingPhrase[1] as string).trim(), position, resolve, true);
    return { value: inner.value, dualYear: inner.dualYear, phrase: (trailingPhrase[2] as string).trim() };
  }
  return parseDateBody(trimmed, position, resolve, true);
}

/**
 * Splits a 5.5.1 date payload into tokens, keeping calendar escape
 * sequences (`@#…@`) whole: the French Republican escape
 * `@#DFRENCH R@` (GEDCOM 5.5.1 §2 Primitive Elements p.45) contains a
 * space, which a plain whitespace split would break into two tokens.
 */
function dateTokens551(text: string): string[] {
  const trimmed = text.trim();
  const tokens: string[] = [];
  const re = /@#[^@]*@|\S+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(trimmed)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

/* Parses a 5.5.1 date body: DATE, DATE_PERIOD, DATE_RANGE, DATE_APPROXIMATED. */
function parseDate551Body(text: string, position: SourcePosition): { value: DateValue; dualYear: boolean } {
  return parseDateBody(text, position, undefined, false);
}

/**
 * Parses a date body — DATE, DATE_PERIOD, DATE_RANGE,
 * DATE_APPROXIMATED. The `full` grammar additionally accepts the 7.0
 * calendar keywords and extension calendars (see parseDateCore).
 */
function parseDateBody(
  text: string,
  position: SourcePosition,
  resolve: TagResolver | undefined,
  full: boolean,
): { value: DateValue; dualYear: boolean } {
  const tokens = dateTokens551(text);
  const parseDate = (parts: string[]): { fields: DateFields; dualYear: boolean } =>
    full ? parseDateCore(parts, position, resolve, true) : parseDate551(parts, position);
  const first = tokens.length === 0 ? '' : (tokens[0] as string).toUpperCase();
  if (first === 'FROM' || first === 'TO') {
    const from = first === 'FROM';
    const toIndex = from ? tokens.findIndex((token, index) => index > 0 && token.toUpperCase() === 'TO') : -1;
    if (from && toIndex !== -1) {
      const fromPart = parseDate(tokens.slice(1, toIndex));
      const toPart = parseDate(tokens.slice(toIndex + 1));
      return {
        value: { kind: 'period', from: fromPart.fields, to: toPart.fields },
        dualYear: fromPart.dualYear || toPart.dualYear,
      };
    }
    const part = parseDate(tokens.slice(1));
    return {
      value: from ? { kind: 'period', from: part.fields } : { kind: 'period', to: part.fields },
      dualYear: part.dualYear,
    };
  }
  if (first === 'BET') {
    const andIndex = tokens.findIndex((token) => token.toUpperCase() === 'AND');
    if (andIndex === -1) {
      fail('date.invalid', 'A BET date must contain AND: "BET <date> AND <date>"', position);
    }
    const start = parseDate(tokens.slice(1, andIndex));
    const end = parseDate(tokens.slice(andIndex + 1));
    return { value: { kind: 'range', start: start.fields, end: end.fields }, dualYear: start.dualYear || end.dualYear };
  }
  if (first === 'AFT' || first === 'BEF') {
    const part = parseDate(tokens.slice(1));
    return {
      value: { kind: 'bound', modifier: first, date: part.fields },
      dualYear: part.dualYear,
    };
  }
  if (first === 'ABT' || first === 'CAL' || first === 'EST') {
    const part = parseDate(tokens.slice(1));
    return {
      value: { kind: 'approx', modifier: first, date: part.fields },
      dualYear: part.dualYear,
    };
  }
  const part = parseDate(tokens);
  const value: PlainDate = { kind: 'date', ...part.fields };
  if (isCalendarExplicit(part.fields)) {
    markCalendarExplicit(value);
  }
  return { value, dualYear: part.dualYear };
}

/** Parses one 5.5.1 `<DATE>` (a single date, per calendar escape). */
function parseDate551(tokens: string[], position: SourcePosition): { fields: DateFields; dualYear: boolean } {
  return parseDateCore(tokens, position, undefined, false);
}

/**
 * Parses one date of the full grammar: the 5.5.1 forms (calendar
 * escapes, dual years, B.C./BCE/BC, the AM prefix, the year-less
 * day+month form) plus the 7.0 forms (calendar names, extension
 * calendars with SCHMA resolution, the epoch on any form, extension
 * epochs).
 */
function parseDateCore(
  tokens: string[],
  position: SourcePosition,
  resolve: TagResolver | undefined,
  full: boolean,
): { fields: DateFields; dualYear: boolean } {
  let calendar: Calendar = 'GREGORIAN';
  let calendarExplicit = false;
  let rest = tokens;
  if (tokens.length === 0) {
    // A date part that is empty (`2 DATE ABT` with no date after the
    // modifier, `2 DATE BET  AND 1907`, `2 DATE FROM  to 1947`):
    // the caller keeps the whole payload as the phrase (see
    // parseDateStructure), so the code only needs to be a date error
    // instead of a TypeError on `tokens[0]`.
    fail('date.invalid', 'A date part is empty (a modifier with no date follows)', position);
  }
  const first = tokens[0] as string;
  if (first.startsWith('@#')) {
    const mapped = CALENDAR_ESCAPES_551.get(first);
    if (mapped !== undefined) {
      calendar = mapped;
      calendarExplicit = true;
      rest = tokens.slice(1);
    } else if (first === '@#DROMAN@' || first === '@#DUNKNOWN@') {
      fail(
        'date.reserved-calendar',
        `The ${first} calendar is reserved in GEDCOM 5.5.1 and has no defined months`,
        position,
      );
    } else {
      fail('line.bad-escape', `Unknown calendar escape ${first}`, position);
    }
  } else if (full && CALENDAR_NAMES.has(first)) {
    // The 7.0 calendar keywords.
    calendar = CALENDAR_NAMES.get(first) as Calendar;
    calendarExplicit = true;
    rest = tokens.slice(1);
  } else if (full && first.startsWith('_')) {
    // The 7.0 extension calendar (optionally SCHMA-resolved for month
    // validation; see resolvedCalendar).
    calendar = first as Calendar;
    calendarExplicit = true;
    rest = tokens.slice(1);
  }
  if (rest.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }

  // The Hebrew calendar year may be typed with the AM (Anno Mundi)
  // prefix: GEDCOM 5.5.5 (p.84) recommends that readers "should accept
  // AM, as users may have entered this directly". The prefix carries no
  // information beyond the calendar escape itself and is dropped.
  if (calendar === 'HEBREW' && (rest[0] as string).toUpperCase() === 'AM') {
    rest = rest.slice(1);
  }
  if (rest.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }

  // The BCE suffix. 5.5.1 spells it B.C. (year-only form); GEDCOM 5.5.5
  // (p.77) additionally makes the spellings BCE and BC official, with
  // BCE preferred — all three mean the same thing, are accepted in any
  // 5.x file, and normalize to the BCE epoch. The full grammar also
  // accepts the suffix on every date form (the 7.0 rule: the epoch may
  // follow any date) and the 7.0 extension epochs.
  let epoch: Epoch | undefined;
  const last = rest[rest.length - 1] as string;
  const lastUpper = last.toUpperCase();
  if (lastUpper === 'B.C.' || lastUpper === 'BCE' || lastUpper === 'BC') {
    if (calendar !== 'GREGORIAN' && calendar !== 'JULIAN') {
      fail('date.bad-epoch', `The BCE epoch is not permitted in the ${calendar} calendar`, position);
    }
    if (!full && rest.length !== 2) {
      fail('date.bad-epoch', `The ${lastUpper} suffix is only permitted on a year-only date`, position);
    }
    epoch = 'BCE';
    rest = rest.slice(0, -1);
  } else if (full && last.startsWith('_')) {
    epoch = epochOf(calendar, last, position);
    rest = rest.slice(0, -1);
  }
  if (rest.length === 0) {
    fail('date.invalid', 'A date must have a year', position);
  }

  // Dual years: NUMBER/NUMBER (permitted in every 5.5.1 date form, since
  // YEAR_GREG appears in all three DATE_GREG alternatives).
  let dualYear = false;
  const yearToken = rest[rest.length - 1] as string;
  if (/^\d+\/\d+$/.test(yearToken)) {
    dualYear = true;
    // The second number replaces the last digits of the first (1699/00 is
    // 1699 or 1700); if the result is before the first year, the century
    // rolled over. The raw text goes to a PHRASE by the assembler.
    const slash = yearToken.indexOf('/');
    const first = yearToken.slice(0, slash);
    const second = yearToken.slice(slash + 1);
    const composed = first.slice(0, Math.max(first.length - second.length, 0)) + second;
    let year = safeInteger(composed, position, 'date.bad-year');
    if (year < safeInteger(first, position, 'date.bad-year')) {
      year += 10 ** second.length;
      if (!Number.isSafeInteger(year)) {
        fail('date.bad-year', `The year "${yearToken}" is beyond the exactly representable range`, position);
      }
    }
    rest = [...rest.slice(0, -1), String(year)];
  }

  // A documented extension calendar (SCHMA → g7:cal-…) validates its
  // months against the standard calendar it abbreviates.
  const monthCalendar = resolvedCalendar(calendar, resolve);
  let year: number | undefined;
  let month: GedcomMonth | undefined;
  let day: number | undefined;
  if (rest.length === 1) {
    year = parseYear(rest[0] as string, position);
  } else if (rest.length === 2 && /^\d+$/.test(rest[0] as string)) {
    // The year-less form "<DAY> <MONTH>" of GEDCOM 5.5.5 DATE_GREG
    // (p.83) — a birthday whose year is unknown. Accepted in any 5.x
    // file. Gregorian only; DATE_JULN has no such alternative.
    if (calendar !== 'GREGORIAN') {
      fail('date.invalid', 'A year-less day+month date is only valid in the GREGORIAN calendar', position);
    }
    day = Number(rest[0]);
    month = monthOf(calendar, rest[1] as string, position, resolve);
    const max = month === 'FEB' ? 29 : GREGORIAN_DAY_MAX[month as GregorianMonth];
    if (day < 1 || day > max) {
      fail('date.bad-day', `Day ${day} is invalid for the month ${month as string}`, position);
    }
  } else if (rest.length === 2) {
    month = monthOf(monthCalendar, rest[0] as string, position, resolve);
    year = parseYear(rest[1] as string, position);
  } else if (rest.length === 3) {
    if (!/^\d+$/.test(rest[0] as string)) {
      fail('date.bad-day', `Invalid day "${rest[0]}"`, position);
    }
    day = Number(rest[0]);
    month = monthOf(monthCalendar, rest[1] as string, position, resolve);
    year = parseYear(rest[2] as string, position);
    checkDay(calendar, month, day, year, epoch, position);
  } else {
    fail('date.invalid', `Too many date components: "${rest.join(' ')}"`, position);
  }
  return { fields: makeFields(calendar, year, day, month, epoch, calendarExplicit), dualYear };
}

/** Parses a GEDCOM 7.0 Time value. */
export function parseTime70(text: string, position: SourcePosition): TimeValue {
  text = normalizeTimeText(text);
  const match = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?(Z)?$/.exec(text);
  if (!match) {
    fail('time.invalid', `Invalid time "${text}"; expected "<hour>:<minute>[:<second>[.<fraction>]][Z]"`, position);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23) {
    fail('time.invalid', `Invalid hour ${hour}; the 24-hour clock ends at 23`, position);
  }
  if (minute > 59) {
    fail('time.invalid', `Invalid minute ${minute}`, position);
  }
  const time: TimeValue = { hour, minute };
  if (match[3] !== undefined) {
    time.second = Number(match[3]);
    if (time.second > 59) {
      fail('time.invalid', `Invalid second ${time.second}`, position);
    }
  }
  if (match[4] !== undefined) {
    time.fraction = match[4];
  }
  if (match[5] !== undefined) {
    time.utc = true;
  }
  return time;
}

/** Parses a GEDCOM 5.5.1 Time value (no UTC marker). */
export function parseTime551(text: string, position: SourcePosition): TimeValue {
  text = normalizeTimeText(text);
  const match = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?$/.exec(text);
  if (!match) {
    fail('time.invalid', `Invalid time "${text}"; expected "<hour>:<minute>[:<second>[.<fraction>]]"`, position);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23) {
    fail('time.invalid', `Invalid hour ${hour}; the 24-hour clock ends at 23`, position);
  }
  if (minute > 59) {
    fail('time.invalid', `Invalid minute ${minute}`, position);
  }
  const time: TimeValue = { hour, minute };
  if (match[3] !== undefined) {
    time.second = Number(match[3]);
    if (time.second > 59) {
      fail('time.invalid', `Invalid second ${time.second}`, position);
    }
  }
  if (match[4] !== undefined) {
    time.fraction = match[4];
  }
  return time;
}

/**
 * The shared numeric core of the 7.0 and 5.5.1 age grammars: an optional
 * bound followed by `<number><unit>` components in the version's order.
 * The `expected` string spells the allowed units in the error message.
 */
function parseAgeParts(text: string, order: readonly string[], expected: string, position: SourcePosition): AgeValue {
  const KIND_NAMES: Record<string, string> = { y: 'years', m: 'months', w: 'weeks', d: 'days' };
  let rest = text.trim();
  const age: AgeValue = {};
  if (rest.startsWith('<') || rest.startsWith('>')) {
    age.bound = rest[0] as AgeBound;
    rest = rest.slice(1).trim();
  }
  let lastKind = '';
  for (const part of rest === '' ? [] : rest.split(/ +/)) {
    const match = /^(\d+)([ymwd])$/.exec(part);
    if (!match || !order.includes(match[2] as string)) {
      fail('age.invalid', `Invalid age component "${part}"; expected "${expected}"`, position);
    }
    const kind = match[2] as string;
    if (order.indexOf(kind) <= order.indexOf(lastKind)) {
      fail(
        'age.invalid',
        `Age components must appear in the order ${order.map((k) => KIND_NAMES[k] as string).join(', ')}; got "${part}" after "${lastKind}"`,
        position,
      );
    }
    lastKind = kind;
    const count = safeInteger(match[1] as string, position, 'integer.out-of-range');
    if (kind === 'y') {
      age.years = count;
    } else if (kind === 'm') {
      age.months = count;
    } else if (kind === 'w') {
      age.weeks = count;
    } else {
      age.days = count;
    }
  }
  if (lastKind === '' && age.bound === undefined) {
    fail('age.invalid', 'An age must have at least one duration component', position);
  }
  return age;
}

/** Parses a GEDCOM 7.0 Age value. */
export function parseAge70(text: string, position: SourcePosition): AgeValue {
  return parseAgeParts(text, ['y', 'm', 'w', 'd'], '<number>y|m|w|d', position);
}

/**
 * The unit letters of the age grammars, plus the German J/M/T letters
 * of the GEDCOM-L Addendum §8.2 correction examples (J = Jahr, M =
 * Monat, T = Tag). The compact `w` letter is deliberately absent: the
 * addendum converts only the word forms week/weeks/Wochen to days, and
 * `5w` (the 7.0 spelling) stays an error in a 5.x file.
 */
const AGE_UNIT_LETTERS: ReadonlyMap<string, 'y' | 'm' | 'd'> = new Map([
  ['Y', 'y'],
  ['J', 'y'],
  ['M', 'm'],
  ['D', 'd'],
  ['T', 'd'],
]);

/**
 * The spelled-out age unit words the GEDCOM-L Addendum §8.2 asks
 * readers to convert to the ymd letters: the English year(s)/month(s)/
 * day(s)/week(s) forms, the German Jahr(e)/Monat(e)/Tag(e)/Woche(n)
 * forms, and the abbreviations yr/mo/da.
 */
const AGE_UNIT_WORDS: ReadonlyMap<string, 'y' | 'm' | 'd' | 'w'> = new Map([
  ['Y', 'y'],
  ['J', 'y'],
  ['YR', 'y'],
  ['YEAR', 'y'],
  ['YEARS', 'y'],
  ['JAHR', 'y'],
  ['JAHRE', 'y'],
  ['M', 'm'],
  ['MO', 'm'],
  ['MON', 'm'],
  ['MONTH', 'm'],
  ['MONTHS', 'm'],
  ['MONAT', 'm'],
  ['MONATE', 'm'],
  ['D', 'd'],
  ['T', 'd'],
  ['DA', 'd'],
  ['DAY', 'd'],
  ['DAYS', 'd'],
  ['TAG', 'd'],
  ['TAGE', 'd'],
  ['W', 'w'],
  ['WK', 'w'],
  ['WEEK', 'w'],
  ['WEEKS', 'w'],
  ['WOCHE', 'w'],
  ['WOCHEN', 'w'],
]);

/**
 * The GEDCOM-L Addendum §8.2 "Corrections to GEDCOM Files" for the AGE
 * tag: faulty spellings real files carry, corrected per the addendum's
 * examples ("These suggestions are for guidance, there is no obligation
 * to follow these suggestions when importing a faulty file" — the
 * addendum names them suggestions; this package follows them):
 *
 * - a plain number is an age in years: `65` → `65y` (also `0` → `0y`);
 * - a space between the number and the unit is deleted: `65 y` → `65y`;
 * - three number groups separated by spaces get the units by position:
 *   `65 10 25` → `65y 10m 25d`;
 * - three groups separated by hyphens likewise: `65-10-25` → `65y 10m
 *   25d`;
 * - the German letters J/M/T are converted: `65J 10M 25T` → `65y 10m
 *   25d`;
 * - the spelled-out words (English and German, plus yr/mo/da) are
 *   converted: `65 years 10 months 25 days` → `65y 10m 25d`;
 * - weeks are converted to days and added to the days: `5 weeks 2
 *   days` → `37d`;
 * - the inaccuracy prefixes ABT/ABOUT/~ are deleted: `ABOUT 65y` →
 *   `65y`;
 * - negative months/days are made positive, borrowing from the
 *   preceding unit (a month counts 30 days): `65y -5d` → `64y 11m
 *   25d`.
 *
 * The `<`/`>` bound and the CHILD/INFANT/STILLBORN keywords are
 * untouched (handled before and after this function). Returns the
 * corrected canonical `<number><unit>` form; fails with `age.invalid`
 * when the text matches none of the faulty forms.
 */
function correctAge551(text: string, position: SourcePosition): string {
  let rest = text.trim();
  let bound = '';
  if (rest.startsWith('<') || rest.startsWith('>')) {
    bound = rest[0] as string;
    rest = rest.slice(1).trim();
  }
  const approx = /^(?:ABT|ABOUT)\b\s*/i.exec(rest) ?? (rest.startsWith('~') ? ['~'] : null);
  if (approx !== null) {
    rest = rest.slice(approx[0].length).trim();
  }
  if (/^\d+$/.test(rest)) {
    return `${bound}${rest}y`;
  }
  const hyphenTriple = /^(\d+)-(\d+)-(\d+)$/.exec(rest);
  if (hyphenTriple !== null) {
    return `${bound}${hyphenTriple[1]}y ${hyphenTriple[2]}m ${hyphenTriple[3]}d`;
  }
  const parts: Array<{ value: number; unit?: 'y' | 'm' | 'd' | 'w' }> = [];
  for (const token of rest.split(/\s+/)) {
    const numbered = /^(-?\d+)([ymd]|[JMT])$/i.exec(token);
    if (numbered !== null) {
      parts.push({
        value: Number(numbered[1]),
        unit: AGE_UNIT_LETTERS.get((numbered[2] as string).toUpperCase()) as 'y' | 'm' | 'd',
      });
      continue;
    }
    if (/^-?\d+$/.test(token)) {
      parts.push({ value: Number(token) });
      continue;
    }
    const word = AGE_UNIT_WORDS.get(token.toUpperCase());
    if (word !== undefined) {
      const last = parts[parts.length - 1];
      if (last === undefined || last.unit !== undefined) {
        fail('age.invalid', `Invalid age component "${token}"; a unit must follow its number`, position);
      }
      last.unit = word;
      continue;
    }
    fail('age.invalid', `Invalid age component "${token}"; expected "<number>y|m|d"`, position);
  }
  if (parts.length === 0) {
    fail('age.invalid', 'An age must have at least one duration component', position);
  }
  // A bare number list: the addendum assigns the units by position when
  // exactly three groups are offered.
  if (parts.every((part) => part.unit === undefined)) {
    if (parts.length !== 3) {
      fail(
        'age.invalid',
        `A bare-number age must have exactly three groups (years months days), got "${rest}"`,
        position,
      );
    }
    (parts[0] as { unit?: 'y' | 'm' | 'd' | 'w' }).unit = 'y';
    (parts[1] as { unit?: 'y' | 'm' | 'd' | 'w' }).unit = 'm';
    (parts[2] as { unit?: 'y' | 'm' | 'd' | 'w' }).unit = 'd';
  }
  let years: number | undefined;
  let months: number | undefined;
  let days: number | undefined;
  let weeks = 0;
  // The first-appearance order of the units: the corrected string keeps
  // it, so the strict grammar still rejects out-of-order inputs like
  // `5d 5y` (the addendum corrections do not reorder components).
  const order: Array<'y' | 'm' | 'd'> = [];
  const seen = new Set<'y' | 'm' | 'd'>();
  for (const part of parts) {
    if (part.unit === undefined) {
      fail(
        'age.invalid',
        `Invalid age component "${part.value}"; a bare number needs a unit or two more groups`,
        position,
      );
    }
    if (part.unit === 'y') {
      years = part.value;
    } else if (part.unit === 'm') {
      months = part.value;
    } else if (part.unit === 'd') {
      days = part.value;
    } else {
      weeks += part.value;
    }
    const orderUnit: 'y' | 'm' | 'd' = part.unit === 'w' ? 'd' : part.unit;
    if (!seen.has(orderUnit)) {
      seen.add(orderUnit);
      order.push(orderUnit);
    }
  }
  // Weeks become days (the addendum: convert to days and add to the
  // existing days); 5.5.1 has no weeks component.
  if (weeks > 0) {
    days = (days ?? 0) + weeks * 7;
  }
  // Negative months/days are made positive, borrowing from the
  // preceding unit (a month counts 30 days).
  if (days !== undefined && days < 0) {
    while (days < 0) {
      if ((months ?? 0) > 0) {
        months = (months as number) - 1;
        days += 30;
      } else {
        years = (years ?? 0) - 1;
        months = (months ?? 0) + 11;
        days += 30;
      }
    }
  }
  if ((months ?? 0) < 0) {
    while ((months as number) < 0) {
      years = (years ?? 0) - 1;
      months = (months as number) + 12;
    }
  }
  if ((years ?? 0) < 0) {
    fail('age.invalid', `A negative year component cannot be corrected in "${text}"`, position);
  }
  const outUnits: Array<'y' | 'm' | 'd'> = [];
  const outValues: number[] = [];
  for (const unit of order) {
    const value = unit === 'y' ? years : unit === 'm' ? months : days;
    if (value !== undefined) {
      outUnits.push(unit);
      outValues.push(value);
    }
  }
  // Months introduced by the negative-day borrowing: insert them in
  // their natural position (between years and days).
  if (months !== undefined && !outUnits.includes('m')) {
    const dayIndex = outUnits.indexOf('d');
    if (dayIndex === -1) {
      outUnits.push('m');
      outValues.push(months);
    } else {
      outUnits.splice(dayIndex, 0, 'm');
      outValues.splice(dayIndex, 0, months);
    }
  }
  if (outUnits.length === 0) {
    return `${bound}0y`;
  }
  return `${bound}${outUnits.map((unit, index) => `${outValues[index]}${unit}`).join(' ')}`;
}

/** Parses a GEDCOM 5.5.1 Age value (no weeks; CHILD/INFANT/STILLBORN keywords). */
export function parseAge551(text: string, position: SourcePosition): AgeValue {
  const upper = text.trim().toUpperCase();
  if (upper === 'CHILD') {
    return { description: 'CHILD' };
  }
  if (upper === 'INFANT') {
    return { description: 'INFANT' };
  }
  if (upper === 'STILLBORN') {
    return { description: 'STILLBORN' };
  }
  // The GEDCOM-L Addendum §8.2 corrections: the faulty AGE spellings
  // are corrected first (see correctAge551), then the strict grammar
  // parses the canonical form.
  return parseAgeParts(correctAge551(text, position), ['y', 'm', 'd'], '<number>y|m|d', position);
}

/**
 * Parses an Age value: the 5.5.1 keywords and corrected spellings plus
 * the 7.0 `<number>y|m|w|d` components. A payload matching the 7.0
 * component shape parses with the 7.0 grammar (which keeps weeks);
 * everything else goes through the 5.5.1 corrections (which convert
 * weeks to days).
 */
export function parseAge(text: string, position: SourcePosition): AgeValue {
  const upper = text.trim().toUpperCase();
  if (upper === 'CHILD' || upper === 'INFANT' || upper === 'STILLBORN') {
    return parseAge551(upper, position);
  }
  if (/^[<>]? *\d+[ymwd]( +\d+[ymwd])* *$/.test(text)) {
    return parseAge70(text, position);
  }
  return parseAge551(text, position);
}

/** Parses a List:Text payload (comma-separated, spaces around items trimmed). */
export function parseListText(text: string): ListText {
  return text.split(',').map((item) => item.trim());
}

/**
 * Parses an enumeration value: case-insensitive table membership (the
 * canonical value is returned), plus the 7.0 extension values (`_…`).
 * Both pipelines accept the same value set.
 */
export function parseEnum<K extends string>(
  text: string,
  table: Readonly<Record<K, string>>,
  position: SourcePosition,
): K | ExtensionTag {
  // White space around the value is tolerated (the full-leniency
  // container rule).
  text = text.trim();
  if (text in table) {
    return text as K;
  }
  const key = (Object.keys(table) as K[]).find((value) => value.toLowerCase() === text.toLowerCase());
  if (key !== undefined) {
    return key;
  }
  if (text.startsWith('_')) {
    return text as ExtensionTag;
  }
  fail(
    'enum.invalid-value',
    `"${text}" is not a permitted value (expected one of: ${Object.keys(table).join(', ')})`,
    position,
  );
}

/** Parses a List:Enum payload. */
export function parseListEnum<K extends string>(
  text: string,
  table: Readonly<Record<K, string>>,
  position: SourcePosition,
): Array<K | ExtensionTag> {
  return text.split(',').map((item) => parseEnum(item.trim(), table, position));
}

/**
 * Parses a RESN value: the wild writes `RESN none` (no restriction)
 * and lists like `RESN NONE, LOCKED` — the none parts are filtered
 * before the enum validation (the full-leniency container rule).
 */
export function parseRestrictionList(text: string, position: SourcePosition): Array<RestrictionEnum | ExtensionTag> {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '' && item.toUpperCase() !== 'NONE')
    .map((item) => parseEnum(item, RESTRICTION_ENUM_VALUES, position));
}

/** Parses a Personal Name payload (slash-delimited). */
export function parsePersonalName(text: string, _position: SourcePosition): PersonalName {
  const parts = text.split('/');
  if (parts.length === 1) {
    const name: PersonalName = {};
    const part0 = (parts[0] as string).trim();
    if (part0 !== '') {
      name.given = part0;
    }
    return name;
  }
  if (parts.length === 3) {
    const name: PersonalName = {};
    const part0 = (parts[0] as string).trim();
    const part1 = (parts[1] as string).trim();
    const part2 = (parts[2] as string).trim();
    if (part0 !== '') {
      name.given = part0;
    }
    if (part1 !== '') {
      name.surname = part1;
    }
    if (part2 !== '') {
      name.suffix = part2;
    }
    return name;
  }
  // The slashes do not form the standard shape; the whole text is
  // kept as the given name (the full-leniency container rule —
  // nothing is dropped).
  return fallbackPersonalName(text);
}

/** Parses a Latitude payload (N/S + decimal degrees). The lenient
 *  to N) and a degrees-minutes-seconds spelling (`+50° 3' 1.49"`,
 *  direction first) — are accepted too (the full-leniency container
 *  rule; nothing is dropped). */
export function parseLatitude(text: string, position: SourcePosition): Latitude {
  const trimmed = text.trim();
  const match = /^([NS])(90|[0-8]?\d)(?:\.(\d+))?$/.exec(trimmed);
  if (match !== null) {
    const degrees = Number(match[3] !== undefined ? `${match[2]}.${match[3]}` : match[2]);
    return { direction: match[1] as 'N' | 'S', degrees };
  }
  const bare = /^([+-]?(?:90|[0-8]?\d)(?:\.\d+)?)$/.exec(trimmed);
  if (bare !== null) {
    const degrees = Number(bare[1]);
    if (degrees <= 90) {
      return { direction: 'N', degrees };
    }
  }
  const dms = /^([NS])?([+-]?\d{1,2})°\s*(\d{1,2})'\s*(\d{1,2}(?:\.\d+)?)"$/.exec(trimmed);
  if (dms !== null) {
    const degrees = Number(dms[2]) + Number(dms[3]) / 60 + Number(dms[4]) / 3600;
    if (degrees <= 90) {
      return {
        direction: (dms[1] as 'N' | 'S' | undefined) ?? (Number(dms[2]) < 0 ? 'S' : 'N'),
        degrees: Math.abs(degrees),
      };
    }
  }
  // The colon-separated DMS of the webtrees exports (`N46::3::19"`):
  // the degree and minute signs are the double colons, and the
  // trailing double quote is dropped. The single-colon spelling
  // (`N46:3:19`) is accepted the same way.
  const colon = /^([NS])(\d{1,2}):{1,2}(\d{1,2}):{1,2}(\d{1,2}(?:\.\d+)?)"?$/.exec(trimmed);
  if (colon !== null) {
    const degrees = Number(colon[2]) + Number(colon[3]) / 60 + Number(colon[4]) / 3600;
    if (degrees <= 90) {
      return { direction: colon[1] as 'N' | 'S', degrees };
    }
  }
  fail(
    'latitude.invalid',
    `Invalid latitude "${trimmed}"; expected "N" or "S" followed by decimal degrees 0–90`,
    position,
  );
}

/** Parses a Longitude payload (E/W + decimal degrees). The lenient
 *  forms real files carry — a bare decimal number (direction defaults
 *  to E) — are accepted too (the full-leniency container rule). */
export function parseLongitude(text: string, position: SourcePosition): Longitude {
  const trimmed = text.trim();
  const match = /^([EW])(180|1[0-7]\d|0?\d{1,2})(?:\.(\d+))?$/.exec(trimmed);
  if (match !== null) {
    const degrees = Number(match[3] !== undefined ? `${match[2]}.${match[3]}` : match[2]);
    return { direction: match[1] as 'E' | 'W', degrees };
  }
  const bare = /^([+-]?(?:180|1[0-7]\d|0?\d{1,2})(?:\.\d+)?)$/.exec(trimmed);
  if (bare !== null) {
    const degrees = Number(bare[1]);
    if (degrees <= 180) {
      return { direction: 'E', degrees };
    }
  }
  // The DMS spelling (`+19° 56' 21.48"`, the gedcom4j samples): the
  // direction defaults from the sign — positive is East, negative
  // West — like the latitude DMS defaults from the sign.
  const dms = /^([EW])?([+-]?\d{1,3})°\s*(\d{1,2})'\s*(\d{1,2}(?:\.\d+)?)"$/.exec(trimmed);
  if (dms !== null) {
    const degrees = Number(dms[2]) + Number(dms[3]) / 60 + Number(dms[4]) / 3600;
    if (degrees <= 180) {
      return {
        direction: (dms[1] as 'E' | 'W' | undefined) ?? (Number(dms[2]) < 0 ? 'W' : 'E'),
        degrees: Math.abs(degrees),
      };
    }
  }
  // The colon-separated DMS of the webtrees exports (`E14::30::52"`):
  // the same double-colon spelling the latitude accepts, with the
  // trailing double quote dropped.
  const colon = /^([EW])(\d{1,3}):{1,2}(\d{1,2}):{1,2}(\d{1,2}(?:\.\d+)?)"?$/.exec(trimmed);
  if (colon !== null) {
    const degrees = Number(colon[2]) + Number(colon[3]) / 60 + Number(colon[4]) / 3600;
    if (degrees <= 180) {
      return { direction: colon[1] as 'E' | 'W', degrees };
    }
  }
  fail(
    'longitude.invalid',
    `Invalid longitude "${trimmed}"; expected "E" or "W" followed by decimal degrees 0–180`,
    position,
  );
}

/** Parses a 7.0 Tag Definition payload (`_TAG URI`). */
export function parseTagDefinition(text: string, position: SourcePosition): TagDefinitionValue {
  const space = text.indexOf(' ');
  if (space === -1) {
    fail('tagdef.invalid', `Invalid tag definition "${text}"; expected "<_tag> <URI>"`, position);
  }
  const tag = text.slice(0, space);
  const uri = text.slice(space + 1);
  if (!/^_[A-Z0-9_]+$/.test(tag)) {
    fail('tagdef.invalid', `Invalid extension tag "${tag}" in a tag definition`, position);
  }
  // oxlint-disable-next-line no-control-regex -- URIs must reject control characters
  if (uri === '' || /[\s\u0000-\u001f\u007f]/.test(uri)) {
    fail('uri.invalid', `Invalid URI "${uri}" in a tag definition`, position);
  }
  return { tag: tag as `_${string}`, uri };
}

/**
 * Parses a 5.x MULTIMEDIA_FORMAT payload: the union of the 5.5.1 set
 * (GEDCOM 5.5.1 §2 p.54) and the GEDCOM 5.5.5 set (5.5.5 §2 p.94:
 * the modern formats AAC, AVI, ePub, FLAC, MKV, mobi, MP3, PDF and
 * PNG, the restored JPEG/TIFF, with OLE dropped) — 5.x import accepts
 * the union of both sets plus OLE. The 5.5.1 serializer still writes
 * only the 5.5.1 set.
 */
export function parseMediaFormat551(
  text: string,
  position: SourcePosition,
): (typeof MULTIMEDIA_FORMATS_551)[number] | (typeof MULTIMEDIA_FORMATS_555)[number] {
  const known: readonly string[] = [...MULTIMEDIA_FORMATS_551, ...MULTIMEDIA_FORMATS_555];
  const lower = text.toLowerCase();
  const match = known.find((format) => format.toLowerCase() === lower);
  if (match !== undefined) {
    return match as (typeof MULTIMEDIA_FORMATS_551)[number];
  }
  fail(
    'enum.invalid-value',
    `"${text}" is not a permitted 5.5.1 multimedia format (expected one of: ${known.join(', ')})`,
    position,
  );
}

/**
 * Parses the FORM payload: the fixed MULTIMEDIA_FORMAT set (both the
 * 5.5.1 and the 5.5.5 spellings, canonical 5.5.1 spelling returned) or
 * any free text (the 7.0 MIME form) — a 7.0 file writing the fixed
 * spellings and a 5.x file writing a MIME both import.
 */
export function parseMediaFormat(raw: string): string {
  const known: readonly string[] = [...MULTIMEDIA_FORMATS_551, ...MULTIMEDIA_FORMATS_555];
  const lower = raw.toLowerCase();
  const match = known.find((format) => format.toLowerCase() === lower);
  return match ?? raw;
}

/** Parses a 5.5.1 LANGUAGE_ID payload (fixed table, case-insensitive). */
export function parseLanguage551(text: string, position: SourcePosition): (typeof LANGUAGE_IDS_551)[number] {
  const found = LANGUAGE_IDS_551.find((id) => id.toLowerCase() === text.toLowerCase());
  if (found !== undefined) {
    return found;
  }
  fail('enum.invalid-value', `"${text}" is not in the 5.5.1 LANGUAGE_ID table`, position);
}
