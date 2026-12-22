import type { DateValue, FactRecord, FactType, NewRecord, PlaceRecord } from '@doru/domain';
import { defaultFactTypeForOwner, isEventFactType, isFactTypeForOwner, normalizeText } from '@doru/domain';
import { dateDraftsEqual, emptyDate, fromDateDraft, rebaseDate, toDateDraft, type DateDraft } from '../person/draft';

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
  newPlace?: NewRecord<PlaceRecord> | undefined;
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

export function factDraftToRecord(draft: FactDraft, existing?: FactRecord): FactRecord {
  const date = factDateToRecord(draft, existing);
  const ownerKind = draft.personId !== undefined ? 'person' : 'family';
  const type =
    draft.type !== '' && (isFactTypeForOwner(draft.type, ownerKind) || (draft.negation && isEventFactType(draft.type)))
      ? draft.type
      : defaultFactTypeForOwner(ownerKind);
  const eventFamilyType = type === 'ADOP' || type === 'BIRT' || type === 'CHR';
  const relatedFamilyId = eventFamilyType ? normalizeText(draft.relatedFamilyId, 'relatedFamilyId') : undefined;
  const adoptionPhrase = normalizeText(draft.adoptionPhrase, 'adoptionPhrase');
  const value = normalizeText(draft.value, 'value');
  const agency = normalizeText(draft.agency, 'agency');
  const religiousAffiliation = normalizeText(draft.religiousAffiliation, 'religiousAffiliation');
  const cause = normalizeText(draft.cause, 'cause');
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
          ...(type === 'ADOP' && adoptionPhrase !== undefined ? { adoptionPhrase } : {}),
        }
      : {}),
    type,
    value,
    negation: draft.negation && isEventFactType(type) ? true : undefined,
    date,
    placeId: draft.placeId,
    addressId: draft.addressId,
    agency,
    religiousAffiliation,
    cause,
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
