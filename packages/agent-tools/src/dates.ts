import type { DateComponent, DateKind, DateValue } from '@doru/domain';

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;
const FRENCH_MONTH_CODES = [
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
const HEBREW_COMMON_MONTH_CODES = [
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
const HEBREW_LEAP_MONTH_CODES = [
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
const HEBREW_MONTH_CODES = HEBREW_LEAP_MONTH_CODES;

/** Month tokens accepted in agent-supplied date text, mapped to GEDCOM codes. */
const MONTH_ALIASES: Readonly<Record<string, string>> = {
  jan: 'JAN',
  january: 'JAN',
  янв: 'JAN',
  январь: 'JAN',
  января: 'JAN',
  feb: 'FEB',
  february: 'FEB',
  фев: 'FEB',
  февраль: 'FEB',
  февраля: 'FEB',
  mar: 'MAR',
  march: 'MAR',
  мар: 'MAR',
  март: 'MAR',
  марта: 'MAR',
  apr: 'APR',
  april: 'APR',
  апр: 'APR',
  апрель: 'APR',
  апреля: 'APR',
  may: 'MAY',
  май: 'MAY',
  мая: 'MAY',
  jun: 'JUN',
  june: 'JUN',
  июн: 'JUN',
  июнь: 'JUN',
  июня: 'JUN',
  jul: 'JUL',
  july: 'JUL',
  июл: 'JUL',
  июль: 'JUL',
  июля: 'JUL',
  aug: 'AUG',
  august: 'AUG',
  авг: 'AUG',
  август: 'AUG',
  августа: 'AUG',
  sep: 'SEP',
  sept: 'SEP',
  september: 'SEP',
  сен: 'SEP',
  сент: 'SEP',
  сентябрь: 'SEP',
  сентября: 'SEP',
  oct: 'OCT',
  october: 'OCT',
  окт: 'OCT',
  октябрь: 'OCT',
  октября: 'OCT',
  nov: 'NOV',
  november: 'NOV',
  ноя: 'NOV',
  ноябрь: 'NOV',
  ноября: 'NOV',
  dec: 'DEC',
  december: 'DEC',
  дек: 'DEC',
  декабрь: 'DEC',
  декабря: 'DEC',
};

function hebrewIsLeapYear(year: number): boolean {
  return (7 * year + 1) % 19 < 7;
}

function monthList(calendar: string | undefined, year: number): readonly string[] | undefined {
  if (calendar === 'french_republican') {
    return FRENCH_MONTH_CODES;
  }
  if (calendar === 'hebrew') {
    return hebrewIsLeapYear(year) ? HEBREW_LEAP_MONTH_CODES : HEBREW_COMMON_MONTH_CODES;
  }
  if (calendar === undefined || calendar === '' || calendar === 'julian') {
    return MONTH_CODES;
  }
  return undefined;
}

function isExtensionMonthTag(token: string): boolean {
  return /^_[A-Za-z0-9_]+$/.test(token);
}

function monthCode(token: string, calendar: string | undefined): string | undefined {
  const upper = token.toUpperCase();
  const key = token.toLowerCase().replace(/\.$/, '').replaceAll('ё', 'е');
  // GEDCOM extension month tags are opaque and must survive a read/edit round trip.
  if (isExtensionMonthTag(token)) {
    return token;
  }
  if (calendar === 'french_republican') {
    return (FRENCH_MONTH_CODES as readonly string[]).includes(upper) ? upper : undefined;
  }
  if (calendar === 'hebrew') {
    return (HEBREW_MONTH_CODES as readonly string[]).includes(upper) ? upper : undefined;
  }
  if (calendar === undefined || calendar === '' || calendar === 'julian') {
    if ((MONTH_CODES as readonly string[]).includes(upper)) {
      return upper;
    }
    return MONTH_ALIASES[key];
  }
  // Extension calendars use opaque month tags; accept a tagged token verbatim.
  return MONTH_ALIASES[key] ?? (/^[A-Za-z]{2,}$/.test(token) ? upper : undefined);
}

function daysInMonth(year: number, month: string, calendar: string | undefined): number {
  if (calendar === 'french_republican') {
    return month === 'COMP' ? 6 : 30;
  }
  if (calendar === 'hebrew') {
    return 30;
  }
  if (calendar !== undefined && calendar !== '' && calendar !== 'gregorian' && calendar !== 'julian') {
    // Extension calendars define their own month lengths; GEDCOM's largest
    // known maximum is 36 (the same limit the importer accepts).
    return 36;
  }
  const index = (MONTH_CODES as readonly string[]).indexOf(month);
  if (index === -1) {
    return 31;
  }
  if (index === 1) {
    const leap = calendar === 'julian' ? year % 4 === 0 : year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][index] ?? 31;
}

function makeComponent(
  yearText: string,
  monthText?: string,
  dayText?: string,
  original = '',
  calendar?: string,
): DateComponent {
  const year = Number(yearText);
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error(`Invalid date "${original}": year must be 1–9999`);
  }
  let month: string | undefined;
  if (monthText !== undefined) {
    month = monthCode(monthText, calendar);
    if (month === undefined) {
      throw new Error(`Invalid date "${original}": unknown month "${monthText}"`);
    }
  }
  let day: number | undefined;
  if (dayText !== undefined) {
    day = Number(dayText);
    if (!Number.isInteger(day) || day < 1) {
      throw new Error(`Invalid date "${original}": invalid day "${dayText}"`);
    }
  }
  if (day !== undefined) {
    if (month === undefined) {
      throw new Error(`Invalid date "${original}": a day needs a month`);
    }
    if (day > daysInMonth(year, month, calendar)) {
      throw new Error(`Invalid date "${original}": day ${day} does not exist in ${month} ${year}`);
    }
  }
  return {
    year,
    ...(month !== undefined ? { month } : {}),
    ...(day !== undefined ? { day } : {}),
  };
}

/** Parses one date bound: ISO, day.month.year, or `12 MAR 1890` / `MAR 1890` / `1890`. */
function parseDateBound(input: string, calendar?: string): DateComponent {
  const original = input.trim();
  const text = original
    .replace(/\s+/g, ' ')
    .replace(/[.,;]+$/, '')
    .trim();
  if (text === '') {
    throw new Error('Invalid date: empty date text');
  }

  const numericMonth = (inputMonth: string, yearText: string): string => {
    const index = Number(inputMonth);
    const list = monthList(calendar, Number(yearText)) ?? MONTH_CODES;
    const code = Number.isInteger(index) && index >= 1 && index <= list.length ? list[index - 1] : undefined;
    if (code === undefined) {
      throw new Error(`Invalid date "${original}": invalid month ${inputMonth}`);
    }
    return code;
  };
  const iso = text.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
  if (iso !== null) {
    return makeComponent(
      iso[1] as string,
      numericMonth(iso[2] as string, iso[1] as string),
      iso[3],
      original,
      calendar,
    );
  }
  const isoMonth = text.match(/^(\d{3,4})-(\d{1,2})$/);
  if (isoMonth !== null) {
    return makeComponent(
      isoMonth[1] as string,
      numericMonth(isoMonth[2] as string, isoMonth[1] as string),
      undefined,
      original,
      calendar,
    );
  }
  const numeric = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{3,4})$/);
  if (numeric !== null) {
    return makeComponent(
      numeric[3] as string,
      numericMonth(numeric[2] as string, numeric[3] as string),
      numeric[1],
      original,
      calendar,
    );
  }
  const tokens = text.split(' ');
  if (tokens.length === 1) {
    const year = tokens[0] as string;
    if (/^\d{1,4}$/.test(year)) {
      return makeComponent(year, undefined, undefined, original, calendar);
    }
    throw new Error(`Invalid date "${original}": expected a year, "MAR 1890" or "12 MAR 1890"`);
  }
  if (tokens.length === 2) {
    const [first, second] = tokens as [string, string];
    if (monthCode(first, calendar) !== undefined && /^\d{1,4}$/.test(second)) {
      return makeComponent(second, first, undefined, original, calendar);
    }
    if (monthCode(second, calendar) !== undefined && /^\d{1,4}$/.test(first)) {
      return makeComponent(first, second, undefined, original, calendar);
    }
    throw new Error(`Invalid date "${original}": expected "MAR 1890"`);
  }
  if (tokens.length === 3) {
    const [first, second, third] = tokens as [string, string, string];
    if (/^\d{1,2}$/.test(first) && monthCode(second, calendar) !== undefined && /^\d{1,4}$/.test(third)) {
      return makeComponent(third, second, first, original, calendar);
    }
    if (monthCode(first, calendar) !== undefined && /^\d{1,2}$/.test(second) && /^\d{1,4}$/.test(third)) {
      return makeComponent(third, first, second, original, calendar);
    }
    throw new Error(`Invalid date "${original}": expected "12 MAR 1890"`);
  }
  throw new Error(`Invalid date "${original}": use e.g. "1890", "MAR 1890", "12 MAR 1890"`);
}

const QUALIFIERS: ReadonlyArray<[string[], DateKind]> = [
  [['abt', 'about', 'circa', 'ca', 'около', 'примерно'], 'about'],
  [['cal', 'calc', 'calculated'], 'calculated'],
  [['est', 'estimated'], 'estimated'],
  [['bef', 'before', 'до'], 'before'],
  [['aft', 'after', 'после'], 'after'],
];

function parseAgentDateBody(body: string, original: string, calendar: string | undefined): DateValue {
  if (body.startsWith('~')) {
    const rest = body.slice(1).trim();
    if (rest === '') {
      throw new Error(`Invalid date "${original}": missing date after "~"`);
    }
    return { kind: 'about', component: parseDateBound(rest, calendar) };
  }

  const range = body.match(/^(?:BET|BETWEEN|МЕЖДУ)\s+(.+?)\s+(?:AND|И)\s+(.+)$/iu);
  if (range !== null) {
    return {
      kind: 'range',
      component: parseDateBound(range[1] as string, calendar),
      end: parseDateBound(range[2] as string, calendar),
    };
  }
  const period = body.match(/^(?:FROM|С)\s+(.+?)\s+(?:TO|ПО)\s+(.+)$/iu);
  if (period !== null) {
    return {
      kind: 'period',
      component: parseDateBound(period[1] as string, calendar),
      end: parseDateBound(period[2] as string, calendar),
    };
  }
  const periodStart = body.match(/^FROM\s+(.+)$/iu);
  if (periodStart !== null) {
    return { kind: 'period', component: parseDateBound(periodStart[1] as string, calendar) };
  }
  const periodEnd = body.match(/^TO\s+(.+)$/iu);
  if (periodEnd !== null) {
    return { kind: 'period', end: parseDateBound(periodEnd[1] as string, calendar) };
  }

  const firstSpace = body.search(/\s/);
  const firstWord = (firstSpace === -1 ? body : body.slice(0, firstSpace)).toLowerCase().replace(/\.$/, '');
  const qualifier = QUALIFIERS.find(([words]) => words.includes(firstWord));
  if (qualifier !== undefined) {
    const rest = firstSpace === -1 ? '' : body.slice(firstSpace).trim();
    if (rest === '') {
      throw new Error(`Invalid date "${original}": missing date after "${firstWord}"`);
    }
    return { kind: qualifier[1], component: parseDateBound(rest, calendar) };
  }

  return { kind: 'exact', component: parseDateBound(body, calendar) };
}

/**
 * Parses friendly model-supplied date text into the stored DateValue shape.
 * Supports ISO/`DD.MM.YYYY` dates, GEDCOM-style `12 MAR 1890` dates, the
 * qualifiers ABT/CAL/EST/BEF/AFT (and their Russian equivalents), BET … AND
 * …, FROM … TO …, FROM … and TO …, plus an optional leading `[calendar]`
 * marker (for example `[julian] 12 MAR 1890` or `[hebrew] 12 TSH 5780`) that
 * preserves non-Gregorian calendars across read/edit round trips.
 */
export function parseAgentDate(input: string): DateValue {
  const original = input.trim();
  let body = original.replace(/\s+/g, ' ').trim();
  if (body === '') {
    throw new Error('Invalid date: empty date text');
  }
  let calendar: string | undefined;
  const calendarPrefix = body.match(/^\[([^\]]*)\]\s*(.*)$/s);
  if (calendarPrefix !== null) {
    const rawCalendar = (calendarPrefix[1] as string).trim();
    const rest = (calendarPrefix[2] as string).trim();
    if (rawCalendar === '' || rest === '') {
      throw new Error(`Invalid date "${original}": use "[calendar] date text"`);
    }
    calendar = rawCalendar.toLowerCase() === 'gregorian' ? undefined : rawCalendar;
    body = rest;
  }
  const parsed = parseAgentDateBody(body, original, calendar);
  return calendar !== undefined ? { ...parsed, calendar } : parsed;
}

function formatComponent(component: DateComponent): string {
  return [component.day, component.month, component.year]
    .filter((part): part is number | string => part !== undefined)
    .join(' ');
}

function formatAgentDateBody(date: DateValue): string | undefined {
  const component = date.component;
  const end = date.end;
  switch (date.kind) {
    case 'range':
      return `BET ${component !== undefined ? formatComponent(component) : '?'} AND ${end !== undefined ? formatComponent(end) : '?'}`;
    case 'period': {
      const parts: string[] = [];
      if (component !== undefined) {
        parts.push(`FROM ${formatComponent(component)}`);
      }
      if (end !== undefined) {
        parts.push(`TO ${formatComponent(end)}`);
      }
      return parts.join(' ') || undefined;
    }
    case 'about':
      return component !== undefined ? `ABT ${formatComponent(component)}` : undefined;
    case 'calculated':
      return component !== undefined ? `CAL ${formatComponent(component)}` : undefined;
    case 'estimated':
      return component !== undefined ? `EST ${formatComponent(component)}` : undefined;
    case 'before':
      return component !== undefined ? `BEF ${formatComponent(component)}` : undefined;
    case 'after':
      return component !== undefined ? `AFT ${formatComponent(component)}` : undefined;
    case 'exact':
      return component !== undefined ? formatComponent(component) : undefined;
    default:
      return undefined;
  }
}

/** Formats a stored DateValue as compact GEDCOM-style text for tool replies. */
export function formatAgentDate(date: DateValue | undefined): string | undefined {
  if (date === undefined) {
    return undefined;
  }
  const body = formatAgentDateBody(date);
  if (body === undefined) {
    return undefined;
  }
  const calendar = date.calendar?.trim();
  return calendar !== undefined && calendar !== '' ? `[${calendar}] ${body}` : body;
}
