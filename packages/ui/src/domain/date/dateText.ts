/**
 * Text form of a date bound inside `DateEditor`.
 *
 * The editor keeps a plain text field as the primary input. Only structured
 * numeric dates are understood here — year, year-month, full dates and ISO
 * dates. The era, calendar and phrase are separate controls; free-form
 * phrases are kept verbatim by the editor instead of being interpreted.
 */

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

/** The fields of one date bound as the draft stores them. */
export interface DateTextFields {
  year: string;
  month: string;
  day: string;
  calendar: string;
}

/** The component order of numeric dates in the locale (ru: dmy, en: mdy, ja: ymd). */
export function dateOrder(locale: string): DateOrder {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(2000, 4, 12));
    const order = parts
      .filter((part) => part.type === 'year' || part.type === 'month' || part.type === 'day')
      .map((part) => part.type[0])
      .join('');
    if (order === 'dmy' || order === 'mdy' || order === 'ymd') {
      return order;
    }
  } catch {
    // A malformed locale falls back to the day-first order.
  }
  return 'dmy';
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
export function formatDateText(fields: DateTextFields, locale: string): string {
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
    return [fields.day, fields.month, yearText].filter((part) => part !== '').join(' ');
  }
  const dayText = fields.day === '' ? '' : pad2(Number(fields.day));
  const monthText = month === undefined ? '' : pad2(month);
  const order = dateOrder(locale);
  const parts =
    order === 'ymd'
      ? [yearText, monthText, dayText]
      : order === 'mdy'
        ? [monthText, dayText, yearText]
        : [dayText, monthText, yearText];
  const separator = order === 'ymd' ? '-' : order === 'mdy' ? '/' : '.';
  return parts.filter((part) => part !== '').join(separator);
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
const MONTH_CODE_PATTERN = /^_?[A-Z][A-Z0-9_]*$/;

function parseCodedBody(text: string): { year?: number; monthCode?: string; day?: number } | undefined {
  const tokens = text.split(/\s+/).filter((token) => token !== '');
  const [firstToken] = tokens;
  if (tokens.length === 1) {
    return firstToken !== undefined && numeric(firstToken) ? { year: Number(firstToken) } : undefined;
  }
  const codeIndex = tokens.findIndex((token) => !numeric(token) && MONTH_CODE_PATTERN.test(token));
  const monthToken = codeIndex === -1 ? undefined : tokens[codeIndex];
  if (monthToken === undefined) {
    return undefined;
  }
  const monthCode = monthToken.toUpperCase();
  const numbers = tokens.filter((token) => numeric(token)).map((token) => Number(token));
  const firstNumber = numbers[0];
  const secondNumber = numbers[1];
  if (numbers.length === 1 && firstNumber !== undefined) {
    return codeIndex === 0 ? { monthCode, year: firstNumber } : { monthCode, day: firstNumber };
  }
  if (
    numbers.length === 2 &&
    tokens.length === 3 &&
    codeIndex === 1 &&
    firstNumber !== undefined &&
    secondNumber !== undefined
  ) {
    return { monthCode, day: firstNumber, year: secondNumber };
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
  options: { locale: string; calendar?: string | undefined },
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
  const numericBody = parseNumericBody(body, dateOrder(options.locale));
  if (numericBody !== undefined) {
    return buildParts(numericBody, options.calendar) ?? null;
  }
  // Numeric calendars can still carry an extension month tag; the formatter
  // emits it in the `day MONTHCODE year` form so it must round-trip.
  const coded = parseCodedBody(body);
  return coded === undefined ? null : buildCodedParts(coded, options.calendar);
}
