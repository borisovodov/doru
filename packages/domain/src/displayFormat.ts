import type { DateKind, DateValue } from './types';

/** The short mark prefixing a date year in compact UI displays. */
export function dateKindMark(kind: DateKind): string {
  switch (kind) {
    case 'about':
      return '~';
    case 'calculated':
      return 'c. ';
    case 'estimated':
      return 'est. ';
    case 'before':
      return '<';
    case 'after':
      return '>';
    default:
      return '';
  }
}

/**
 * The compact display form of a date used on cards and lists: the year with
 * its kind mark plus the end year of a range or period. Full date text is
 * formatted by `formatDateValueText`.
 */
export function formatDateSummary(date: DateValue): string {
  const parts: string[] = [];
  const year = date.component?.year;
  if (year !== undefined) {
    parts.push(`${dateKindMark(date.kind)}${year}`);
  }
  if (date.kind === 'range' || date.kind === 'period') {
    if (date.end?.year !== undefined) {
      parts.push(`— ${date.end.year}`);
    } else if (date.end !== undefined) {
      parts.push('— ?');
    } else if (date.kind === 'period' && year !== undefined) {
      parts.push('—');
    }
  }
  return parts.join(' ');
}

/** Formats an epoch-millisecond instant in the user's locale and time zone. */
export function formatTimestampValue(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
