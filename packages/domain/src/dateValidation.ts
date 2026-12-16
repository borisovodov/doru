import { isValidMonthCode, maxDayInMonth } from './dateCalendar';
import type { DateComponent, DateKind, DateValue } from './types';

export const DATE_KINDS: readonly DateKind[] = [
  'exact',
  'about',
  'calculated',
  'estimated',
  'before',
  'after',
  'range',
  'period',
];

function isDateKind(value: string): value is DateKind {
  return (DATE_KINDS as readonly string[]).includes(value);
}

function validateComponent(component: DateComponent, calendar: string | undefined): string | undefined {
  if (component.year !== undefined) {
    if (!Number.isInteger(component.year) || component.year < 1 || component.year > 9999) {
      return 'year must be an integer between 1 and 9999';
    }
  }
  if (component.month !== undefined) {
    if (typeof component.month !== 'string' || !isValidMonthCode(calendar, component.month)) {
      return `unknown month "${component.month}" for the ${calendar ?? 'gregorian'} calendar`;
    }
  }
  if (component.day !== undefined) {
    if (!Number.isInteger(component.day) || component.day < 1) {
      return `invalid day "${String(component.day)}"`;
    }
    if (component.month === undefined) {
      return 'a day needs a month';
    }
    const maxDay = maxDayInMonth(calendar, component.month, component.year);
    if (component.day > maxDay) {
      return `day ${component.day} does not exist in ${component.month}${component.year !== undefined ? ` ${component.year}` : ''}`;
    }
  }
  if (component.year === undefined && component.month === undefined && component.day === undefined) {
    return 'date component is empty';
  }
  return undefined;
}

/**
 * Validates one stored date value. Returns a human-readable issue or
 * `undefined` when the value is canonical and structurally valid.
 */
export function validateDateValue(value: DateValue): string | undefined {
  if (!isDateKind(value.kind)) {
    return `unknown date kind "${String(value.kind)}"`;
  }
  if (value.calendar !== undefined) {
    if (typeof value.calendar !== 'string' || value.calendar.trim() === '') {
      return 'calendar must be a non-empty string when present';
    }
  }
  if (value.end !== undefined && value.kind !== 'range' && value.kind !== 'period') {
    return `"${value.kind}" date cannot have an end bound`;
  }
  if (value.component === undefined && value.end === undefined) {
    return 'date has no component or end bound';
  }
  if (value.component !== undefined) {
    const issue = validateComponent(value.component, value.calendar);
    if (issue !== undefined) {
      return issue;
    }
  }
  if (value.end !== undefined) {
    const issue = validateComponent(value.end, value.calendar);
    if (issue !== undefined) {
      return issue;
    }
  }
  return undefined;
}

/** Throws with a consistent message when a date value is not valid. */
export function assertValidDateValue(value: DateValue | undefined): void {
  if (value === undefined) {
    return;
  }
  const issue = validateDateValue(value);
  if (issue !== undefined) {
    throw new Error(`Invalid date: ${issue}`);
  }
}
