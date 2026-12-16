/**
 * Regional text form of a date bound and the single date editor formatter.
 *
 * The editor keeps a plain text field as the primary input. Only structured
 * numeric dates are understood here — year, year-month, full dates and ISO
 * dates. The era and calendar are separate controls; anything else is
 * rejected by the editor instead of being stored as free text.
 */

import { parseDateBoundText, type DateBoundFields, type DateOrder } from './dateBound';
import { GREGORIAN_MONTH_CODES, gregorianMonthNumber, isNumericCalendar } from './dateCalendar';

/** The canonical GEDCOM month codes in calendar order. */
export const MONTH_CODES = GREGORIAN_MONTH_CODES;

export { isNumericCalendar };
export type { DateOrder };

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

/** The 1-based month number of a Gregorian/Julian month code. */
export function monthNumber(month: string): number | undefined {
  return gregorianMonthNumber(month);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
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

/** Parses one bound of the date text field; `null` means "not a structured date". */
export function parseDateText(
  text: string,
  options: { style: DateFormatStyle; calendar?: string | undefined },
): DateBoundFields | null {
  return parseDateBoundText(text, { order: options.style.order, calendar: options.calendar });
}
