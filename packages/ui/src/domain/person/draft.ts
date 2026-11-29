import type {
  DateComponent,
  DateKind,
  DateValue,
  FactRecord,
  NamePart,
  NamePartKind,
  PersonName,
  PersonRecord,
  Sex,
} from '@doru/core';
import { factOf } from '@doru/core/model';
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
  /** The date as written, when the structured fields cannot express it. */
  phrase: string;
  kind: DateKind;
  /** The main component's calendar; '' = Gregorian. */
  calendar: string;
  /** The main component's era; 'BCE' or ''. */
  epoch: string;
  endCalendar: string;
  endEpoch: string;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** How a name variant relates to its base name (GEDCOM TRAN/PHON/ROMN). */
export type NameVariantKind = 'translation' | 'phonetic' | 'romanized';

export const NAME_TYPES = ['birth', 'maiden', 'married', 'aka', 'immigrant', 'professional', 'other'] as const;

export const NAME_VARIANT_KINDS = ['translation', 'phonetic', 'romanized'] as const;

/**
 * The part kinds the name form edits as labeled fields. 'full' — the
 * verbatim display form kept for imported names — is edited through a
 * separate input, shown only while a 'full' part exists.
 */
export const NAME_PART_FIELDS = ['prefix', 'given', 'nickname', 'surnamePrefix', 'surname', 'suffix'] as const;

/**
 * An editable variant of a name: the part list plus the variant kind and
 * language. Variants of variants are carried through unedited — the UI
 * edits one level, deeper levels survive saves verbatim.
 */
export interface NameVariantDraft {
  id: string;
  kind: NameVariantKind;
  /** Name type preserved from imported variants; not edited by the form. */
  type: string;
  /** The transliteration method (FONE/ROMN TYPE). */
  variantType: string;
  language: string;
  /** Primary marker preserved from imported variants; not edited by the form. */
  primary: boolean;
  parts: NamePart[];
  date?: DateDraft | undefined;
  variants: NameVariantDraft[];
}

/**
 * An editable name of a person. The parts mirror the `name_part` rows
 * (any number per kind); the form edits one value per kind — editing a
 * field collapses that kind's parts into the typed value, untouched kinds
 * keep every stored part. `primary` marks the preferred display name; the
 * UI keeps the primary name first in the list, matching the model's
 * display rule. `date` is the name's validity period.
 */
export interface NameDraft {
  id: string;
  type: string; // '' = ordinary; one of NAME_TYPES otherwise
  language: string; // BCP 47
  primary: boolean;
  parts: NamePart[];
  date?: DateDraft | undefined;
  variants: NameVariantDraft[];
  /** Vendor name fields kept verbatim on the name row. */
  callName: string;
  middleName: string;
  patronymic: string;
  marriedName: string;
  aka: string;
  hebrewName: string;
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
  deathStatus?: 'alive' | 'dead' | undefined;
  /** True after the death-status select was changed or cleared explicitly. */
  deathStatusTouched?: boolean | undefined;
  addressId?: string | undefined;
  /** True after the address select was changed or cleared explicitly. */
  addressTouched?: boolean | undefined;
  birth: DateDraft;
  /** The birth place text; separate from the date, linked through BIRT.place. */
  birthPlace: string;
  /** True after the birth date/place was changed. */
  birthTouched?: boolean | undefined;
  death: DateDraft;
  /** The death place text; separate from the date, linked through DEAT.place. */
  deathPlace: string;
  /** True after the death date/place was changed. */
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
    phrase: '',
    kind: 'exact',
    calendar: '',
    epoch: '',
    endCalendar: '',
    endEpoch: '',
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
    date.phrase.trim() === '' &&
    date.calendar === '' &&
    date.epoch === '' &&
    date.endCalendar === '' &&
    date.endEpoch === ''
  );
}

export function emptyVariantDraft(): NameVariantDraft {
  return {
    id: crypto.randomUUID(),
    kind: 'translation',
    type: '',
    variantType: '',
    language: '',
    primary: false,
    parts: [],
    variants: [],
  };
}

export function emptyNameDraft(): NameDraft {
  return {
    id: crypto.randomUUID(),
    type: '',
    language: '',
    primary: false,
    parts: [],
    variants: [],
    callName: '',
    middleName: '',
    patronymic: '',
    marriedName: '',
    aka: '',
    hebrewName: '',
    title: '',
    shortName: '',
    nameAsRecorded: '',
    givenNameUsed: '',
  };
}

/** The first part of the kind — the value the form field edits. */
export function partOf(name: { parts: NamePart[] }, kind: NamePartKind): string {
  return name.parts.find((part) => part.kind === kind)?.value ?? '';
}

/** Every part of the kind, in list order. */
export function partsOfKind(name: { parts: NamePart[] }, kind: NamePartKind): NamePart[] {
  return name.parts.filter((part) => part.kind === kind);
}

/**
 * Updates the first part of the kind in place (keeping its id and order) or
 * appends one when the kind has no part yet. Emptying the field drops only
 * that first part — additional parts of the same kind stay untouched.
 */
export function setPartValue<T extends { parts: NamePart[] }>(name: T, kind: NamePartKind, value: string): T {
  const first = name.parts.find((part) => part.kind === kind);
  const trimmed = value.trim();
  if (first === undefined) {
    if (trimmed === '') {
      return name;
    }
    return addNamePart(name, kind, trimmed);
  }
  if (trimmed === '') {
    return removeNamePart(name, first.id);
  }
  return setPartValueAt(name, first.id, trimmed);
}

/** Updates exactly one part by id, preserving its id and list position. */
export function setPartValueAt<T extends { parts: NamePart[] }>(name: T, partId: string, value: string): T {
  const trimmed = value.trim();
  if (trimmed === '') {
    return removeNamePart(name, partId);
  }
  return {
    ...name,
    parts: name.parts.map((part) => (part.id === partId ? { ...part, value: trimmed } : part)),
  };
}

/** Changes the kind and/or value of one part, preserving its id and position. */
export function updateNamePart<T extends { parts: NamePart[] }>(
  name: T,
  partId: string,
  patch: { kind?: NamePartKind; value?: string },
): T {
  return {
    ...name,
    parts: name.parts.map((part) =>
      part.id === partId
        ? {
            ...part,
            ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
            ...(patch.value !== undefined ? { value: patch.value } : {}),
          }
        : part,
    ),
  };
}

/** Appends a part with a fresh id; positions are derived on save. */
export function addNamePart<T extends { parts: NamePart[] }>(name: T, kind: NamePartKind, value = ''): T {
  return {
    ...name,
    parts: [...name.parts, { id: crypto.randomUUID(), kind, value, position: name.parts.length }],
  };
}

/** Removes one part by id. */
export function removeNamePart<T extends { parts: NamePart[] }>(name: T, partId: string): T {
  return { ...name, parts: name.parts.filter((part) => part.id !== partId) };
}

/** The display form of a name draft: the verbatim form, else given + surname. */
export function nameDraftDisplay(name: NameDraft | NameVariantDraft | undefined): string {
  if (!name) {
    return '';
  }
  const full = partOf(name, 'full').replace(/\//g, '').trim();
  if (full !== '') {
    return full;
  }
  return [partOf(name, 'given'), partOf(name, 'surname')]
    .map((part) => part.trim())
    .filter((part) => part !== '')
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
  const full = partOf(name, 'full').replace(/\//g, '').trim();
  if (full !== '') {
    const words = full.split(/\s+/).filter(Boolean);
    return words
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }
  const parts = [partOf(name, 'given'), partOf(name, 'surname')]
    .map((part) => part.trim())
    .filter((part) => part !== '');
  if (parts.length === 0) {
    return '?';
  }
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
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
  if (
    birthYear !== undefined &&
    deathYear !== undefined &&
    birth?.component?.epoch === undefined &&
    death?.component?.epoch === undefined &&
    birth?.phrase === undefined &&
    death?.phrase === undefined
  ) {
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
    names: [defaultName !== '' ? setPartValue(name, 'full', defaultName) : name],
    namesTouched: false,
    sex: 'U',
    sexTouched: false,
    deathStatus: undefined,
    deathStatusTouched: false,
    addressTouched: false,
    birth: emptyDate(),
    birthPlace: '',
    birthTouched: false,
    death: emptyDate(),
    deathPlace: '',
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
    phrase: date?.phrase ?? '',
    kind: date?.kind ?? 'exact',
    calendar: date?.component?.calendar ?? '',
    epoch: date?.component?.epoch ?? '',
    endCalendar: date?.end?.calendar ?? '',
    endEpoch: date?.end?.epoch ?? '',
  };
}

export function fromDateDraft(draft: DateDraft, stored?: DateValue): DateValue | undefined {
  const value = dateValueFromDraft(draft);
  return value !== undefined && stored !== undefined ? rebaseDate(value, stored) : value;
}

function dateValueFromDraft(draft: DateDraft): DateValue | undefined {
  const component = componentOf(draft.year, draft.month, draft.day, draft.calendar, draft.epoch);
  const end = componentOf(draft.endYear, draft.endMonth, draft.endDay, draft.endCalendar, draft.endEpoch);
  const phrase = draft.phrase.trim() || undefined;
  const withEnd = draft.kind === 'range' || draft.kind === 'period';
  const usedEnd = withEnd ? end : undefined;
  if (!component && !usedEnd && !phrase) {
    return undefined;
  }
  return {
    kind: draft.kind,
    ...(component !== undefined ? { component } : {}),
    ...(usedEnd !== undefined ? { end: usedEnd } : {}),
    ...(phrase !== undefined ? { phrase } : {}),
  };
}

export function variantToDraft(variant: PersonName): NameVariantDraft {
  return {
    id: variant.id,
    kind: variant.kind ?? 'translation',
    type: variant.type ?? '',
    variantType: variant.variantType ?? '',
    language: variant.language ?? '',
    primary: variant.primary === true,
    parts: [...partsOfName(variant)],
    date: variant.date !== undefined ? toDateDraft(variant.date) : undefined,
    variants: (variant.variants ?? []).map(variantToDraft),
  };
}

export function nameToDraft(name: PersonName): NameDraft {
  return {
    id: name.id,
    type: name.type ?? '',
    language: name.language ?? '',
    primary: name.primary === true,
    parts: [...partsOfName(name)],
    date: name.date !== undefined ? toDateDraft(name.date) : undefined,
    variants: (name.variants ?? []).map(variantToDraft),
    callName: name.callName ?? '',
    middleName: name.middleName ?? '',
    patronymic: name.patronymic ?? '',
    marriedName: name.marriedName ?? '',
    aka: name.aka ?? '',
    hebrewName: name.hebrewName ?? '',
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
    deathStatus: person.deathStatus,
    deathStatusTouched: false,
    ...(person.addressId !== undefined ? { addressId: person.addressId } : {}),
    addressTouched: false,
    birth: toDateDraft(birth?.date),
    birthPlace: birth?.place ?? '',
    birthTouched: false,
    death: toDateDraft(death?.date),
    deathPlace: death?.place ?? '',
    deathTouched: false,
    isNew: false,
  };
}

export function personDraftMatches(draft: PersonDraft, person: PersonRecord): boolean {
  const other = personToDraft(person);
  return (
    (draft.sexTouched !== true || draft.sex === other.sex) &&
    (draft.deathStatusTouched !== true || draft.deathStatus === other.deathStatus) &&
    (draft.addressTouched !== true || draft.addressId === other.addressId) &&
    (draft.namesTouched !== true ||
      (draft.names.length === other.names.length &&
        draft.names.every((name, index) => {
          const otherName = other.names[index];
          return otherName !== undefined && nameDraftMatches(name, otherName);
        }))) &&
    (draft.birthTouched !== true ||
      (dateDraftMatches(draft.birth, factOf(person, 'BIRT')) &&
        draft.birthPlace.trim() === (factOf(person, 'BIRT')?.place ?? '').trim())) &&
    (draft.deathTouched !== true ||
      (dateDraftMatches(draft.death, factOf(person, 'DEAT')) &&
        draft.deathPlace.trim() === (factOf(person, 'DEAT')?.place ?? '').trim()))
  );
}

function nameDraftMatches(a: NameDraft, b: NameDraft): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.language === b.language &&
    a.primary === b.primary &&
    a.callName === b.callName &&
    a.middleName === b.middleName &&
    a.patronymic === b.patronymic &&
    a.marriedName === b.marriedName &&
    a.aka === b.aka &&
    a.hebrewName === b.hebrewName &&
    a.title === b.title &&
    a.shortName === b.shortName &&
    a.nameAsRecorded === b.nameAsRecorded &&
    a.givenNameUsed === b.givenNameUsed &&
    partsEqual(a.parts, b.parts) &&
    nameDateMatches(a.date, b.date) &&
    a.variants.length === b.variants.length &&
    a.variants.every((variant, index) => {
      const otherVariant = b.variants[index];
      return otherVariant !== undefined && variantDraftMatches(variant, otherVariant);
    })
  );
}

/** The name period compares as two date drafts; a missing period matches only a missing period. */
function nameDateMatches(a: DateDraft | undefined, b: DateDraft | undefined): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return dateDraftsEqual(a, b);
}

function variantDraftMatches(a: NameVariantDraft, b: NameVariantDraft): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.type === b.type &&
    a.variantType === b.variantType &&
    a.language === b.language &&
    a.primary === b.primary &&
    partsEqual(a.parts, b.parts) &&
    nameDateMatches(a.date, b.date) &&
    a.variants.length === b.variants.length &&
    a.variants.every((variant, index) => {
      const otherVariant = b.variants[index];
      return otherVariant !== undefined && variantDraftMatches(variant, otherVariant);
    })
  );
}

/** Parts compare by id, kind and value in list order; positions are derived. */
function partsEqual(a: NamePart[], b: NamePart[]): boolean {
  return (
    a.length === b.length &&
    a.every((part, index) => {
      const other = b[index];
      return other !== undefined && part.id === other.id && part.kind === other.kind && part.value === other.value;
    })
  );
}

/** True when the variant carries nothing to store (no text, no dated metadata). */
export function variantDraftEmpty(variant: NameVariantDraft): boolean {
  return (
    variant.date === undefined &&
    variant.parts.every((part) => part.value.trim() === '') &&
    variant.variants.every(variantDraftEmpty)
  );
}

/** True when the name carries nothing to store. */
export function nameDraftEmpty(name: NameDraft): boolean {
  return (
    name.date === undefined &&
    name.parts.every((part) => part.value.trim() === '') &&
    name.variants.every(variantDraftEmpty) &&
    [
      name.callName,
      name.middleName,
      name.patronymic,
      name.marriedName,
      name.aka,
      name.hebrewName,
      name.title,
      name.shortName,
      name.nameAsRecorded,
      name.givenNameUsed,
    ].every((value) => value.trim() === '')
  );
}

export function variantDraftToName(variant: NameVariantDraft, existing?: PersonName): PersonName | undefined {
  if (variantDraftEmpty(variant)) {
    return undefined;
  }
  const existingVariants = new Map((existing?.variants ?? []).map((entry) => [entry.id, entry]));
  return {
    id: variant.id,
    kind: variant.kind,
    type: variant.type.trim() || undefined,
    variantType: variant.variantType.trim() || undefined,
    language: variant.language.trim() || undefined,
    primary: variant.primary || undefined,
    parts: normalizedParts(variant.parts),
    ...flatFromParts(variant.parts),
    date: variant.date !== undefined ? fromDateDraft(variant.date, existing?.date) : undefined,
    variants: variant.variants
      .map((entry) => variantDraftToName(entry, existingVariants.get(entry.id)))
      .filter((entry): entry is PersonName => entry !== undefined),
  };
}

export function nameDraftToName(draft: NameDraft, existing?: PersonName): PersonName | undefined {
  if (nameDraftEmpty(draft)) {
    return undefined;
  }
  const existingVariants = new Map((existing?.variants ?? []).map((entry) => [entry.id, entry]));
  return {
    id: draft.id,
    type: draft.type.trim() || undefined,
    language: draft.language.trim() || undefined,
    primary: draft.primary || undefined,
    callName: draft.callName.trim() || undefined,
    middleName: draft.middleName.trim() || undefined,
    patronymic: draft.patronymic.trim() || undefined,
    marriedName: draft.marriedName.trim() || undefined,
    aka: draft.aka.trim() || undefined,
    hebrewName: draft.hebrewName.trim() || undefined,
    title: draft.title.trim() || undefined,
    shortName: draft.shortName.trim() || undefined,
    nameAsRecorded: draft.nameAsRecorded.trim() || undefined,
    givenNameUsed: draft.givenNameUsed.trim() || undefined,
    parts: normalizedParts(draft.parts),
    ...flatFromParts(draft.parts),
    date: draft.date !== undefined ? fromDateDraft(draft.date, existing?.date) : undefined,
    variants: draft.variants
      .map((variant) => variantDraftToName(variant, existingVariants.get(variant.id)))
      .filter((entry): entry is PersonName => entry !== undefined),
  };
}

/**
 * Builds the person record for a save. Every name of the draft is written
 * (empty ones are dropped); the person's other facts (residences,
 * occupations, …) are preserved from `existing`; the BIRT/DEAT facts are
 * updated in place from the draft's date/place fields — their other
 * columns (cause, ages, participants, flags, …) survive the save. Pass
 * `existing` when updating a person so the save does not clobber facts
 * edited elsewhere.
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
    const birth = factFromDraft(draft, existing, 'BIRT', draft.birth, draft.birthPlace);
    if (birth) {
      facts.push(birth);
    }
  }
  if (existing === undefined || draft.deathTouched === true) {
    for (let index = facts.length - 1; index >= 0; index -= 1) {
      if (facts[index]?.tag === 'DEAT') {
        facts.splice(index, 1);
      }
    }
    const death = factFromDraft(draft, existing, 'DEAT', draft.death, draft.deathPlace);
    if (death) {
      facts.push(death);
    }
  }
  const addressId = draft.addressTouched === true ? draft.addressId : existing?.addressId;
  const deathStatus = draft.deathStatusTouched === true ? draft.deathStatus : existing?.deathStatus;
  const sex = draft.sexTouched === true || existing === undefined ? draft.sex : existing.sex;
  return {
    id: draft.id,
    ...(addressId !== undefined ? { addressId } : {}),
    sex,
    ...(deathStatus !== undefined ? { deathStatus } : {}),
    names,
    facts,
  };
}

// ---------------------------------------------------------------------------
// Name part plumbing
// ---------------------------------------------------------------------------

/**
 * The parts of a model name. Hydrated records carry explicit parts; names
 * built by agents may only have the flat pieces — synthesize parts in
 * display order so every path lands on one representation.
 */
function partsOfName(name: PersonName): NamePart[] {
  if (name.parts) {
    return name.parts;
  }
  const pieces: Array<[NamePartKind, string | undefined]> = [
    ['prefix', name.prefix],
    ['given', name.given],
    ['nickname', name.nickname],
    ['surnamePrefix', name.surnamePrefix],
    ['surname', name.surname],
    ['suffix', name.suffix],
  ];
  const parts: NamePart[] = [];
  pieces.forEach(([kind, value]) => {
    if (value !== undefined && value !== '') {
      parts.push({ id: syntheticPartId(name.id, kind, parts.length), kind, value, position: parts.length });
    }
  });
  if (name.full !== undefined && name.full.trim() !== '') {
    parts.push({
      id: syntheticPartId(name.id, 'full', parts.length),
      kind: 'full',
      value: name.full.trim(),
      position: parts.length,
    });
  }
  return parts;
}

/**
 * A deterministic id for a part synthesized from the flat pieces: the same
 * name always synthesizes the same part ids, so draft comparisons against
 * flat-only records (agents, tests) stay stable across renders.
 */
function syntheticPartId(nameId: string, kind: NamePartKind, index: number): string {
  return `${nameId}#${kind}#${index}`;
}

/** Parts with contiguous positions (0-based, in list order); blank rows are dropped. */
function normalizedParts(parts: NamePart[]): NamePart[] {
  return parts.filter((part) => part.value.trim() !== '').map((part, index) => ({ ...part, position: index }));
}

/** The flat display pieces of a name, derived from its parts. */
function flatFromParts(
  parts: NamePart[],
): Pick<PersonName, 'full' | 'given' | 'surname' | 'surnamePrefix' | 'nickname' | 'prefix' | 'suffix'> {
  const first = (kind: NamePartKind): string | undefined => parts.find((part) => part.kind === kind)?.value;
  return {
    full: first('full'),
    given: first('given'),
    surname: first('surname'),
    surnamePrefix: first('surnamePrefix'),
    nickname: first('nickname'),
    prefix: first('prefix'),
    suffix: first('suffix'),
  };
}

function factFromDraft(
  draft: PersonDraft,
  existing: PersonRecord | undefined,
  tag: string,
  value: DateDraft,
  placeText: string,
): FactRecord | undefined {
  const stored = existing ? factOf(existing, tag) : undefined;
  if (stored === undefined) {
    // No stored fact: build a fresh one from the draft alone.
    const date = fromDateDraft(value);
    const place = placeText.trim() || undefined;
    if (!date && !place) {
      return undefined;
    }
    return { id: crypto.randomUUID(), personId: draft.id, tag, date, place };
  }
  if (dateDraftMatches(value, stored) && placeText.trim() === (stored.place ?? '').trim()) {
    // The visible fields are unchanged: keep the stored fact verbatim —
    // rebuilding it would drop what the draft cannot express (time,
    // calendar, epoch, placeId, addressId, sortDate, cause, ages,
    // participants, flags, …).
    return stored;
  }
  // Update in place: the quick editor only edits the date and the place
  // text; everything else on the fact must survive the save. A changed
  // place text invalidates the placeId link.
  const next: FactRecord = { ...stored, personId: draft.id, tag };
  const place = placeText.trim() || undefined;
  if ((stored.place ?? '') !== (place ?? '')) {
    delete next.placeId;
  }
  next.place = place;
  next.date = rebaseDate(fromDateDraft(value), stored.date);
  return next;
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
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.endYear === b.endYear &&
    a.endMonth === b.endMonth &&
    a.endDay === b.endDay &&
    a.phrase === b.phrase &&
    a.kind === b.kind &&
    a.calendar === b.calendar &&
    a.epoch === b.epoch &&
    a.endCalendar === b.endCalendar &&
    a.endEpoch === b.endEpoch
  );
}

function dateDraftMatches(draft: DateDraft, fact: FactRecord | undefined): boolean {
  return dateDraftsEqual(draft, toDateDraft(fact?.date));
}

function componentOf(
  year: string,
  month: string,
  day: string,
  calendar: string,
  epoch: string,
): DateComponent | undefined {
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
  if (y === undefined && m === undefined && d === undefined && calendar === '' && epoch === '') {
    return undefined;
  }
  return {
    ...(y !== undefined ? { year: y } : {}),
    ...(m !== undefined ? { month: m } : {}),
    ...(d !== undefined ? { day: d } : {}),
    ...(calendar !== '' ? { calendar } : {}),
    ...(epoch === 'BCE' ? { epoch } : {}),
  };
}
