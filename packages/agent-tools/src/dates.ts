import type { DateComponent, DateKind, DateValue } from '@doru/domain';

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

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

function monthCode(token: string): string | undefined {
  const key = token.toLowerCase().replace(/\.$/, '').replaceAll('ё', 'е');
  if ((MONTH_CODES as readonly string[]).includes(token.toUpperCase())) {
    return token.toUpperCase();
  }
  return MONTH_ALIASES[key];
}

function daysInMonth(year: number, monthIndex: number): number {
  if (monthIndex === 2) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][monthIndex - 1] ?? 31;
}

function makeComponent(yearText: string, monthText?: string, dayText?: string, original = ''): DateComponent {
  const year = Number(yearText);
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error(`Invalid date "${original}": year must be 1–9999`);
  }
  let month: string | undefined;
  if (monthText !== undefined) {
    month = monthCode(monthText);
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
  const monthIndex = month === undefined ? undefined : MONTH_CODES.indexOf(month as (typeof MONTH_CODES)[number]) + 1;
  if (day !== undefined) {
    if (monthIndex === undefined) {
      throw new Error(`Invalid date "${original}": a day needs a month`);
    }
    if (day > daysInMonth(year, monthIndex)) {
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
function parseDateBound(input: string): DateComponent {
  const original = input.trim();
  const text = original
    .replace(/\s+/g, ' ')
    .replace(/[.,;]+$/, '')
    .trim();
  if (text === '') {
    throw new Error('Invalid date: empty date text');
  }

  const numericMonth = (inputMonth: string): string => {
    const index = Number(inputMonth);
    const code = Number.isInteger(index) && index >= 1 && index <= 12 ? MONTH_CODES[index - 1] : undefined;
    if (code === undefined) {
      throw new Error(`Invalid date "${original}": invalid month ${inputMonth}`);
    }
    return code;
  };
  const iso = text.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
  if (iso !== null) {
    return makeComponent(iso[1] as string, numericMonth(iso[2] as string), iso[3], original);
  }
  const isoMonth = text.match(/^(\d{3,4})-(\d{1,2})$/);
  if (isoMonth !== null) {
    return makeComponent(isoMonth[1] as string, numericMonth(isoMonth[2] as string), undefined, original);
  }
  const numeric = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{3,4})$/);
  if (numeric !== null) {
    return makeComponent(numeric[3] as string, numericMonth(numeric[2] as string), numeric[1], original);
  }
  const tokens = text.split(' ');
  if (tokens.length === 1) {
    const year = tokens[0] as string;
    if (/^\d{1,4}$/.test(year)) {
      return makeComponent(year, undefined, undefined, original);
    }
    throw new Error(`Invalid date "${original}": expected a year, "MAR 1890" or "12 MAR 1890"`);
  }
  if (tokens.length === 2) {
    const [first, second] = tokens as [string, string];
    if (monthCode(first) !== undefined && /^\d{1,4}$/.test(second)) {
      return makeComponent(second, first, undefined, original);
    }
    if (monthCode(second) !== undefined && /^\d{1,4}$/.test(first)) {
      return makeComponent(first, second, undefined, original);
    }
    throw new Error(`Invalid date "${original}": expected "MAR 1890"`);
  }
  if (tokens.length === 3) {
    const [first, second, third] = tokens as [string, string, string];
    if (/^\d{1,2}$/.test(first) && monthCode(second) !== undefined && /^\d{1,4}$/.test(third)) {
      return makeComponent(third, second, first, original);
    }
    if (monthCode(first) !== undefined && /^\d{1,2}$/.test(second) && /^\d{1,4}$/.test(third)) {
      return makeComponent(third, first, second, original);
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

/**
 * Parses friendly model-supplied date text into the stored DateValue shape.
 * Supports ISO/`DD.MM.YYYY` dates, GEDCOM-style `12 MAR 1890` dates, the
 * qualifiers ABT/CAL/EST/BEF/AFT (and their Russian equivalents), BET … AND
 * …, FROM … TO …, FROM … and TO ….
 */
export function parseAgentDate(input: string): DateValue {
  const original = input.trim();
  const body = original.replace(/\s+/g, ' ').trim();
  if (body === '') {
    throw new Error('Invalid date: empty date text');
  }
  if (body.startsWith('~')) {
    const rest = body.slice(1).trim();
    if (rest === '') {
      throw new Error(`Invalid date "${original}": missing date after "~"`);
    }
    return { kind: 'about', component: parseDateBound(rest) };
  }

  const range = body.match(/^(?:BET|BETWEEN|МЕЖДУ)\s+(.+?)\s+(?:AND|И)\s+(.+)$/iu);
  if (range !== null) {
    return {
      kind: 'range',
      component: parseDateBound(range[1] as string),
      end: parseDateBound(range[2] as string),
    };
  }
  const period = body.match(/^(?:FROM|С)\s+(.+?)\s+(?:TO|ПО)\s+(.+)$/iu);
  if (period !== null) {
    return {
      kind: 'period',
      component: parseDateBound(period[1] as string),
      end: parseDateBound(period[2] as string),
    };
  }
  const periodStart = body.match(/^FROM\s+(.+)$/iu);
  if (periodStart !== null) {
    return { kind: 'period', component: parseDateBound(periodStart[1] as string) };
  }
  const periodEnd = body.match(/^TO\s+(.+)$/iu);
  if (periodEnd !== null) {
    return { kind: 'period', end: parseDateBound(periodEnd[1] as string) };
  }

  const firstSpace = body.search(/\s/);
  const firstWord = (firstSpace === -1 ? body : body.slice(0, firstSpace)).toLowerCase().replace(/\.$/, '');
  const qualifier = QUALIFIERS.find(([words]) => words.includes(firstWord));
  if (qualifier !== undefined) {
    const rest = firstSpace === -1 ? '' : body.slice(firstSpace).trim();
    if (rest === '') {
      throw new Error(`Invalid date "${original}": missing date after "${firstWord}"`);
    }
    return { kind: qualifier[1], component: parseDateBound(rest) };
  }

  return { kind: 'exact', component: parseDateBound(body) };
}

function formatComponent(component: DateComponent): string {
  return [component.day, component.month, component.year]
    .filter((part): part is number | string => part !== undefined)
    .join(' ');
}

/** Formats a stored DateValue as compact GEDCOM-style text for tool replies. */
export function formatAgentDate(date: DateValue | undefined): string | undefined {
  if (date === undefined) {
    return undefined;
  }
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
