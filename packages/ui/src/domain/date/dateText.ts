/**
 * Text form of a date bound inside `DateEditor`.
 *
 * The editor keeps a plain text field as the primary input. Only structured
 * numeric dates are understood here — year, year-month, full dates and ISO
 * dates. The era, calendar and phrase are separate controls; free-form
 * phrases are kept verbatim by the editor instead of being interpreted.
 */

import { getSystemLocale, normalizeSystemLocale } from '@doru/platform';

/** The canonical GEDCOM month codes in calendar order. */
export const MONTH_CODES = [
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

export type DateOrder = 'dmy' | 'mdy' | 'ymd';

/** The component order and separator of numeric dates in a locale. */
export interface DateFormatStyle {
  order: DateOrder;
  /**
   * The literal printed between the numeric parts, for example "/", "."
   * or ". ". It comes from `Intl.DateTimeFormat.formatToParts`, so the
   * editor follows the operating system's regional convention.
   */
  separator: string;
}

/** The fields of one date bound as the draft stores them. */
export interface DateTextFields {
  year: string;
  month: string;
  day: string;
  calendar: string;
}

function fallbackSeparator(order: DateOrder): string {
  return order === 'ymd' ? '-' : order === 'mdy' ? '/' : '.';
}

/**
 * Bidi control marks wrap the literal separator in RTL locales (for example
 * U+200F before the slash in Arabic). They are invisible formatting, not part
 * of the numeric date the parser reads.
 */
function stripBidiMarks(value: string): string {
  return value.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
}

function isDatePart(part: Intl.DateTimeFormatPart): boolean {
  return part.type === 'year' || part.type === 'month' || part.type === 'day';
}

/** The component order and separator of numeric dates in the locale. */
export function dateFormatStyle(locale: string): DateFormatStyle {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(2000, 4, 12));
    const order = parts
      .filter(isDatePart)
      .map((part) => part.type[0])
      .join('');
    if (order === 'dmy' || order === 'mdy' || order === 'ymd') {
      const first = parts.findIndex(isDatePart);
      const second = parts.findIndex((part, index) => index > first && isDatePart(part));
      const separator =
        second === -1
          ? ''
          : parts
              .slice(first + 1, second)
              .map((part) => part.value)
              .join('');
      const cleanSeparator = stripBidiMarks(separator);
      return {
        order,
        separator: cleanSeparator === '' ? fallbackSeparator(order) : cleanSeparator,
      };
    }
  } catch {
    // A malformed locale falls back to the day-first order.
  }
  return { order: 'dmy', separator: '.' };
}

/** The region of a locale tag, including the macOS `@rg=XX` override. */
function systemRegion(systemLocale: string): string | undefined {
  const override = /@rg=([a-z]{2})/i.exec(systemLocale)?.[1];
  if (override !== undefined) {
    return override.toUpperCase();
  }
  try {
    return new Intl.Locale(normalizeSystemLocale(systemLocale)).region;
  } catch {
    return undefined;
  }
}

/**
 * The numeric date style from the operating system's regional settings.
 *
 * The UI language stays in charge of month and weekday names, but the
 * numeric order and separator belong to the OS region. `normalizeSystemLocale`
 * alone is not enough on macOS: `en-US@rg=ruzzzz` becomes `en-RU`, which
 * `Intl` still formats month-first. The region override is folded into a
 * locale of that region's main language (`ru-RU`), whose date pattern is
 * day-first, matching the OS.
 */
export function systemDateFormat(fallbackLocale: string): DateFormatStyle {
  const systemLocale = getSystemLocale();
  if (systemLocale === undefined) {
    return dateFormatStyle(fallbackLocale);
  }
  const region = systemRegion(systemLocale);
  if (region !== undefined) {
    try {
      const maximized = new Intl.Locale(`und-${region}`).maximize();
      const regionLocale = `${maximized.language}-${maximized.region ?? region}`;
      return dateFormatStyle(regionLocale);
    } catch {
      // Fall through to the normalized tag below.
    }
  }
  return dateFormatStyle(normalizeSystemLocale(systemLocale));
}

/** Gregorian and Julian dates use the numeric day/month/year form; others keep codes. */
export function isNumericCalendar(calendar: string | undefined): boolean {
  return calendar === undefined || calendar === '' || calendar === 'julian';
}

/** The 1-based month number of a Gregorian/Julian month code. */
export function monthNumber(month: string): number | undefined {
  const index = (MONTH_CODES as readonly string[]).indexOf(month.trim().toUpperCase());
  return index === -1 ? undefined : index + 1;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isLeapYear(year: number, calendar?: string): boolean {
  if (calendar === 'julian') {
    return year % 4 === 0;
  }
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(month: number, year?: number, calendar?: string): number {
  switch (month) {
    case 2:
      return year === undefined || isLeapYear(year, calendar) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function numeric(text: string): boolean {
  return /^\d+$/.test(text);
}

/** Formats one bound of a date draft as the text shown in its input. */
export function formatDateText(fields: DateTextFields, style: DateFormatStyle): string {
  if (fields.year === '' && fields.month === '' && fields.day === '') {
    return '';
  }
  const yearText = fields.year;
  if (!isNumericCalendar(fields.calendar)) {
    return [fields.day, fields.month, yearText].filter((part) => part !== '').join(' ');
  }
  const month = fields.month === '' ? undefined : monthNumber(fields.month);
  if (fields.month !== '' && month === undefined) {
    // An extension month code has no numeric form; keep the code visible.
    return [fields.day, fields.month, fields.year].filter((part) => part !== '').join(' ');
  }
  if (fields.year === '' && fields.day === '' && fields.month !== '') {
    // A lone numeric month would read back as a year; show the month code.
    return fields.month;
  }
  const dayText = fields.day === '' ? '' : pad2(Number(fields.day));
  const monthText = month === undefined ? '' : pad2(month);
  // A year-month without a day has only two numeric parts. Pad the year so a
  // short year such as 12 cannot be read back as the day of the month.
  const yearPart =
    fields.year !== '' && fields.month !== '' && fields.day === '' ? fields.year.padStart(4, '0') : yearText;
  const parts =
    style.order === 'ymd'
      ? [yearPart, monthText, dayText]
      : style.order === 'mdy'
        ? [monthText, dayText, yearPart]
        : [dayText, monthText, yearPart];
  return parts.filter((part) => part !== '').join(style.separator);
}

interface Parts {
  year?: number | undefined;
  month?: number | undefined;
  day?: number | undefined;
}

function buildParts(parts: Parts, calendar?: string): { year: string; month: string; day: string } | undefined {
  if (parts.month !== undefined && (parts.month < 1 || parts.month > 12)) {
    return undefined;
  }
  if (parts.day !== undefined) {
    if (parts.month === undefined) {
      return undefined;
    }
    if (parts.day < 1 || parts.day > daysInMonth(parts.month, parts.year, calendar)) {
      return undefined;
    }
  }
  if (parts.year !== undefined && parts.year < 1) {
    return undefined;
  }
  return {
    year: parts.year !== undefined ? String(parts.year) : '',
    month: parts.month !== undefined ? (MONTH_CODES[parts.month - 1] ?? '') : '',
    day: parts.day !== undefined ? String(parts.day) : '',
  };
}

/** Parses three numeric date parts in the locale's order. */
function parseThree(first: string, second: string, third: string, order: DateOrder): Parts | undefined {
  const values = [Number(first), Number(second), Number(third)];
  if (first.length >= 3) {
    return { year: values[0], month: values[1], day: values[2] };
  }
  if (order === 'mdy') {
    return { month: values[0], day: values[1], year: values[2] };
  }
  if (order === 'ymd') {
    return { year: values[0], month: values[1], day: values[2] };
  }
  return { day: values[0], month: values[1], year: values[2] };
}

function parseTwo(first: string, second: string, order: DateOrder): Parts | undefined {
  if (second.length >= 3) {
    return { month: Number(first), year: Number(second) };
  }
  if (first.length >= 3) {
    return { year: Number(first), month: Number(second) };
  }
  if (order === 'mdy') {
    return { month: Number(first), day: Number(second) };
  }
  if (order === 'ymd') {
    return { year: Number(first), month: Number(second) };
  }
  return { day: Number(first), month: Number(second) };
}

function parseNumericBody(text: string, order: DateOrder): Parts | undefined {
  // Reject a leading sign or stray characters before splitting; a split on
  // `-` would otherwise drop the sign and return a positive year.
  if (!/^\d+(?:[./\-\s]+\d+)*$/.test(text)) {
    return undefined;
  }
  if (/^\d{1,4}$/.test(text)) {
    return { year: Number(text) };
  }
  const parts = text.split(/[./\-\s]+/).filter((part) => part !== '');
  const [first, second, third] = parts;
  if (parts.length === 2 && first !== undefined && second !== undefined && numeric(first) && numeric(second)) {
    return parseTwo(first, second, order);
  }
  if (
    parts.length === 3 &&
    first !== undefined &&
    second !== undefined &&
    third !== undefined &&
    numeric(first) &&
    numeric(second) &&
    numeric(third)
  ) {
    return parseThree(first, second, third, order);
  }
  return undefined;
}

/** Parses `day MONTHCODE year` (and its short forms) for coded month tags. */
const KNOWN_MONTH_CODES = new Set<string>([
  ...MONTH_CODES,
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
]);

/** Canonical month tags and `_`-prefixed extension month tags. */
function isMonthCode(token: string): boolean {
  return KNOWN_MONTH_CODES.has(token) || /^_[A-Z0-9_]+$/.test(token);
}

function parseCodedBody(text: string): { year?: number; monthCode?: string; day?: number } | undefined {
  const tokens = text.split(/\s+/).filter((token) => token !== '');
  const [first, second, third] = tokens;
  if (tokens.length === 1) {
    if (first === undefined) {
      return undefined;
    }
    if (numeric(first)) {
      return { year: Number(first) };
    }
    return isMonthCode(first) ? { monthCode: first } : undefined;
  }
  if (tokens.length === 2) {
    if (first === undefined || second === undefined) {
      return undefined;
    }
    if (isMonthCode(first) && numeric(second)) {
      return { monthCode: first, year: Number(second) };
    }
    if (numeric(first) && isMonthCode(second)) {
      return { monthCode: second, day: Number(first) };
    }
    return undefined;
  }
  if (tokens.length === 3) {
    if (
      first !== undefined &&
      second !== undefined &&
      third !== undefined &&
      numeric(first) &&
      isMonthCode(second) &&
      numeric(third)
    ) {
      return { monthCode: second, day: Number(first), year: Number(third) };
    }
  }
  return undefined;
}

function buildCodedParts(
  coded: { year?: number; monthCode?: string; day?: number },
  calendar?: string,
): { year: string; month: string; day: string } | null {
  if (coded.year !== undefined && coded.year < 1) {
    return null;
  }
  if (coded.day !== undefined) {
    const month = coded.monthCode !== undefined ? monthNumber(coded.monthCode) : undefined;
    const maxDay = month === undefined ? 31 : daysInMonth(month, coded.year, calendar);
    if (coded.day < 1 || coded.day > maxDay) {
      return null;
    }
  }
  return {
    year: coded.year !== undefined ? String(coded.year) : '',
    month: coded.monthCode ?? '',
    day: coded.day !== undefined ? String(coded.day) : '',
  };
}

/** Parses one bound of the date text field; `null` means "keep as a phrase". */
export function parseDateText(
  text: string,
  options: { style: DateFormatStyle; calendar?: string | undefined },
): { year: string; month: string; day: string } | null {
  const body = text
    .trim()
    .replace(/[.,]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (body === '') {
    return { year: '', month: '', day: '' };
  }
  if (!isNumericCalendar(options.calendar)) {
    const coded = parseCodedBody(body);
    return coded === undefined ? null : buildCodedParts(coded, options.calendar);
  }
  const numericBody = parseNumericBody(body, options.style.order);
  if (numericBody !== undefined) {
    return buildParts(numericBody, options.calendar) ?? null;
  }
  // Numeric calendars can still carry an extension month tag; the formatter
  // emits it in the `day MONTHCODE year` form so it must round-trip.
  const coded = parseCodedBody(body);
  return coded === undefined ? null : buildCodedParts(coded, options.calendar);
}
