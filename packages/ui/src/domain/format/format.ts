import type { DateKind, DateValue, NameParts, NewRecord, PersonRecord } from '@doru/domain';
import {
  dateKindMark,
  defaultName,
  factOf,
  factYear,
  formatDateSummary,
  formatTimestampValue,
  namePayload,
} from '@doru/domain';

export { formatAddress } from '@doru/domain';

/**
 * The two-letter avatar initials. Given name and surname win so prefixes,
 * middle names and the patronymic do not displace the family name; a name
 * without both falls back to the first two payload words.
 */
export function nameInitials(name: NameParts): string {
  const given = (name.givenName ?? '').trim();
  const surname = (name.surname ?? '').trim();
  const words =
    given !== '' && surname !== ''
      ? [given, surname]
      : namePayload(name)
          .split(/\s+/)
          .filter((word) => word !== '');
  if (words.length === 0) {
    return '?';
  }
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function initials(person: NewRecord<PersonRecord>): string {
  const name = defaultName(person.names);
  return name ? nameInitials(name) : '?';
}

/** "1923 – 1990 (67)" — the life span, with date-kind marks and the age when both years are known. */
export function lifeSpan(person: NewRecord<PersonRecord>): string {
  const birth = factOf(person, 'BIRT');
  const death = factOf(person, 'DEAT');
  const birthPart = birth?.date !== undefined ? formatDate(birth.date) : '';
  const deathPart = death?.date !== undefined ? formatDate(death.date) : '';
  if (birthPart === '' && deathPart === '') {
    return '';
  }
  const span = [birthPart, deathPart].filter((part) => part !== '').join(' – ');
  const birthYear = birth?.date?.component?.year;
  const deathYear = death?.date?.component?.year;
  if (birthYear !== undefined && deathYear !== undefined) {
    const age = deathYear - birthYear;
    if (age >= 0 && age < 130) {
      return `${span} (${age})`;
    }
  }
  return span;
}

/** The life years in the old compact form ("1923 — 1990"). */
export function years(person: NewRecord<PersonRecord>): string {
  const parts: string[] = [];
  const birth = factOf(person, 'BIRT');
  if (birth?.date) {
    parts.push(formatDate(birth.date));
  }
  const deathYear = factYear(person, 'DEAT');
  if (deathYear !== undefined) {
    parts.push(`— ${deathYear}`);
  }
  return parts.join(' ');
}

export function formatDate(date: DateValue): string {
  return formatDateSummary(date);
}

/** Formats an epoch-ms instant in the user's locale and time zone. */
export function formatTimestamp(value: number | undefined): string {
  return formatTimestampValue(value);
}

export function kindMark(kind: DateKind): string {
  return dateKindMark(kind);
}
