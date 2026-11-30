import type { DateInputGrammar } from '@doru/core';
import type { DateDraft } from '../person/draft';

/**
 * Formats one bound of a date draft for the natural-input field.
 *
 * Gregorian and Julian dates use the locale's numeric order and the two-digit
 * month; other calendars keep their GEDCOM month code because the UI has no
 * localized month names for them. The type is always shown by the select, so
 * the text never carries an approximation keyword.
 */
export function formatDateBound(
  draft: Pick<DateDraft, 'year' | 'month' | 'day' | 'calendar' | 'epoch'>,
  grammar: DateInputGrammar,
  bceLabel: string,
): string {
  const year = draft.year.trim();
  const day = draft.day.trim();
  const monthNumber = monthNumberFrom(draft.month, draft.calendar);
  const numericCalendar = draft.calendar === '' || draft.calendar === 'julian';
  const text =
    numericCalendar && (draft.month.trim() === '' || monthNumber !== undefined)
      ? formatNumeric(year, monthNumber, day, grammar.order)
      : formatCoded(year, draft.month, day);
  if (text === '') {
    return '';
  }
  return draft.epoch === 'BCE' ? `${text} ${bceLabel}` : text;
}

/** Formats the main value of the draft: the phrase for phrase-only dates. */
export function formatDateDraft(draft: DateDraft, grammar: DateInputGrammar, bceLabel: string): string {
  if (draft.kind === 'unknown' && draft.phrase !== '') {
    return draft.phrase;
  }
  return formatDateBound(draft, grammar, bceLabel);
}

export function formatDateEnd(draft: DateDraft, grammar: DateInputGrammar, bceLabel: string): string {
  return formatDateBound(
    {
      year: draft.endYear,
      month: draft.endMonth,
      day: draft.endDay,
      calendar: draft.endCalendar,
      epoch: draft.endEpoch,
    },
    grammar,
    bceLabel,
  );
}

function formatNumeric(year: string, month: number | undefined, day: string, order: DateInputGrammar['order']): string {
  const monthText = month === undefined ? '' : String(month).padStart(2, '0');
  if (order === 'ymd') {
    if (year !== '' && monthText !== '' && day !== '') {
      return `${year}-${monthText}-${padDay(day)}`;
    }
    if (year !== '' && monthText !== '') {
      return `${year}-${monthText}`;
    }
    if (year !== '') {
      return year;
    }
    return [monthText, day].filter((part) => part !== '').join('-');
  }
  const pieces = order === 'mdy' ? [monthText, day, year] : [day, monthText, year];
  const filtered = pieces.filter((part) => part !== '');
  return filtered.join('.');
}

function padDay(day: string): string {
  return /^\d{1,2}$/.test(day) ? day.padStart(2, '0') : day;
}

function formatCoded(year: string, month: string, day: string): string {
  return [day, month.trim(), year].filter((part) => part !== '').join(' ');
}

function monthNumberFrom(month: string, calendar: string): number | undefined {
  const code = month.trim().toUpperCase();
  if (code === '') {
    return undefined;
  }
  if (/^\d+$/.test(code)) {
    const number = Number(code);
    return number >= 1 && number <= 12 ? number : undefined;
  }
  if (calendar !== '' && calendar !== 'julian') {
    return undefined;
  }
  return MONTH_INDEX[code];
}

const MONTH_INDEX: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};
