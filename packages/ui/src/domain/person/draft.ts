import type { DateComponent, DateKind, DateValue, PersonName, PersonRecord, Sex } from '@doru/domain';
import { defaultName, namePayload } from '@doru/domain';

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export interface DateDraft {
  year: string;
  /** The canonical GEDCOM month code (JAN…DEC, VEND…FRUC, TSH…ELL, …). */
  month: string;
  day: string;
  endYear: string;
  endMonth: string;
  endDay: string;
  kind: DateKind;
  /** The date's calendar; '' = Gregorian. It applies to both bounds. */
  calendar: string;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** The GEDCOM `NAME.TYPE` values the form offers; any other imported value stays selectable. */
export const NAME_TYPES = [
  'birth',
  'maiden',
  'married',
  'aka',
  'nick',
  'variation',
  'immigrant',
  'professional',
  'other',
] as const;

/**
 * An editable name of a person. The structured fields mirror the stored name
 * fields; Middle Name is every GIVN after the first (a Dóru projection, not a
 * GEDCOM tag). Names carry no primary flag and no validity period: the
 * display default and the order are derived in `@doru/domain` from the type
 * and the payload.
 */
export interface NameDraft {
  id: string;
  type: string; // '' = ordinary; one of NAME_TYPES otherwise
  typePhrase: string;
  namePrefix: string;
  givenName: string;
  middleName: string;
  surnamePrefix: string;
  surname: string;
  nameSuffix: string;
  nickname: string;
  /** Vendor name fields kept verbatim on the name row. */
  callName: string;
  patronymic: string;
  title: string;
}

/**
 * The editable identity of a person: names and sex. Birth and death are
 * ordinary facts, edited in the facts section, so this draft never owns them.
 */
export interface PersonDraft {
  id: string;
  names: NameDraft[];
  /** True after the names section was edited. */
  namesTouched?: boolean | undefined;
  sex: Sex;
  /** True after the sex select was changed explicitly. */
  sexTouched?: boolean | undefined;
  isNew: boolean;
}

export function emptyDate(): DateDraft {
  return {
    year: '',
    month: '',
    day: '',
    endYear: '',
    endMonth: '',
    endDay: '',
    kind: 'exact',
    calendar: '',
  };
}

/** True when the date draft holds nothing the user typed. */
export function dateDraftBlank(date: DateDraft): boolean {
  return (
    date.year === '' &&
    date.month === '' &&
    date.day === '' &&
    date.endYear === '' &&
    date.endMonth === '' &&
    date.endDay === '' &&
    date.calendar === ''
  );
}

export function emptyNameDraft(): NameDraft {
  return {
    id: crypto.randomUUID(),
    type: '',
    typePhrase: '',
    namePrefix: '',
    givenName: '',
    middleName: '',
    surnamePrefix: '',
    surname: '',
    nameSuffix: '',
    nickname: '',
    callName: '',
    patronymic: '',
    title: '',
  };
}

/** The display payload of a name draft, rebuilt from its fields. */
export function nameDraftDisplay(name: NameDraft | undefined): string {
  if (!name) {
    return '';
  }
  return namePayload(name);
}

/**
 * The display name of the draft: the canonically first non-empty name, if any.
 * Empty rows are ignored so a newly added blank name cannot hide a populated
 * one or become the editor header while the user is still typing.
 */
export function defaultNameDraft(draft: PersonDraft): NameDraft | undefined {
  return defaultName(draft.names.filter((name) => !nameDraftEmpty(name)));
}

/** The initials shown on the person view card, live from the draft. */
export function draftInitials(draft: PersonDraft): string {
  const name = defaultNameDraft(draft);
  if (!name) {
    return '?';
  }
  const words = nameDraftDisplay(name).split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function newPersonDraft(defaultName = ''): PersonDraft {
  const name = emptyNameDraft();
  return {
    id: crypto.randomUUID(),
    names: [defaultName !== '' ? { ...name, givenName: defaultName } : name],
    namesTouched: false,
    sex: 'U',
    sexTouched: false,
    isNew: true,
  };
}

export function toDateDraft(date: DateValue | undefined): DateDraft {
  return {
    year: date?.component?.year !== undefined ? String(date.component.year) : '',
    month: date?.component?.month ?? '',
    day: date?.component?.day !== undefined ? String(date.component.day) : '',
    endYear: date?.end?.year !== undefined ? String(date.end.year) : '',
    endMonth: date?.end?.month ?? '',
    endDay: date?.end?.day !== undefined ? String(date.end.day) : '',
    kind: date?.kind ?? 'exact',
    calendar: date?.calendar ?? '',
  };
}

export function fromDateDraft(draft: DateDraft, stored?: DateValue): DateValue | undefined {
  const value = dateValueFromDraft(draft);
  return value !== undefined && stored !== undefined ? rebaseDate(value, stored) : value;
}

function dateValueFromDraft(draft: DateDraft): DateValue | undefined {
  const component = componentOf(draft.year, draft.month, draft.day, draft.calendar);
  const end = componentOf(draft.endYear, draft.endMonth, draft.endDay, draft.calendar);
  const withEnd = draft.kind === 'range' || draft.kind === 'period';
  const usedEnd = withEnd ? end : undefined;
  if (!component && !usedEnd && draft.calendar === '') {
    return undefined;
  }
  return {
    kind: draft.kind,
    ...(draft.calendar !== '' ? { calendar: draft.calendar } : {}),
    ...(component !== undefined ? { component } : {}),
    ...(usedEnd !== undefined ? { end: usedEnd } : {}),
  };
}

export function nameToDraft(name: PersonName): NameDraft {
  return {
    id: name.id,
    type: name.type ?? '',
    typePhrase: name.typePhrase ?? '',
    namePrefix: name.namePrefix ?? '',
    givenName: name.givenName ?? '',
    middleName: name.middleName ?? '',
    surnamePrefix: name.surnamePrefix ?? '',
    surname: name.surname ?? '',
    nameSuffix: name.nameSuffix ?? '',
    nickname: name.nickname ?? '',
    callName: name.callName ?? '',
    patronymic: name.patronymic ?? '',
    title: name.title ?? '',
  };
}

/** Builds the editable identity draft; facts and dates are not part of it. */
export function personToDraft(person: PersonRecord): PersonDraft {
  return {
    id: person.id,
    names: person.names.map(nameToDraft),
    namesTouched: false,
    sex: person.sex,
    sexTouched: false,
    isNew: false,
  };
}

export function personDraftMatches(draft: PersonDraft, person: PersonRecord): boolean {
  const other = personToDraft(person);
  return (
    (draft.sexTouched !== true || draft.sex === other.sex) &&
    (draft.namesTouched !== true ||
      (draft.names.length === other.names.length &&
        draft.names.every((name) => {
          const otherName = other.names.find((entry) => entry.id === name.id);
          return otherName !== undefined && nameDraftMatches(name, otherName);
        })))
  );
}

function nameDraftMatches(a: NameDraft, b: NameDraft): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.typePhrase === b.typePhrase &&
    a.callName === b.callName &&
    a.patronymic === b.patronymic &&
    a.title === b.title &&
    a.namePrefix === b.namePrefix &&
    a.givenName === b.givenName &&
    a.middleName === b.middleName &&
    a.surnamePrefix === b.surnamePrefix &&
    a.surname === b.surname &&
    a.nameSuffix === b.nameSuffix &&
    a.nickname === b.nickname
  );
}

/** True when the name carries nothing to store. */
export function nameDraftEmpty(name: NameDraft): boolean {
  return [
    name.namePrefix,
    name.givenName,
    name.middleName,
    name.surnamePrefix,
    name.surname,
    name.nameSuffix,
    name.nickname,
    name.typePhrase,
    name.callName,
    name.patronymic,
    name.title,
  ].every((value) => value.trim() === '');
}

export function nameDraftToName(draft: NameDraft): PersonName | undefined {
  if (nameDraftEmpty(draft)) {
    return undefined;
  }
  const optional = (value: string): string | undefined => value.trim() || undefined;
  return {
    id: draft.id,
    type: draft.type.trim() || undefined,
    typePhrase: optional(draft.typePhrase),
    namePrefix: optional(draft.namePrefix),
    givenName: optional(draft.givenName),
    middleName: optional(draft.middleName),
    surnamePrefix: optional(draft.surnamePrefix),
    surname: optional(draft.surname),
    nameSuffix: optional(draft.nameSuffix),
    nickname: optional(draft.nickname),
    callName: optional(draft.callName),
    patronymic: optional(draft.patronymic),
    title: optional(draft.title),
  };
}

/**
 * Builds the person record for a save. Every name of the draft is written
 * (empty ones are dropped), and the sex is changed only when the draft
 * touched it. Facts are never created, edited or removed here: birth, death
 * and every other claim live in the facts section. Pass `existing` when
 * updating a person so the save keeps its facts untouched.
 */
export function draftToRecord(draft: PersonDraft, existing?: PersonRecord): PersonRecord {
  const names =
    existing !== undefined && draft.namesTouched !== true
      ? existing.names
      : draft.names.map((name) => nameDraftToName(name)).filter((name): name is PersonName => name !== undefined);
  const sex = draft.sexTouched === true || existing === undefined ? draft.sex : existing.sex;
  return {
    id: draft.id,
    sex,
    names,
    facts: existing !== undefined ? [...existing.facts] : [],
  };
}

/**
 * Rebuilds a date from the draft, carrying over the date row id
 * (citations may target it). The editor expresses every other date field.
 */
export function rebaseDate(next: DateValue | undefined, stored: DateValue | undefined): DateValue | undefined {
  if (next === undefined || stored === undefined) {
    return next;
  }
  return {
    ...next,
    ...(stored.id !== undefined ? { id: stored.id } : {}),
  };
}

/** True when two drafts carry the same visible date fields. */
export function dateDraftsEqual(a: DateDraft, b: DateDraft): boolean {
  // A kind selected on an otherwise empty date is an editor state, not a date
  // value: it must not make the form dirty or create an empty date row.
  if (dateDraftBlank(a) && dateDraftBlank(b)) {
    return true;
  }
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.endYear === b.endYear &&
    a.endMonth === b.endMonth &&
    a.endDay === b.endDay &&
    a.kind === b.kind &&
    a.calendar === b.calendar
  );
}

function componentOf(year: string, month: string, day: string, calendar: string): DateComponent | undefined {
  const y = year !== '' ? Number(year) : undefined;
  // Month codes are canonical GEDCOM tags. A numeric Gregorian/Julian month
  // (an old draft or a typed number) becomes its code; other calendars keep
  // the code as typed.
  const rawMonth = month.trim().toUpperCase();
  const m =
    rawMonth === ''
      ? undefined
      : (calendar === '' || calendar === 'julian') && /^\d+$/.test(rawMonth)
        ? (MONTH_CODES[Number(rawMonth) - 1] ?? rawMonth)
        : rawMonth;
  const d = day !== '' ? Number(day) : undefined;
  if (y === undefined && m === undefined && d === undefined) {
    return undefined;
  }
  return {
    ...(y !== undefined ? { year: y } : {}),
    ...(m !== undefined ? { month: m } : {}),
    ...(d !== undefined ? { day: d } : {}),
  };
}
