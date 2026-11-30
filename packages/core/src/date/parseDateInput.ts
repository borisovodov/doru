import type { DateComponent, DateKind, DateValue } from '../model/types';

/**
 * One locale's natural date grammar. The parser is locale-agnostic: every
 * keyword and month spelling arrives through this interface, so the core
 * package stays free of `Intl` and DOM access.
 */
export interface DateInputGrammar {
  locale: string;
  /** The component order of a numeric date. */
  order: 'dmy' | 'mdy' | 'ymd';
  /** Canonical GEDCOM month codes and their localized spellings. */
  months: Array<{ code: string; names: string[] }>;
  /** Keywords; comparison ignores case, diacritics and a trailing dot. */
  about: string[];
  calculated: string[];
  estimated: string[];
  before: string[];
  after: string[];
  between: string[];
  and: string[];
  from: string[];
  to: string[];
  /** Localized era markers (BCE/CE); CE is the default era. */
  bce: string[];
  ce: string[];
  /** For ja/ko/zh — keyword and date parsing without word boundaries. */
  noWordBoundaries?: boolean;
}

export type DateInputResult =
  | { status: 'parsed'; value: DateValue }
  | { status: 'ambiguous'; value: DateValue; alternative: DateValue; prompt: 'range-or-period' }
  | { status: 'phrase'; phrase: string };

/** Gregorian/Julian month codes in calendar order. */
const GREGORIAN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

/** French Republican month codes in calendar order. */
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
] as const;

/** Hebrew month codes in calendar order. */
const HEBREW_MONTHS = [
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

const ENGLISH_MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const;

const FRENCH_MONTH_NAMES = [
  'vendemiaire',
  'brumaire',
  'frimaire',
  'nivose',
  'pluviose',
  'ventose',
  'germinal',
  'floreal',
  'prairial',
  'messidor',
  'thermidor',
  'fructidor',
  'complementaire',
] as const;

const HEBREW_MONTH_NAMES = [
  'tishrei',
  'cheshvan',
  'kislev',
  'tevet',
  'shevat',
  'adar',
  'adar ii',
  'nisan',
  'iyar',
  'sivan',
  'tammuz',
  'av',
  'elul',
] as const;

/** GEDCOM form keywords every locale accepts, for power users. */
const GEDCOM_PREFIXES: Record<string, DateKind> = {
  ABT: 'about',
  CAL: 'calculated',
  EST: 'estimated',
  BEF: 'before',
  AFT: 'after',
};

/**
 * Parses free natural-language date input into the domain date value.
 *
 * The caller supplies the grammar: all keywords and month spellings are
 * localized there. Parsed input is normalized before matching, so case,
 * diacritics and comma/parenthesis noise do not matter.
 */
export function parseDateInput(text: string, grammar: DateInputGrammar, calendar = ''): DateInputResult {
  const original = text.trim();
  if (original === '') {
    return { status: 'phrase', phrase: '' };
  }

  // A fully parenthesized value is a phrase by construction.
  if (original.startsWith('(') && original.endsWith(')') && !original.slice(1, -1).includes('(')) {
    return { status: 'phrase', phrase: original.slice(1, -1).trim() };
  }

  const normalized = normalize(original);
  if (normalized === '') {
    return { status: 'phrase', phrase: original };
  }

  // Era markers are stripped first: a BCE suffix can share words with the
  // "before" keyword (Russian "до" vs "до н. э.").
  const era = stripEra(normalized, grammar);
  const body = era.text;

  const gedcom = parseGedcom(body, grammar, calendar);
  if (gedcom !== undefined) {
    return { status: 'parsed', value: withEra(gedcom, era.epoch) };
  }

  const between = splitBetween(body, grammar);
  if (between !== undefined) {
    const [leftText, rightText] = between;
    const component = parseBound(leftText, grammar, calendar);
    const end = parseBound(rightText, grammar, calendar);
    if (component !== undefined && end !== undefined) {
      return { status: 'parsed', value: withEra({ kind: 'range', component, end }, era.epoch) };
    }
  }

  const period = splitPeriod(body, grammar);
  if (period !== undefined) {
    const [leftText, rightText] = period;
    const component = parseBound(leftText, grammar, calendar);
    const end = rightText === undefined ? undefined : parseBound(rightText, grammar, calendar);
    if (component !== undefined && (rightText === undefined || end !== undefined)) {
      return {
        status: 'parsed',
        value: withEra({ kind: 'period', component, ...(end !== undefined ? { end } : {}) }, era.epoch),
      };
    }
  }

  for (const [keywords, kind] of QUALIFIERS) {
    const rest = stripQualifier(body, grammar[keywords], grammar);
    if (rest !== undefined) {
      const component = parseBound(rest, grammar, calendar);
      if (component !== undefined) {
        return { status: 'parsed', value: withEra({ kind, component }, era.epoch) };
      }
    }
  }

  const single = parseBound(body, grammar, calendar);
  if (single !== undefined) {
    return { status: 'parsed', value: withEra({ kind: 'exact', component: single }, era.epoch) };
  }

  const range = splitRange(body, grammar, calendar);
  if (range !== undefined) {
    const [component, end] = range;
    return {
      status: 'ambiguous',
      value: withEra({ kind: 'range', component, end }, era.epoch),
      alternative: withEra({ kind: 'period', component, end }, era.epoch),
      prompt: 'range-or-period',
    };
  }

  return { status: 'phrase', phrase: original };
}

const QUALIFIERS: Array<[QualifierKey, DateKind]> = [
  ['calculated', 'calculated'],
  ['estimated', 'estimated'],
  ['about', 'about'],
  ['before', 'before'],
  ['after', 'after'],
];

type QualifierKey = 'about' | 'calculated' | 'estimated' | 'before' | 'after';

// ---------------------------------------------------------------------------
// Normalization and keyword matching
// ---------------------------------------------------------------------------

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[–—−]/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;]+$/u, '');
}

function normalize(text: string): string {
  return fold(text);
}

function foldKey(keyword: string): string {
  return fold(keyword);
}

function sortedKeywords(keywords: string[] | undefined): string[] {
  return [...new Set((keywords ?? []).map(foldKey).filter((keyword) => keyword !== ''))].sort(
    (left, right) => right.length - left.length,
  );
}

function hasBoundaryAfter(text: string, end: number): boolean {
  if (end >= text.length) {
    return true;
  }
  const next = text[end] ?? '';
  return /[\s\d<>~=.,;()-]/u.test(next);
}

function startsWithKeyword(text: string, keyword: string, noWordBoundaries: boolean): boolean {
  if (!text.startsWith(keyword)) {
    return false;
  }
  return noWordBoundaries || hasBoundaryAfter(text, keyword.length);
}

function endsWithKeyword(text: string, keyword: string, noWordBoundaries: boolean): boolean {
  if (!text.endsWith(keyword)) {
    return false;
  }
  if (noWordBoundaries) {
    return true;
  }
  const before = text[text.length - keyword.length - 1] ?? '';
  return /[\s\d<>~=.,;()-]/u.test(before);
}

/** The index of a standalone keyword, or -1. */
function findKeyword(text: string, keyword: string, noWordBoundaries: boolean): number {
  let from = 0;
  while (from <= text.length - keyword.length) {
    const index = text.indexOf(keyword, from);
    if (index === -1) {
      return -1;
    }
    const before = index === 0 ? '' : (text[index - 1] ?? '');
    const after = index + keyword.length >= text.length ? '' : (text[index + keyword.length] ?? '');
    const beforeOk = noWordBoundaries || index === 0 || /[\s\d<>~=.,;()-]/u.test(before);
    const afterOk = noWordBoundaries || index + keyword.length === text.length || /[\s\d<>~=.,;()-]/u.test(after);
    if (beforeOk && afterOk) {
      return index;
    }
    from = index + 1;
  }
  return -1;
}

function removeAt(text: string, index: number, length: number): string {
  return `${text.slice(0, index)} ${text.slice(index + length)}`.replace(/\s+/g, ' ').trim();
}

function splitAtKeyword(text: string, keyword: string, noWordBoundaries: boolean): [string, string] | undefined {
  const index = findKeyword(text, keyword, noWordBoundaries);
  if (index === -1) {
    return undefined;
  }
  const left = text.slice(0, index).trim();
  const right = text.slice(index + keyword.length).trim();
  if (left === '' || right === '') {
    return undefined;
  }
  return [left, right];
}

function tidyRest(text: string): string {
  return text.replace(/^[.,;:\s]+/u, '').trim();
}

function stripEra(
  text: string,
  grammar: DateInputGrammar,
): { text: string; epoch: 'BCE' | ''; era: 'BCE' | 'CE' | undefined } {
  const noWordBoundaries = grammar.noWordBoundaries === true;
  const bce = sortedKeywords(grammar.bce);
  const ce = sortedKeywords(grammar.ce);
  for (const keyword of bce) {
    if (startsWithKeyword(text, keyword, noWordBoundaries)) {
      return { text: tidyRest(text.slice(keyword.length)), epoch: 'BCE', era: 'BCE' };
    }
    if (endsWithKeyword(text, keyword, noWordBoundaries)) {
      return { text: text.slice(0, text.length - keyword.length).trim(), epoch: 'BCE', era: 'BCE' };
    }
  }
  for (const keyword of ce) {
    if (startsWithKeyword(text, keyword, noWordBoundaries)) {
      return { text: tidyRest(text.slice(keyword.length)), epoch: '', era: 'CE' };
    }
    if (endsWithKeyword(text, keyword, noWordBoundaries)) {
      return { text: text.slice(0, text.length - keyword.length).trim(), epoch: '', era: 'CE' };
    }
  }
  return { text, epoch: '', era: undefined };
}

/** The era marker the user typed explicitly, if any. */
export function dateInputEra(text: string, grammar: DateInputGrammar): 'BCE' | 'CE' | undefined {
  return stripEra(normalize(text), grammar).era;
}

function stripQualifier(text: string, keywords: string[], grammar: DateInputGrammar): string | undefined {
  for (const keyword of sortedKeywords(keywords)) {
    if (startsWithKeyword(text, keyword, grammar.noWordBoundaries === true)) {
      return tidyRest(text.slice(keyword.length));
    }
    // CJK writes the qualifier after the date: 1900年以前.
    if (grammar.noWordBoundaries === true && endsWithKeyword(text, keyword, true)) {
      return text.slice(0, text.length - keyword.length).trim();
    }
  }
  return undefined;
}

function splitBetween(text: string, grammar: DateInputGrammar): [string, string] | undefined {
  const noWordBoundaries = grammar.noWordBoundaries === true;
  for (const keyword of sortedKeywords(grammar.between)) {
    const index = findKeyword(text, keyword, noWordBoundaries);
    if (index === -1) {
      continue;
    }
    const body = removeAt(text, index, keyword.length);
    for (const and of sortedKeywords(grammar.and)) {
      const split = splitAtKeyword(body, and, noWordBoundaries);
      if (split !== undefined) {
        return split;
      }
    }
  }
  return undefined;
}

function splitPeriod(text: string, grammar: DateInputGrammar): [string, string | undefined] | undefined {
  const noWordBoundaries = grammar.noWordBoundaries === true;
  const fromKeywords = sortedKeywords(grammar.from);
  const toKeywords = sortedKeywords(grammar.to);

  // Prefix form: from 1900 to 1910.
  for (const keyword of fromKeywords) {
    if (!startsWithKeyword(text, keyword, noWordBoundaries)) {
      continue;
    }
    const rest = text.slice(keyword.length).trim();
    for (const to of toKeywords) {
      const split = splitAtKeyword(rest, to, noWordBoundaries);
      if (split !== undefined) {
        return split;
      }
    }
    if (rest !== '') {
      return [rest, undefined];
    }
  }

  // Infix/suffix form: 1900-tól 1910-ig, 1900年から1910年まで.
  for (const keyword of fromKeywords) {
    const index = lastKeywordIndex(text, keyword, noWordBoundaries);
    if (index <= 0) {
      continue;
    }
    const left = text.slice(0, index).trim();
    const right = text.slice(index + keyword.length).trim();
    if (left === '' || right === '') {
      continue;
    }
    for (const to of toKeywords) {
      const toIndex = findKeyword(right, to, noWordBoundaries);
      if (toIndex === -1) {
        continue;
      }
      const end = right.slice(0, toIndex).trim();
      const tail = right.slice(toIndex + to.length).trim();
      if (end !== '' && tail === '') {
        return [left, end];
      }
    }
  }
  return undefined;
}

function lastKeywordIndex(text: string, keyword: string, noWordBoundaries: boolean): number {
  let found = -1;
  let from = 0;
  for (;;) {
    const index = findKeyword(text.slice(from), keyword, noWordBoundaries);
    if (index === -1) {
      return found;
    }
    found = from + index;
    from = found + 1;
  }
}

// ---------------------------------------------------------------------------
// GEDCOM tokens
// ---------------------------------------------------------------------------

function parseGedcom(text: string, grammar: DateInputGrammar, calendar: string): DateValue | undefined {
  const upper = text.toUpperCase();
  const bet = /^BET\s+(.+?)\s+AND\s+(.+)$/.exec(upper);
  if (bet !== null) {
    const component = parseBound(bet[1] ?? '', grammar, calendar);
    const end = parseBound(bet[2] ?? '', grammar, calendar);
    if (component !== undefined && end !== undefined) {
      return { kind: 'range', component, end };
    }
  }
  const fromTo = /^FROM\s+(.+?)\s+TO\s+(.+)$/.exec(upper);
  if (fromTo !== null) {
    const component = parseBound(fromTo[1] ?? '', grammar, calendar);
    const end = parseBound(fromTo[2] ?? '', grammar, calendar);
    if (component !== undefined && end !== undefined) {
      return { kind: 'period', component, end };
    }
  }
  const modifier = /^(ABT|CAL|EST|BEF|AFT)\s+(.+)$/.exec(upper);
  if (modifier !== null) {
    const kind = GEDCOM_PREFIXES[modifier[1] ?? ''];
    const component = parseBound(modifier[2] ?? '', grammar, calendar);
    if (kind !== undefined && component !== undefined) {
      return { kind, component };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Bounds
// ---------------------------------------------------------------------------

function parseBound(text: string, grammar: DateInputGrammar, calendar: string): DateComponent | undefined {
  const normalized = normalize(text);
  if (normalized === '') {
    return undefined;
  }

  const cjk = parseCjk(normalized, calendar);
  if (cjk !== undefined) {
    return cjk;
  }

  const iso = parseIso(normalized, calendar);
  if (iso !== undefined) {
    return iso;
  }

  const numeric = parseNumeric(normalized, grammar.order, calendar);
  if (numeric !== undefined) {
    return numeric;
  }

  return parseMonthName(normalized, grammar, calendar);
}

function componentOf(
  year: number | undefined,
  month: string | undefined,
  day: number | undefined,
  calendar: string,
): DateComponent | undefined {
  if (year === undefined && month === undefined && day === undefined) {
    return undefined;
  }
  return {
    ...(year !== undefined ? { year } : {}),
    ...(month !== undefined ? { month } : {}),
    ...(day !== undefined ? { day } : {}),
    ...(calendar !== '' ? { calendar } : {}),
  };
}

function monthCode(month: number, calendar: string): string | undefined {
  const max = calendar === 'french_republican' ? 13 : 12;
  if (month < 1 || month > max) {
    return undefined;
  }
  if (calendar === 'french_republican') {
    return FRENCH_MONTHS[month - 1];
  }
  if (calendar === 'hebrew') {
    return HEBREW_MONTHS[month - 1];
  }
  return GREGORIAN_MONTHS[month - 1];
}

function validDay(
  year: number | undefined,
  month: number | undefined,
  day: number | undefined,
  calendar: string,
): boolean {
  if (day === undefined) {
    return true;
  }
  if (day < 1) {
    return false;
  }
  if (calendar !== '' && calendar !== 'julian') {
    return day <= 31;
  }
  if (month === undefined) {
    return day <= 31;
  }
  if (year === undefined) {
    return day <= ([31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31);
  }
  const leap = calendar === 'julian' ? year % 4 === 0 : year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
  return day <= days;
}

function validYear(year: number | undefined): boolean {
  return year === undefined || (Number.isInteger(year) && year >= 1 && year <= 9999);
}

/** The parsed year/month/day as a component, or undefined when invalid. */
function makeBound(
  year: number | undefined,
  month: number | undefined,
  day: number | undefined,
  calendar: string,
): DateComponent | undefined {
  if (!validYear(year)) {
    return undefined;
  }
  if (month !== undefined) {
    const maxMonth = calendar === 'french_republican' ? 13 : 12;
    if (month < 1 || month > maxMonth || !Number.isInteger(month)) {
      return undefined;
    }
  }
  if (day !== undefined && (!Number.isInteger(day) || !validDay(year, month, day, calendar))) {
    return undefined;
  }
  const code = month === undefined ? undefined : monthCode(month, calendar);
  if (month !== undefined && code === undefined) {
    return undefined;
  }
  return componentOf(year, code, day, calendar);
}

function parseCjk(text: string, calendar: string): DateComponent | undefined {
  const compact = text.replace(/\s+/g, '');
  const match = /^(\d{1,4})[年년](?:(\d{1,2})[月월](?:(\d{1,2})[日일]?)?)?$/.exec(compact);
  if (match === null) {
    return undefined;
  }
  return makeBound(
    Number(match[1]),
    match[2] === undefined ? undefined : Number(match[2]),
    match[3] === undefined ? undefined : Number(match[3]),
    calendar,
  );
}

function parseIso(text: string, calendar: string): DateComponent | undefined {
  const full = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (full !== null) {
    return makeBound(Number(full[1]), Number(full[2]), Number(full[3]), calendar);
  }
  const yearMonth = /^(\d{4})-(\d{1,2})$/.exec(text);
  if (yearMonth !== null) {
    return makeBound(Number(yearMonth[1]), Number(yearMonth[2]), undefined, calendar);
  }
  return undefined;
}

function parseNumeric(text: string, order: DateInputGrammar['order'], calendar: string): DateComponent | undefined {
  if (!/^\d{1,4}(?:[./-]\d{1,4}){0,2}$/.test(text)) {
    return undefined;
  }
  const parts = text.split(/[./-]/).filter((part) => part !== '');
  if (parts.length === 1) {
    return makeBound(Number(parts[0]), undefined, undefined, calendar);
  }
  const numbers = parts.map(Number);
  if (numbers.some((number) => !Number.isFinite(number))) {
    return undefined;
  }
  if (numbers.length === 2) {
    const [first, second] = numbers as [number, number];
    if (first >= 100 || (parts[0]?.length ?? 0) >= 4) {
      return makeBound(first, second, undefined, calendar);
    }
    if (second >= 100 || (parts[1]?.length ?? 0) >= 4) {
      return makeBound(second, first, undefined, calendar);
    }
    // A year-less day and month follows the locale's order; year-month-day
    // also reads month before day when the year is omitted.
    if (order === 'mdy' || order === 'ymd') {
      return makeBound(undefined, first, second, calendar);
    }
    return makeBound(undefined, second, first, calendar);
  }
  const [first, second, third] = numbers as [number, number, number];
  if (order === 'mdy') {
    return makeBound(third, first, second, calendar);
  }
  if (order === 'ymd') {
    return makeBound(first, second, third, calendar);
  }
  return makeBound(third, second, first, calendar);
}

interface MonthLookup {
  names: Map<string, string>;
}

function monthLookup(grammar: DateInputGrammar): MonthLookup {
  const names = new Map<string, string>();
  const add = (name: string, code: string) => {
    const key = foldKey(name);
    if (key !== '' && !names.has(key)) {
      names.set(key, code);
    }
  };
  for (const month of grammar.months) {
    for (const name of month.names) {
      // Numeric short month names (Bulgarian "05.", Japanese "5") would
      // otherwise steal the day/year token of a plain numeric date.
      if (/^\d+\.?$/u.test(name.trim())) {
        continue;
      }
      add(name, month.code);
    }
  }
  // English month names are the GEDCOM wire spelling; accept them in every
  // locale so imported GEDCOM-style input still works.
  ENGLISH_MONTHS.forEach((name, index) => {
    const code = GREGORIAN_MONTHS[index];
    if (code !== undefined) {
      add(name, code);
      add(name.slice(0, 3), code);
    }
  });
  // Canonical GEDCOM month codes work in any locale.
  [...GREGORIAN_MONTHS, ...FRENCH_MONTHS, ...HEBREW_MONTHS].forEach((code) => {
    add(code, code);
  });
  // Canonical non-Gregorian month names work without a pre-selected
  // calendar; the parsed month code tells the caller which calendar it was.
  FRENCH_MONTH_NAMES.forEach((name, index) => {
    const code = FRENCH_MONTHS[index];
    if (code !== undefined) {
      add(name, code);
    }
  });
  HEBREW_MONTH_NAMES.forEach((name, index) => {
    const code = HEBREW_MONTHS[index];
    if (code !== undefined) {
      add(name, code);
    }
  });
  return { names };
}

function parseMonthName(text: string, grammar: DateInputGrammar, calendar: string): DateComponent | undefined {
  const lookup = monthLookup(grammar);
  const tokens = text
    .replace(/[.,]/g, ' ')
    .split(/\s+/)
    .filter((token) => token !== '');
  let month: string | undefined;
  const numbers: Array<{ value: number; digits: number }> = [];
  for (const token of tokens) {
    if (month === undefined) {
      const code = lookup.names.get(foldKey(token));
      if (code !== undefined) {
        month = code;
        continue;
      }
      // GEDCOM extension month tags (e.g. _SPR) are opaque but still make a
      // valid Gregorian-calendar date; keep them rather than turning the
      // imported date into a phrase.
      if (/^_[a-z0-9_]+$/u.test(foldKey(token))) {
        month = token.toUpperCase();
        continue;
      }
    }
    if (/^\d{1,4}$/.test(token)) {
      numbers.push({ value: Number(token), digits: token.length });
    } else {
      // Unknown words make the whole input a phrase.
      return undefined;
    }
  }
  if (month === undefined) {
    return undefined;
  }
  if (numbers.length > 2) {
    return undefined;
  }
  const codeCalendar =
    month === 'VEND' || FRENCH_MONTHS.includes(month as (typeof FRENCH_MONTHS)[number])
      ? 'french_republican'
      : HEBREW_MONTHS.includes(month as (typeof HEBREW_MONTHS)[number])
        ? 'hebrew'
        : calendar;
  const yearTokens = numbers.filter((entry) => entry.digits >= 4 || entry.value >= 100);
  if (yearTokens.length > 1) {
    return undefined;
  }
  const yearToken = yearTokens[0];
  if (yearToken !== undefined && !validYear(yearToken.value)) {
    return undefined;
  }
  const dayTokens = numbers.filter((entry) => entry !== yearToken);
  if (dayTokens.length > 1) {
    return undefined;
  }
  const dayToken = dayTokens[0];
  if (dayToken !== undefined) {
    const gregorianIndex = GREGORIAN_MONTHS.indexOf(month as (typeof GREGORIAN_MONTHS)[number]);
    if (!validDay(yearToken?.value, gregorianIndex === -1 ? undefined : gregorianIndex + 1, dayToken.value, calendar)) {
      return undefined;
    }
  }
  return componentOf(yearToken?.value, month, dayToken?.value, calendar === '' ? codeCalendar : calendar);
}

// ---------------------------------------------------------------------------
// Range and era helpers
// ---------------------------------------------------------------------------

function splitRange(
  text: string,
  grammar: DateInputGrammar,
  calendar: string,
): [DateComponent, DateComponent] | undefined {
  // A single numeric date that failed validation must stay a phrase; do not
  // reinterpret an invalid day (1900-02-29) as a range around its dashes.
  if (/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(text)) {
    return undefined;
  }
  const separators = ['~', '〜', '～', '-'];
  for (const separator of separators) {
    let from = 0;
    while (from < text.length) {
      const index = text.indexOf(separator, from);
      if (index === -1) {
        break;
      }
      from = index + separator.length;
      if (index <= 0 || index >= text.length - separator.length) {
        continue;
      }
      const left = text.slice(0, index).trim();
      const right = text.slice(index + separator.length).trim();
      const component = parseBound(left, grammar, calendar);
      const end = parseBound(right, grammar, calendar);
      if (component !== undefined && end !== undefined) {
        return [component, end];
      }
    }
  }
  return undefined;
}

function withEra(value: DateValue, epoch: 'BCE' | ''): DateValue {
  if (epoch !== 'BCE') {
    return value;
  }
  return {
    ...value,
    ...(value.component !== undefined ? { component: { ...value.component, epoch: 'BCE' as const } } : {}),
    ...(value.end !== undefined ? { end: { ...value.end, epoch: 'BCE' as const } } : {}),
  };
}
