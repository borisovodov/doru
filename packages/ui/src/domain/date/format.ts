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
  const monthOnly = numericCalendar && monthNumber !== undefined && year === '' && day === '';
  let text: string;
  if (monthOnly) {
    // A month without a year or day has no numeric spelling that can be
    // distinguished from a year, so use a localized, non-numeric month name.
    const month = grammar.months[monthNumber - 1];
    const name = month?.names.find((entry) => !/^\d+\.?$/u.test(entry.trim()));
    text =
      name ??
      (month !== undefined ? formatCoded(year, month.code, day) : formatNumeric(year, monthNumber, day, grammar.order));
  } else if (numericCalendar && (draft.month.trim() === '' || monthNumber !== undefined)) {
    text = formatNumeric(year, monthNumber, day, grammar.order);
  } else {
    text = formatCoded(year, draft.month, day);
  }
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
  // A year below 100 is padded when another component follows, so `05.12`
  // stays unambiguous instead of reading back as a yearless month/day pair.
  const yearText = /^\d{1,3}$/.test(year) && (monthText !== '' || day !== '') ? year.padStart(4, '0') : year;
  if (order === 'ymd') {
    if (yearText !== '' && monthText !== '' && day !== '') {
      return `${yearText}-${monthText}-${padDay(day)}`;
    }
    if (yearText !== '' && monthText !== '') {
      return `${yearText}-${monthText}`;
    }
    if (yearText !== '') {
      return yearText;
    }
    return [monthText, day].filter((part) => part !== '').join('-');
  }
  const pieces = order === 'mdy' ? [monthText, day, yearText] : [day, monthText, yearText];
  const filtered = pieces.filter((part) => part !== '');
  return filtered.join('.');
}

function padDay(day: string): string {
  return /^\d{1,2}$/.test(day) ? day.padStart(2, '0') : day;
}

function formatCoded(year: string, month: string, day: string): string {
  // Coded calendars also need a padded year when another component follows;
  // otherwise a French Republican year 3 is read back as a day or phrase.
  const yearText = /^\d{1,3}$/.test(year) && (month.trim() !== '' || day !== '') ? year.padStart(4, '0') : year;
  return [day, month.trim(), yearText].filter((part) => part !== '').join(' ');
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
