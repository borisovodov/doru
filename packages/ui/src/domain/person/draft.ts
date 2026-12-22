import type {
  DateComponent,
  DateKind,
  DateValue,
  NameType,
  NewRecord,
  PersonName,
  PersonRecord,
  Sex,
} from '@doru/domain';
import { defaultName, NAME_TYPES, namePayload, normalizeText } from '@doru/domain';
import { nameInitials } from '../format/format';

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

/**
 * An editable name of a person. The structured fields mirror the stored name
 * fields; Middle Name is every GIVN after the first (a Dóru projection, not a
 * GEDCOM tag). Names carry no primary flag and no validity period: the
 * display default and the order are derived in `@doru/domain` from the type
 * and the payload.
 */
export interface NameDraft {
  id: string;
  /** '' = the untyped default; otherwise one of `NAME_TYPES`. */
  type: NameType | '';
  namePrefix: string;
  givenName: string;
  middleName: string;
  /** The vendor patronymic kept verbatim on the name row. */
  patronymic: string;
  surnamePrefix: string;
  surname: string;
  nameSuffix: string;
  nickname: string;
}

/**
 * The editable identity of a person: names and sex. Birth and death are
 * ordinary events, edited in the events section, so this draft never owns them.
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

export function emptyNameDraft(type: NameType | '' = ''): NameDraft {
  return {
    id: crypto.randomUUID(),
    type,
    namePrefix: '',
    givenName: '',
    middleName: '',
    patronymic: '',
    surnamePrefix: '',
    surname: '',
    nameSuffix: '',
    nickname: '',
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
  return name ? nameInitials(name) : '?';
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
  if (!component && !usedEnd) {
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
  const storedType = name.type ?? '';
  const type: NameDraft['type'] = (NAME_TYPES as readonly string[]).includes(storedType)
    ? (storedType as NameDraft['type'])
    : '';
  return {
    id: name.id,
    type,
    namePrefix: name.namePrefix ?? '',
    givenName: name.givenName ?? '',
    middleName: name.middleName ?? '',
    patronymic: name.patronymic ?? '',
    surnamePrefix: name.surnamePrefix ?? '',
    surname: name.surname ?? '',
    nameSuffix: name.nameSuffix ?? '',
    nickname: name.nickname ?? '',
  };
}

/**
 * Builds the editable identity draft; facts and dates are not part of it.
 * The editor always shows an untyped default name: a person without one —
 * for example a GEDCOM import with only typed names — gets an empty row.
 * Empty names are never stored, so the row is only an editor invariant.
 */
export function personToDraft(person: NewRecord<PersonRecord>): PersonDraft {
  const names = person.names.map(nameToDraft);
  if (!names.some((name) => name.type === '')) {
    names.unshift(emptyNameDraft());
  }
  return {
    id: person.id,
    names,
    namesTouched: false,
    sex: person.sex,
    sexTouched: false,
    isNew: false,
  };
}

export function personDraftMatches(draft: PersonDraft, person: NewRecord<PersonRecord>): boolean {
  const other = personToDraft(person);
  const names = draft.names.filter((name) => !nameDraftEmpty(name));
  const otherNames = other.names.filter((name) => !nameDraftEmpty(name));
  return (
    (draft.sexTouched !== true || draft.sex === other.sex) &&
    (draft.namesTouched !== true ||
      (names.length === otherNames.length &&
        names.every((name) => {
          const otherName = otherNames.find((entry) => entry.id === name.id);
          return otherName !== undefined && nameDraftMatches(name, otherName);
        })))
  );
}

function nameDraftMatches(a: NameDraft, b: NameDraft): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.namePrefix === b.namePrefix &&
    a.givenName === b.givenName &&
    a.middleName === b.middleName &&
    a.patronymic === b.patronymic &&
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
    name.patronymic,
    name.surnamePrefix,
    name.surname,
    name.nameSuffix,
    name.nickname,
  ].every((value) => normalizeText(value, 'name') === undefined);
}

/**
 * Reconciles draft names with a refreshed or saved list. Empty current rows
 * are editor-only state: keep them, including a just-added type, and adopt
 * persisted content for stored names. A non-empty row that persisted data no
 * longer has was deleted elsewhere and is dropped; persisted names not in the
 * draft are appended. A persisted empty untyped row is used only when the
 * merged list has no untyped name, so the default slot is neither lost nor
 * duplicated.
 */
export function mergeNameDrafts(current: readonly NameDraft[], persisted: readonly NameDraft[]): NameDraft[] {
  const persistedById = new Map(persisted.map((name) => [name.id, name]));
  const used = new Set<string>();
  const merged: NameDraft[] = [];

  for (const name of current) {
    const stored = persistedById.get(name.id);
    if (stored !== undefined && !nameDraftEmpty(stored)) {
      merged.push(stored);
      used.add(name.id);
      continue;
    }
    if (nameDraftEmpty(name)) {
      merged.push(name);
    }
  }

  for (const name of persisted) {
    if (!used.has(name.id) && !nameDraftEmpty(name)) {
      merged.push(name);
    }
  }

  if (!merged.some((name) => name.type === '')) {
    const emptyDefault = persisted.find((name) => nameDraftEmpty(name) && name.type === '');
    if (emptyDefault !== undefined) {
      merged.unshift(emptyDefault);
    }
  }
  return merged;
}

export function nameDraftToName(draft: NameDraft): PersonName | undefined {
  if (nameDraftEmpty(draft)) {
    return undefined;
  }
  const optional = (value: string, field: string): string | undefined => normalizeText(value, field);
  return {
    id: draft.id,
    type: draft.type === '' ? undefined : draft.type,
    namePrefix: optional(draft.namePrefix, 'namePrefix'),
    givenName: optional(draft.givenName, 'givenName'),
    middleName: optional(draft.middleName, 'middleName'),
    patronymic: optional(draft.patronymic, 'patronymic'),
    surnamePrefix: optional(draft.surnamePrefix, 'surnamePrefix'),
    surname: optional(draft.surname, 'surname'),
    nameSuffix: optional(draft.nameSuffix, 'nameSuffix'),
    nickname: optional(draft.nickname, 'nickname'),
  };
}

/**
 * Builds the person record for a save. Every name of the draft is written
 * (empty ones are dropped), and the sex is changed only when the draft
 * touched it. Facts are never created, edited or removed here: birth, death
 * and every other claim live in the events and facts sections. Pass `existing` when
 * updating a person so the save keeps its facts untouched.
 */
export function draftToRecord(draft: PersonDraft, existing?: NewRecord<PersonRecord>): NewRecord<PersonRecord> {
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
