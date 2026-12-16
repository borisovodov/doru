/**
 * Canonical calendar vocabulary for genealogical dates.
 *
 * The stored `DateValue` uses one month-code table per calendar and keeps
 * Gregorian as the absent calendar. These helpers are the single source of
 * truth for month membership, days per month and leap rules used by the UI
 * date text parser, the agent date parser, validation and date ordering.
 */

export const GREGORIAN_MONTH_CODES = [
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
] as const;

export const FRENCH_REPUBLICAN_MONTH_CODES = [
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
] as const;

export const HEBREW_COMMON_MONTH_CODES = [
  'TSH',
  'CSH',
  'KSL',
  'TVT',
  'SHV',
  'ADS',
  'NSN',
  'IYR',
  'SVN',
  'TMZ',
  'AAV',
  'ELL',
] as const;

export const HEBREW_LEAP_MONTH_CODES = [
  'TSH',
  'CSH',
  'KSL',
  'TVT',
  'SHV',
  'ADR',
  'ADS',
  'NSN',
  'IYR',
  'SVN',
  'TMZ',
  'AAV',
  'ELL',
] as const;

export type DateCalendarKind = 'gregorian' | 'julian' | 'french_republican' | 'hebrew' | 'extension';

/** Classifies a stored calendar name; absent/empty means Gregorian. */
export function dateCalendarKind(calendar: string | undefined): DateCalendarKind {
  switch (calendar) {
    case undefined:
    case '':
    case 'gregorian':
      return 'gregorian';
    case 'julian':
      return 'julian';
    case 'french_republican':
      return 'french_republican';
    case 'hebrew':
      return 'hebrew';
    default:
      return 'extension';
  }
}

/** Gregorian and Julian dates use the numeric day/month/year input form. */
export function isNumericCalendar(calendar: string | undefined): boolean {
  const kind = dateCalendarKind(calendar);
  return kind === 'gregorian' || kind === 'julian';
}

/** The 1-based month number of a Gregorian/Julian month code. */
export function gregorianMonthNumber(month: string): number | undefined {
  const index = (GREGORIAN_MONTH_CODES as readonly string[]).indexOf(month.trim().toUpperCase());
  return index === -1 ? undefined : index + 1;
}

/** GEDCOM extension month tags are opaque and start with an underscore. */
export function isExtensionMonthTag(token: string): boolean {
  return /^_[A-Za-z0-9_]+$/.test(token);
}

/** True for a canonical month code valid in the calendar. */
export function isValidMonthCode(calendar: string | undefined, month: string): boolean {
  if (month === '' || month !== month.trim()) {
    return false;
  }
  if (isExtensionMonthTag(month)) {
    return true;
  }
  const kind = dateCalendarKind(calendar);
  if (kind === 'french_republican') {
    return (FRENCH_REPUBLICAN_MONTH_CODES as readonly string[]).includes(month);
  }
  if (kind === 'hebrew') {
    return (HEBREW_LEAP_MONTH_CODES as readonly string[]).includes(month);
  }
  if (kind === 'extension') {
    // Extension calendars define their own month vocabulary; the friendly
    // parser canonicalizes ordinary alphabetic codes to uppercase.
    return /^[A-Z]{2,}$/.test(month);
  }
  return (GREGORIAN_MONTH_CODES as readonly string[]).includes(month);
}

/** Hebrew leap-year rule used by numeric month selection. */
export function isHebrewLeapYear(year: number): boolean {
  return (7 * year + 1) % 19 < 7;
}

/** Gregorian/Julian leap-year rule (Julian years are divisible by 4). */
export function isLeapYear(year: number, calendar: string | undefined): boolean {
  return dateCalendarKind(calendar) === 'julian'
    ? year % 4 === 0
    : year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** Days from the Hebrew epoch to the start of `year` (before the postponements). */
function hebrewElapsedDays(year: number): number {
  const months = Math.floor((235 * year - 234) / 19);
  const parts = 12084 + 13753 * months;
  let days = months * 29 + Math.floor(parts / 25920);
  if ((3 * (days + 1)) % 7 < 3) {
    days += 1;
  }
  return days;
}

/** The JDN-relative start of Hebrew `year`, with the Hillel II postponements. */
function hebrewNewYear(year: number): number {
  const elapsed = hebrewElapsedDays(year);
  const next = hebrewElapsedDays(year + 1);
  const previous = hebrewElapsedDays(year - 1);
  if (next - elapsed === 356) {
    return elapsed + 2;
  }
  if (elapsed - previous === 382) {
    return elapsed + 1;
  }
  return elapsed;
}

/** Hebrew month lengths by Tishri-first position for a known year. */
function hebrewMonthLengths(year: number): readonly number[] {
  const yearLength = hebrewNewYear(year + 1) - hebrewNewYear(year);
  const longHeshvan = yearLength % 10 === 5;
  const shortKislev = yearLength % 10 === 3;
  return isHebrewLeapYear(year)
    ? [30, longHeshvan ? 30 : 29, shortKislev ? 29 : 30, 29, 30, 30, 29, 30, 29, 30, 29, 30, 29]
    : [30, longHeshvan ? 30 : 29, shortKislev ? 29 : 30, 29, 30, 29, 30, 29, 30, 29, 30, 29];
}

const HEBREW_MAX_DAYS: Readonly<Record<string, number>> = {
  TSH: 30,
  CSH: 30,
  KSL: 30,
  TVT: 29,
  SHV: 30,
  ADR: 30,
  ADS: 29,
  NSN: 30,
  IYR: 29,
  SVN: 30,
  TMZ: 29,
  AAV: 30,
  ELL: 29,
};

/** Maximum day for a Hebrew month, year-aware when the year is present. */
function hebrewMaxDayInMonth(month: string, year?: number): number {
  if (year !== undefined) {
    const order = isHebrewLeapYear(year) ? HEBREW_LEAP_MONTH_CODES : HEBREW_COMMON_MONTH_CODES;
    const position = (order as readonly string[]).indexOf(month);
    if (position !== -1) {
      return hebrewMonthLengths(year)[position] ?? 30;
    }
  }
  return HEBREW_MAX_DAYS[month] ?? 30;
}

/** Days in a numeric Gregorian/Julian month (1-based), for date ordering. */
export function daysInGregorianMonth(year: number, monthNumber: number, calendar: string | undefined): number {
  const leap = isLeapYear(year, calendar);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][monthNumber - 1] ?? 31;
}

/**
 * Maximum day accepted for a month code. Unknown extension tags in the
 * numeric calendars keep the historical lenient 31-day ceiling; extension
 * calendars use GEDCOM's largest known maximum, 36.
 */
export function maxDayInMonth(calendar: string | undefined, month: string, year?: number): number {
  const kind = dateCalendarKind(calendar);
  if (kind === 'french_republican') {
    if (month !== 'COMP') {
      return 30;
    }
    // Complementary days are five in a common year and six in a leap year
    // (An III, VII and XI). A year-less date keeps the larger possible limit.
    return year === undefined || year % 4 === 3 ? 6 : 5;
  }
  if (kind === 'hebrew') {
    return hebrewMaxDayInMonth(month, year);
  }
  if (kind === 'extension') {
    return 36;
  }
  const index = (GREGORIAN_MONTH_CODES as readonly string[]).indexOf(month);
  if (index === -1) {
    return 31;
  }
  if (index === 1) {
    // A year-less February accepts the leap day; the UI stores partial dates
    // whose precision is intentionally unknown.
    return year === undefined || isLeapYear(year, calendar) ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][index] ?? 31;
}

/** Month codes in numeric order for a calendar, when numeric months exist. */
export function monthCodesForCalendar(calendar: string | undefined, year: number): readonly string[] | undefined {
  switch (dateCalendarKind(calendar)) {
    case 'french_republican':
      return FRENCH_REPUBLICAN_MONTH_CODES;
    case 'hebrew':
      return isHebrewLeapYear(year) ? HEBREW_LEAP_MONTH_CODES : HEBREW_COMMON_MONTH_CODES;
    case 'gregorian':
    case 'julian':
      return GREGORIAN_MONTH_CODES;
    default:
      return undefined;
  }
}
