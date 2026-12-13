import type { DateValue, FactRecord, FactType, PlaceRecord } from '@doru/domain';
import { defaultFactTypeForOwner, isEventFactType, isFactTypeForOwner } from '@doru/domain';
import { dateDraftsEqual, emptyDate, fromDateDraft, rebaseDate, toDateDraft, type DateDraft } from '../person/draft';

/** A one-click fact: a type plus whether it is a negated (`NO`) claim. */
export interface FactPreset {
  type: FactType;
  negation?: boolean | undefined;
  /** Match only a fact without a date (the date-less Alive claim). */
  dateLess?: boolean | undefined;
}

/**
 * True when the facts already carry an equivalent claim (same type, same
 * negation and, for a `dateLess` preset, no date). Presets are idempotent:
 * adding an equivalent fact does nothing.
 */
export function factPresetExists(
  facts: readonly Pick<FactRecord, 'type' | 'negation' | 'date'>[],
  preset: FactPreset,
): boolean {
  return facts.some(
    (fact) =>
      fact.type === preset.type &&
      (fact.negation === true) === (preset.negation === true) &&
      (preset.dateLess !== true || fact.date === undefined),
  );
}

/** Builds the bare fact a preset adds; dates and details stay empty. */
export function factFromPreset(
  owner: { personId?: string | undefined; familyId?: string | undefined },
  preset: FactPreset,
): FactRecord {
  return {
    id: crypto.randomUUID(),
    personId: owner.personId,
    familyId: owner.familyId,
    type: preset.type,
    ...(preset.negation === true ? { negation: true } : {}),
  };
}

/**
 * The editable form of a fact. The text fields mirror the fact columns;
 * `placeId` is the optional stored-place link. An empty `type` is the
 * placeholder state of the add form; an edited fact always has one.
 */
export interface FactDraft {
  id: string;
  personId?: string | undefined;
  familyId?: string | undefined;
  type: FactType | '';
  value: string;
  negation: boolean;
  date: DateDraft;
  placeId?: string | undefined;
  /** A place staged for creation when the fact is saved. */
  newPlace?: PlaceRecord | undefined;
  addressId?: string | undefined;
  agency: string;
  religiousAffiliation: string;
  cause: string;
  /** The family an event belongs to (event-level FAMC). */
  relatedFamilyId: string;
  adoptedBy: string;
  adoptionPhrase: string;
}

export function emptyFactDraft(owner: { personId?: string; familyId?: string }): FactDraft {
  return {
    id: crypto.randomUUID(),
    personId: owner.personId,
    familyId: owner.familyId,
    type: '',
    value: '',
    negation: false,
    date: emptyDate(),
    agency: '',
    religiousAffiliation: '',
    cause: '',
    relatedFamilyId: '',
    adoptedBy: '',
    adoptionPhrase: '',
  };
}

export function factToDraft(fact: FactRecord): FactDraft {
  return {
    id: fact.id,
    personId: fact.personId,
    familyId: fact.familyId,
    type: fact.type,
    value: fact.value ?? '',
    negation: fact.negation === true,
    date: toDateDraft(fact.date),
    placeId: fact.placeId,
    addressId: fact.addressId,
    agency: fact.agency ?? '',
    religiousAffiliation: fact.religiousAffiliation ?? '',
    cause: fact.cause ?? '',
    relatedFamilyId: fact.eventFamilyId ?? '',
    adoptedBy: fact.adoptedBy ?? '',
    adoptionPhrase: fact.adoptionPhrase ?? '',
  };
}

/**
 * Changes the fact type and drops the type-specific fields the new type
 * cannot carry: a type change resets the `NO` negation, clears the event
 * family for non-family events, and clears the adoption details outside
 * `ADOP`. Keeping the same event type preserves the negation.
 */
export function setFactType(draft: FactDraft, type: FactType): FactDraft {
  const eventFamilyType = type === 'ADOP' || type === 'BIRT' || type === 'CHR';
  return {
    ...draft,
    type,
    negation: type === draft.type && isEventFactType(type) ? draft.negation : false,
    ...(eventFamilyType ? {} : { relatedFamilyId: '' }),
    ...(type === 'ADOP' ? {} : { adoptedBy: '', adoptionPhrase: '' }),
  };
}

export function factDraftToRecord(draft: FactDraft, existing?: FactRecord): FactRecord {
  const date = factDateToRecord(draft, existing);
  const ownerKind = draft.personId !== undefined ? 'person' : 'family';
  const type =
    draft.type !== '' && (isFactTypeForOwner(draft.type, ownerKind) || (draft.negation && isEventFactType(draft.type)))
      ? draft.type
      : defaultFactTypeForOwner(ownerKind);
  const eventFamilyType = type === 'ADOP' || type === 'BIRT' || type === 'CHR';
  const relatedFamilyId = eventFamilyType && draft.relatedFamilyId !== '' ? draft.relatedFamilyId : undefined;
  return {
    id: draft.id,
    personId: draft.personId,
    familyId: draft.familyId,
    ...(relatedFamilyId !== undefined
      ? {
          eventFamilyId: relatedFamilyId,
          ...(type === 'ADOP' && draft.adoptedBy !== ''
            ? { adoptedBy: draft.adoptedBy as 'HUSB' | 'WIFE' | 'BOTH' }
            : {}),
          ...(type === 'ADOP' && draft.adoptionPhrase.trim() !== ''
            ? { adoptionPhrase: draft.adoptionPhrase.trim() }
            : {}),
        }
      : {}),
    type,
    value: draft.value.trim() || undefined,
    negation: draft.negation && isEventFactType(type) ? true : undefined,
    date,
    placeId: draft.placeId,
    addressId: draft.addressId,
    agency: draft.agency.trim() || undefined,
    religiousAffiliation: draft.religiousAffiliation.trim() || undefined,
    cause: draft.cause.trim() || undefined,
  };
}

/**
 * True when the draft matches the stored fact. A staged place always makes the
 * draft dirty, because the stored fact does not carry it yet.
 */
export function factDraftMatches(draft: FactDraft, fact: FactRecord): boolean {
  return draft.newPlace === undefined && JSON.stringify(factDraftToRecord(draft, fact)) === JSON.stringify(fact);
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`);
    return `{${entries.join(',')}}`;
  }
  if (value === undefined) {
    return 'null';
  }
  return JSON.stringify(value);
}

/**
 * Compares stored facts by value. Object key order and the persistence-only
 * date row id do not matter: a write acknowledgment must recognize the same
 * fact even when the database returns its columns in another order.
 */
export function factRecordsEqual(left: FactRecord, right: FactRecord): boolean {
  const comparable = (fact: FactRecord): unknown => {
    const { date, ...rest } = fact;
    if (date === undefined) {
      return rest;
    }
    const dateFields: Record<string, unknown> = { ...date };
    delete dateFields['id'];
    return { ...rest, date: dateFields };
  };
  return canonicalJson(comparable(left)) === canonicalJson(comparable(right));
}

/**
 * Merges a refreshed fact into a dirty draft. Fields the user changed relative
 * to the base fact keep the draft value; untouched fields take the refreshed
 * value. A field touched by an in-flight write keeps the current value until
 * that write is acknowledged, even when the refreshed fact still shows the old
 * value.
 */
export function mergeFactDraft(
  current: FactDraft,
  base: FactDraft,
  refreshed: FactDraft,
  protectedDraft?: FactDraft,
  protectedBase?: FactDraft,
): FactDraft {
  const merged: FactDraft = { ...refreshed };
  for (const key of Object.keys(current) as Array<keyof FactDraft>) {
    const touchedBySubmission =
      protectedDraft !== undefined &&
      protectedBase !== undefined &&
      JSON.stringify(protectedDraft[key]) !== JSON.stringify(protectedBase[key]);
    if (touchedBySubmission || JSON.stringify(current[key]) !== JSON.stringify(base[key])) {
      Object.assign(merged, { [key]: current[key] });
    }
  }
  return merged;
}

/**
 * The fact's date: when the visible fields are unchanged, the stored value
 * is kept verbatim; otherwise it is rebuilt with the invisible fields carried
 * over (see rebaseDate).
 */
function factDateToRecord(draft: FactDraft, existing: FactRecord | undefined): DateValue | undefined {
  if (existing !== undefined && dateDraftsEqual(draft.date, toDateDraft(existing.date))) {
    return existing.date;
  }
  return rebaseDate(fromDateDraft(draft.date), existing?.date);
}
