import type { DateValue } from './types';
import { dateYear } from './types';

/** The comparable key for ordering dates by their effective sort value. */
export interface DateSortKey {
  year: number;
  month: number;
  day: number;
  bound: number;
}

const GREGORIAN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const FRENCH_MONTHS = [
  'VEND',
  'BRUM',
  'FRIM',
  'NIVO',
  'PLUV',
  'VENT',
  'GERM',
  'FLOR',
  'PRAI',
  'MESS',
  'THER',
  'FRUC',
  'COMP',
];
const HEBREW_COMMON_MONTHS = ['TSH', 'CSH', 'KSL', 'TVT', 'SHV', 'ADS', 'NSN', 'IYR', 'SVN', 'TMZ', 'AAV', 'ELL'];
const HEBREW_LEAP_MONTHS = ['TSH', 'CSH', 'KSL', 'TVT', 'SHV', 'ADR', 'ADS', 'NSN', 'IYR', 'SVN', 'TMZ', 'AAV', 'ELL'];

/** Extension calendars are opaque; their SDATE cannot position a date. */
export function hasRecognisedCalendar(date: DateValue): boolean {
  const calendar = date.calendar;
  return (
    calendar === undefined ||
    calendar === '' ||
    calendar === 'julian' ||
    calendar === 'french_republican' ||
    calendar === 'hebrew'
  );
}

/** Compares two sort keys; undefined keys sort last. */
export function compareDateSortKeys(left: DateSortKey | undefined, right: DateSortKey | undefined): number {
  if (left === undefined) {
    return right === undefined ? 0 : 1;
  }
  if (right === undefined) {
    return -1;
  }
  return left.year - right.year || left.month - right.month || left.day - right.day || left.bound - right.bound;
}

/**
 * The recommended SDATE shape is `[[day] month] year`, but the wire type is
 * DateValue. Missing month/day compare at the start of the known interval;
 * BEF sorts before its component and AFT after it. Ranges use their start,
 * or their end when the start is open.
 */
export function dateSortKey(date: DateValue | undefined, hint = false): DateSortKey | undefined {
  if (date === undefined) {
    return undefined;
  }
  const component =
    date.component?.year !== undefined
      ? date.component
      : date.end?.year !== undefined
        ? date.end
        : (date.component ?? date.end);
  if (component === undefined || component.year === undefined) {
    return undefined;
  }
  const year = dateYear(component);
  if (year === undefined) {
    return undefined;
  }
  let normalizedYear = year;
  let month = monthPosition(date.calendar, component.year, component.month, hint);
  if (month === undefined) {
    return undefined;
  }
  let day = component.day ?? 1;
  const bound = date.kind === 'before' ? 0 : date.kind === 'after' ? 2 : 1;
  let hasExactDay = component.day !== undefined;
  if (date.kind === 'after' && component.month === undefined) {
    const boundary = yearEndBoundary(date.calendar, component.year);
    month = boundary.month;
    day = boundary.day;
    hasExactDay = true;
  } else if (date.kind === 'after' && component.day === undefined) {
    const gregorian = date.calendar === undefined || date.calendar === 'julian';
    day = gregorian ? daysInMonth(year, month, date.calendar) : 30;
    hasExactDay = true;
  }
  // Full Julian dates (including computed AFT boundaries) compare on the
  // Gregorian chronology. Partial Julian month/year dates cannot map to one
  // Gregorian day, so they keep their native calendar fields.
  if (date.calendar === 'julian' && hasExactDay) {
    const gregorian = julianToGregorian(normalizedYear, month, day);
    normalizedYear = gregorian.year;
    month = gregorian.month;
    day = gregorian.day;
  }
  return { year: normalizedYear, month, day, bound };
}

/** Converts a full Julian calendar date to its Gregorian year/month/day. */
function julianToGregorian(year: number, month: number, day: number): { year: number; month: number; day: number } {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const julianDay = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;

  const g = julianDay + 32044;
  const b = Math.floor((4 * g + 3) / 146097);
  const c = g - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m2 = Math.floor((5 * e + 2) / 153);
  return {
    year: 100 * b + d - 4800 + Math.floor(m2 / 10),
    month: m2 + 3 - 12 * Math.floor(m2 / 10),
    day: e - Math.floor((153 * m2 + 2) / 5) + 1,
  };
}

/** Month codes are calendar-specific; unknown extension calendars stay opaque. */
function monthPosition(
  calendar: string | undefined,
  year: number,
  month: string | undefined,
  hint: boolean,
): number | undefined {
  if (month === undefined) {
    return 1;
  }
  const code = month.toUpperCase();
  if (calendar === 'french_republican') {
    const index = FRENCH_MONTHS.indexOf(code);
    return index === -1 ? (hint ? undefined : 1) : index + 1;
  }
  if (calendar === 'hebrew') {
    const index = (hebrewIsLeap(year) ? HEBREW_LEAP_MONTHS : HEBREW_COMMON_MONTHS).indexOf(code);
    return index === -1 ? (hint ? undefined : 1) : index + 1;
  }
  if (calendar !== undefined && calendar !== 'julian') {
    // Opaque calendars still order display dates by year; an SDATE hint
    // with an unresolved month cannot position the fact.
    return hint ? undefined : 1;
  }
  const index = GREGORIAN_MONTHS.indexOf(code);
  return index === -1 ? (hint ? undefined : 1) : index + 1;
}

function hebrewIsLeap(year: number): boolean {
  return (7 * year + 1) % 19 < 7;
}

/** The final sortable month/day of a calendar year. */
function yearEndBoundary(calendar: string | undefined, year: number): { month: number; day: number } {
  if (calendar === 'french_republican') {
    return { month: 13, day: 31 };
  }
  if (calendar === 'hebrew') {
    return { month: hebrewIsLeap(year) ? 13 : 12, day: 30 };
  }
  return { month: 12, day: 31 };
}

function daysInMonth(year: number, month: number, calendar: string | undefined): number {
  const leap = calendar === 'julian' ? year % 4 === 0 : year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
}
