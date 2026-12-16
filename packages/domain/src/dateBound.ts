import { GREGORIAN_MONTH_CODES, isNumericCalendar, isValidMonthCode } from './dateCalendar';
import { validateDateValue } from './dateValidation';
import type { DateComponent, DateValue } from './types';

export type DateOrder = 'dmy' | 'mdy' | 'ymd';

export interface DateBoundFields {
  year: string;
  month: string;
  day: string;
}

interface Parts {
  year?: number | undefined;
  month?: number | undefined;
  day?: number | undefined;
}

function normalizeCalendar(calendar: string | undefined): string | undefined {
  return calendar === undefined || calendar === '' ? undefined : calendar;
}

function numeric(text: string): boolean {
  return /^\d+$/.test(text);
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

function isMonthToken(calendar: string | undefined, token: string): boolean {
  return isValidMonthCode(calendar, token);
}

function parseCodedBody(
  text: string,
  calendar: string | undefined,
): { year?: number | undefined; monthCode?: string | undefined; day?: number | undefined } | undefined {
  const tokens = text.split(/\s+/).filter((token) => token !== '');
  const [first, second, third] = tokens;
  if (tokens.length === 1) {
    if (first === undefined) {
      return undefined;
    }
    if (numeric(first)) {
      return { year: Number(first) };
    }
    return isMonthToken(calendar, first) ? { monthCode: first } : undefined;
  }
  if (tokens.length === 2) {
    if (first === undefined || second === undefined) {
      return undefined;
    }
    if (isMonthToken(calendar, first) && numeric(second)) {
      return { monthCode: first, year: Number(second) };
    }
    if (numeric(first) && isMonthToken(calendar, second)) {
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
      isMonthToken(calendar, second) &&
      numeric(third)
    ) {
      return { monthCode: second, day: Number(first), year: Number(third) };
    }
  }
  return undefined;
}

function componentFromCoded(
  coded: { year?: number | undefined; monthCode?: string | undefined; day?: number | undefined },
  calendar: string | undefined,
): DateComponent | undefined {
  const component: DateComponent = {
    ...(coded.year !== undefined ? { year: coded.year } : {}),
    ...(coded.monthCode !== undefined ? { month: coded.monthCode } : {}),
    ...(coded.day !== undefined ? { day: coded.day } : {}),
  };
  if (component.year === undefined && component.month === undefined && component.day === undefined) {
    return undefined;
  }
  return validateComponent(component, calendar) ? undefined : component;
}

function validateComponent(component: DateComponent, calendar: string | undefined): string | undefined {
  const date: DateValue = { kind: 'exact', ...(calendar !== undefined ? { calendar } : {}), component };
  return validateDateValue(date);
}

function componentFromNumeric(parts: Parts, calendar: string | undefined): DateComponent | undefined {
  if (parts.month !== undefined && (parts.month < 1 || parts.month > 12)) {
    return undefined;
  }
  if (parts.day !== undefined && parts.month === undefined) {
    return undefined;
  }
  const component: DateComponent = {
    ...(parts.year !== undefined ? { year: parts.year } : {}),
    ...(parts.month !== undefined ? { month: GREGORIAN_MONTH_CODES[parts.month - 1] } : {}),
    ...(parts.day !== undefined ? { day: parts.day } : {}),
  };
  return validateComponent(component, calendar) === undefined ? component : undefined;
}

function fieldsOf(component: DateComponent): DateBoundFields {
  return {
    year: component.year !== undefined ? String(component.year) : '',
    month: component.month ?? '',
    day: component.day !== undefined ? String(component.day) : '',
  };
}

/**
 * Parses one bound of the UI date text field; `null` means "not a structured
 * date". This is the single structured-bound parser shared by the UI and
 * tests; the agent's friendlier multi-part syntax lives in `parseDateValueText`.
 */
export function parseDateBoundText(
  text: string,
  options: { order: DateOrder; calendar?: string | undefined },
): DateBoundFields | null {
  const body = text
    .trim()
    .replace(/[.,]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (body === '') {
    return { year: '', month: '', day: '' };
  }
  const calendar = normalizeCalendar(options.calendar);
  if (!isNumericCalendar(calendar)) {
    const coded = parseCodedBody(body, calendar);
    const component = coded === undefined ? undefined : componentFromCoded(coded, calendar);
    return component === undefined ? null : fieldsOf(component);
  }
  const numericBody = parseNumericBody(body, options.order);
  if (numericBody !== undefined) {
    const component = componentFromNumeric(numericBody, calendar);
    return component === undefined ? null : fieldsOf(component);
  }
  // Numeric calendars can still carry an extension month tag; the formatter
  // emits it in the `day MONTHCODE year` form so it must round-trip.
  const coded = parseCodedBody(body, calendar);
  const component = coded === undefined ? undefined : componentFromCoded(coded, calendar);
  return component === undefined ? null : fieldsOf(component);
}
