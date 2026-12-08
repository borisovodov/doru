import type {
  DateComponent,
  DateKind,
  DateValue,
  FactRecord,
  NamePiece,
  NamePieceKind,
  PersonName,
  PersonRecord,
  Sex,
} from '@doru/domain';
import { factOf } from '@doru/domain';
import { formatDate } from '../format/format';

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

/** The GEDCOM piece tags the name form edits as labeled fields. */
export const NAME_PIECE_FIELDS = ['NPFX', 'GIVN', 'NICK', 'SPFX', 'SURN', 'NSFX'] as const;

/**
 * An editable name of a person. The pieces mirror the `name_piece` rows (any
 * number per GEDCOM kind); the labeled fields edit the first piece of a kind,
 * while Middle Name projects every GIVN after the first. `primary` marks the
 * preferred display name; the UI keeps the primary name first in the list,
 * matching the model's display rule. `date` is the name's validity period.
 */
export interface NameDraft {
  id: string;
  type: string; // '' = ordinary; one of NAME_TYPES otherwise
  typePhrase: string;
  primary: boolean;
  pieces: NamePiece[];
  date?: DateDraft | undefined;
  /** Vendor name fields kept verbatim on the name row. */
  callName: string;
  patronymic: string;
  title: string;
  shortName: string;
  nameAsRecorded: string;
  givenNameUsed: string;
}

export interface PersonDraft {
  id: string;
  names: NameDraft[];
  /** True after the names section was edited. */
  namesTouched?: boolean | undefined;
  sex: Sex;
  /** True after the sex select was changed explicitly. */
  sexTouched?: boolean | undefined;
  birth: DateDraft;
  /** True after the birth date was changed. */
  birthTouched?: boolean | undefined;
  death: DateDraft;
  /** True after the death date was changed. */
  deathTouched?: boolean | undefined;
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
    primary: false,
    pieces: [],
    callName: '',
    patronymic: '',
    title: '',
    shortName: '',
    nameAsRecorded: '',
    givenNameUsed: '',
  };
}

/** The first piece of the kind — the value the form field edits. */
export function pieceOf(name: { pieces: NamePiece[] }, kind: NamePieceKind): string {
  return name.pieces.find((piece) => piece.kind === kind)?.value ?? '';
}

/** Every piece of the kind, in list order. */
export function piecesOfKind(name: { pieces: NamePiece[] }, kind: NamePieceKind): NamePiece[] {
  return name.pieces.filter((piece) => piece.kind === kind);
}

/** The values of every GIVN piece after the first: the Middle Name projection. */
export function middleNameOf(name: { pieces: NamePiece[] }): string {
  return piecesOfKind(name, 'GIVN')
    .slice(1)
    .map((piece) => piece.value)
    .join(' ');
}

/**
 * Updates the first piece of the kind in place (keeping its id and order) or
 * appends one when the kind has no piece yet. Emptying the field drops only
 * that first piece — additional pieces of the same kind stay untouched.
 */
export function setPieceValue<T extends { pieces: NamePiece[] }>(name: T, kind: NamePieceKind, value: string): T {
  const first = name.pieces.find((piece) => piece.kind === kind);
  const trimmed = value.trim();
  if (first === undefined) {
    if (trimmed === '') {
      return name;
    }
    return addNamePiece(name, kind, trimmed);
  }
  if (trimmed === '') {
    return removeNamePiece(name, first.id);
  }
  return setPieceValueAt(name, first.id, trimmed);
}

/**
 * Replaces every GIVN after the first with one middle-name piece. The single
 * Middle Name field owns the ordered GIVN extras, so editing it speaks for
 * the whole extra sequence; the advanced editor does not list those pieces.
 */
export function setMiddleName<T extends { pieces: NamePiece[] }>(name: T, value: string): T {
  const givens = piecesOfKind(name, 'GIVN');
  const first = givens[0];
  const extras = givens.slice(1);
  const trimmed = value.trim();
  const keptIds = new Set(extras.map((piece) => piece.id));
  const pieces = name.pieces.filter((piece) => !keptIds.has(piece.id));
  if (trimmed === '') {
    return { ...name, pieces };
  }
  const piece: NamePiece = {
    id: extras[0]?.id ?? crypto.randomUUID(),
    kind: 'GIVN',
    value: trimmed,
    position: first === undefined ? 0 : pieces.length,
  };
  // Keep the new middle name directly after the first given name; a name
  // without a first given keeps it as the first GIVN.
  const insertion = first === undefined ? 0 : pieces.indexOf(first) + 1;
  return { ...name, pieces: [...pieces.slice(0, insertion), piece, ...pieces.slice(insertion)] };
}

/** Updates exactly one piece by id, preserving its id and list position. */
export function setPieceValueAt<T extends { pieces: NamePiece[] }>(name: T, pieceId: string, value: string): T {
  const trimmed = value.trim();
  if (trimmed === '') {
    return removeNamePiece(name, pieceId);
  }
  return {
    ...name,
    pieces: name.pieces.map((piece) => (piece.id === pieceId ? { ...piece, value: trimmed } : piece)),
  };
}

/** Changes the kind and/or value of one piece, preserving its id and position. */
export function updateNamePiece<T extends { pieces: NamePiece[] }>(
  name: T,
  pieceId: string,
  patch: { kind?: NamePieceKind; value?: string },
): T {
  return {
    ...name,
    pieces: name.pieces.map((piece) =>
      piece.id === pieceId
        ? {
            ...piece,
            ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
            ...(patch.value !== undefined ? { value: patch.value } : {}),
          }
        : piece,
    ),
  };
}

/** Appends a piece with a fresh id; positions are derived on save. */
export function addNamePiece<T extends { pieces: NamePiece[] }>(name: T, kind: NamePieceKind, value = ''): T {
  return {
    ...name,
    pieces: [...name.pieces, { id: crypto.randomUUID(), kind, value, position: name.pieces.length }],
  };
}

/** Removes one piece by id. */
export function removeNamePiece<T extends { pieces: NamePiece[] }>(name: T, pieceId: string): T {
  return { ...name, pieces: name.pieces.filter((piece) => piece.id !== pieceId) };
}

/** The display payload of a name draft, rebuilt from its pieces. */
export function nameDraftDisplay(name: NameDraft | undefined): string {
  if (!name) {
    return '';
  }
  return payloadOf(name.pieces);
}

/** NPFX + GIVN + SPFX + SURN + NSFX; NICK and the title stay out. */
function payloadOf(pieces: NamePiece[]): string {
  const values = (kind: NamePieceKind): string[] =>
    pieces.filter((piece) => piece.kind === kind).map((piece) => piece.value);
  return [...values('NPFX'), ...values('GIVN'), ...values('SPFX'), ...values('SURN'), ...values('NSFX')]
    .map((value) => value.trim())
    .filter((value) => value !== '')
    .join(' ');
}

/** The display name of the draft: the primary name, else the first one. */
export function primaryNameDraft(draft: PersonDraft): NameDraft | undefined {
  return draft.names.find((name) => name.primary) ?? draft.names[0];
}

/** The initials shown on the person view card, live from the draft. */
export function draftInitials(draft: PersonDraft): string {
  const name = primaryNameDraft(draft);
  if (!name) {
    return '?';
  }
  const words = nameDraftDisplay(name).split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

/** The life span shown on the person view card, live from the draft. */
export function draftSpan(draft: PersonDraft): string {
  const birth = fromDateDraft(draft.birth);
  const death = fromDateDraft(draft.death);
  const parts = [birth ? formatDate(birth) : '', death ? formatDate(death) : ''].filter((part) => part !== '');
  if (parts.length === 0) {
    return '';
  }
  const span = parts.join(' – ');
  const birthYear = birth?.component?.year;
  const deathYear = death?.component?.year;
  if (birthYear !== undefined && deathYear !== undefined) {
    const age = deathYear - birthYear;
    if (age >= 0 && age < 130) {
      return `${span} (${age})`;
    }
  }
  return span;
}

export function newPersonDraft(defaultName = ''): PersonDraft {
  const name = emptyNameDraft();
  return {
    id: crypto.randomUUID(),
    names: [defaultName !== '' ? setPieceValue(name, 'GIVN', defaultName) : name],
    namesTouched: false,
    sex: 'U',
    sexTouched: false,
    birth: emptyDate(),
    birthTouched: false,
    death: emptyDate(),
    deathTouched: false,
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
    primary: name.primary === true,
    pieces: [...name.pieces],
    date: name.date !== undefined ? toDateDraft(name.date) : undefined,
    callName: name.callName ?? '',
    patronymic: name.patronymic ?? '',
    title: name.title ?? '',
    shortName: name.shortName ?? '',
    nameAsRecorded: name.nameAsRecorded ?? '',
    givenNameUsed: name.givenNameUsed ?? '',
  };
}

export function personToDraft(person: PersonRecord): PersonDraft {
  const birth = factOf(person, 'BIRT');
  const death = factOf(person, 'DEAT');
  return {
    id: person.id,
    names: person.names.map(nameToDraft),
    namesTouched: false,
    sex: person.sex,
    sexTouched: false,
    birth: toDateDraft(birth?.date),
    birthTouched: false,
    death: toDateDraft(death?.date),
    deathTouched: false,
    isNew: false,
  };
}

export function personDraftMatches(draft: PersonDraft, person: PersonRecord): boolean {
  const other = personToDraft(person);
  return (
    (draft.sexTouched !== true || draft.sex === other.sex) &&
    (draft.namesTouched !== true ||
      (draft.names.length === other.names.length &&
        draft.names.every((name, index) => {
          const otherName = other.names[index];
          return otherName !== undefined && nameDraftMatches(name, otherName);
        }))) &&
    (draft.birthTouched !== true || factDraftMatches(draft.birth, factOf(person, 'BIRT'))) &&
    (draft.deathTouched !== true || factDraftMatches(draft.death, factOf(person, 'DEAT')))
  );
}

function nameDraftMatches(a: NameDraft, b: NameDraft): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.typePhrase === b.typePhrase &&
    a.primary === b.primary &&
    a.callName === b.callName &&
    a.patronymic === b.patronymic &&
    a.title === b.title &&
    a.shortName === b.shortName &&
    a.nameAsRecorded === b.nameAsRecorded &&
    a.givenNameUsed === b.givenNameUsed &&
    piecesEqual(a.pieces, b.pieces) &&
    nameDateMatches(a.date, b.date)
  );
}

/** The name period compares as two date drafts; a blank draft is no period. */
function nameDateMatches(a: DateDraft | undefined, b: DateDraft | undefined): boolean {
  const aBlank = a === undefined || dateDraftBlank(a);
  const bBlank = b === undefined || dateDraftBlank(b);
  if (aBlank || bBlank) {
    return aBlank === bBlank;
  }
  return dateDraftsEqual(a, b);
}

/** Pieces compare by id, kind and value in list order; positions are derived. */
function piecesEqual(a: NamePiece[], b: NamePiece[]): boolean {
  return (
    a.length === b.length &&
    a.every((piece, index) => {
      const other = b[index];
      return other !== undefined && piece.id === other.id && piece.kind === other.kind && piece.value === other.value;
    })
  );
}

/** True when the name carries nothing to store. */
export function nameDraftEmpty(name: NameDraft): boolean {
  return (
    (name.date === undefined || dateDraftBlank(name.date)) &&
    name.pieces.every((piece) => piece.value.trim() === '') &&
    [
      name.typePhrase,
      name.callName,
      name.patronymic,
      name.title,
      name.shortName,
      name.nameAsRecorded,
      name.givenNameUsed,
    ].every((value) => value.trim() === '')
  );
}

export function nameDraftToName(draft: NameDraft, existing?: PersonName): PersonName | undefined {
  if (nameDraftEmpty(draft)) {
    return undefined;
  }
  return {
    id: draft.id,
    type: draft.type.trim() || undefined,
    typePhrase: draft.typePhrase.trim() || undefined,
    primary: draft.primary || undefined,
    callName: draft.callName.trim() || undefined,
    patronymic: draft.patronymic.trim() || undefined,
    title: draft.title.trim() || undefined,
    shortName: draft.shortName.trim() || undefined,
    nameAsRecorded: draft.nameAsRecorded.trim() || undefined,
    givenNameUsed: draft.givenNameUsed.trim() || undefined,
    pieces: normalizedPieces(draft.pieces),
    date: draft.date !== undefined ? fromDateDraft(draft.date, existing?.date) : undefined,
  };
}

/**
 * Builds the person record for a save. Every name of the draft is written
 * (empty ones are dropped); the person's other facts (residences,
 * occupations, …) are preserved from `existing`; the BIRT fact is updated
 * in place from the draft and the positive DEAT fact is updated, added, or
 * removed with the death date — other columns (place, cause, ages,
 * participants, flags, …) survive when the fact is kept. Negated DEAT facts
 * are never changed by the draft. Pass `existing` when updating a person so
 * the save does not clobber facts edited elsewhere.
 */
export function draftToRecord(draft: PersonDraft, existing?: PersonRecord): PersonRecord {
  const existingNames = new Map((existing?.names ?? []).map((name) => [name.id, name]));
  const names =
    existing !== undefined && draft.namesTouched !== true
      ? existing.names
      : draft.names
          .map((name) => nameDraftToName(name, existingNames.get(name.id)))
          .filter((name): name is PersonName => name !== undefined);
  const facts = existing ? [...existing.facts] : [];
  if (existing === undefined || draft.birthTouched === true) {
    for (let index = facts.length - 1; index >= 0; index -= 1) {
      if (facts[index]?.tag === 'BIRT') {
        facts.splice(index, 1);
      }
    }
    const birth = factFromDraft(draft, existing, 'BIRT', draft.birth);
    if (birth) {
      facts.push(birth);
    }
  }
  if (existing === undefined || draft.deathTouched === true) {
    for (let index = facts.length - 1; index >= 0; index -= 1) {
      if (facts[index]?.tag === 'DEAT' && facts[index]?.negation !== true) {
        facts.splice(index, 1);
      }
    }
    // A cleared death date removes a dated positive claim. A bare positive
    // claim survives: the quick editor cannot distinguish "no date" from
    // "empty date", and a kind change on an empty draft must not delete it.
    // Negated DEAT facts (living assertions) are never touched by this editor.
    const storedDeath = existing ? factOf(existing, 'DEAT') : undefined;
    if (!dateDraftBlank(draft.death) || storedDeath?.date === undefined) {
      const death = factFromDraft(draft, existing, 'DEAT', draft.death);
      if (death) {
        facts.push(death);
      }
    }
  }
  const sex = draft.sexTouched === true || existing === undefined ? draft.sex : existing.sex;
  return {
    id: draft.id,
    sex,
    names,
    facts,
  };
}

// ---------------------------------------------------------------------------
// Name piece plumbing
// ---------------------------------------------------------------------------

/** Pieces with contiguous positions (0-based, in list order); blank rows are dropped. */
function normalizedPieces(pieces: NamePiece[]): NamePiece[] {
  return pieces.filter((piece) => piece.value.trim() !== '').map((piece, index) => ({ ...piece, position: index }));
}

function factFromDraft(
  draft: PersonDraft,
  existing: PersonRecord | undefined,
  tag: string,
  value: DateDraft,
): FactRecord | undefined {
  const stored = existing ? factOf(existing, tag) : undefined;
  if (stored === undefined) {
    // No stored fact: build a fresh one from the draft alone.
    const date = fromDateDraft(value);
    return date === undefined ? undefined : { id: crypto.randomUUID(), personId: draft.id, tag, date };
  }
  if (dateDraftsEqual(value, toDateDraft(stored.date))) {
    // The visible fields are unchanged: keep the stored fact verbatim —
    // rebuilding it would drop what the draft cannot express (time,
    // calendar, placeId, addressId, sortDate, cause, ages,
    // participants, flags, …).
    return stored;
  }
  // Update in place: the quick editor only edits the date; everything else
  // on the fact (including its place link) must survive the save.
  return {
    ...stored,
    personId: draft.id,
    tag,
    date: rebaseDate(fromDateDraft(value), stored.date),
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

function factDraftMatches(date: DateDraft, fact: FactRecord | undefined): boolean {
  return dateDraftsEqual(date, toDateDraft(fact?.date));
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
