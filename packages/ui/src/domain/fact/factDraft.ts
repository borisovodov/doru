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

/** The owner a fact belongs to: exactly one person or one family. */
export type FactOwnerRef = { kind: 'person'; id: string } | { kind: 'family'; id: string };

export function factOwnerRef(fact: Pick<FactDraft, 'personId' | 'familyId'>): FactOwnerRef | undefined {
  if (fact.personId !== undefined) {
    return { kind: 'person', id: fact.personId };
  }
  if (fact.familyId !== undefined) {
    return { kind: 'family', id: fact.familyId };
  }
  return undefined;
}

/**
 * Moves the fact to another owner, clearing the other owner column. A type
 * that is not valid for the new owner resets to that owner's default. A type
 * change drops the `NO` negation; attributes never carry one.
 */
export function setFactOwner(draft: FactDraft, owner: FactOwnerRef): FactDraft {
  const type =
    draft.type !== '' && isFactTypeForOwner(draft.type, owner.kind) ? draft.type : defaultFactTypeForOwner(owner.kind);
  const eventFamilyType = type === 'ADOP' || type === 'BIRT' || type === 'CHR';
  return {
    ...draft,
    personId: owner.kind === 'person' ? owner.id : undefined,
    familyId: owner.kind === 'family' ? owner.id : undefined,
    type,
    negation: type === draft.type && draft.negation && isEventFactType(type),
    ...(owner.kind === 'family' || !eventFamilyType ? { relatedFamilyId: '', adoptedBy: '', adoptionPhrase: '' } : {}),
  };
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
