import {
  FACT_FLAGS,
  type DateValue,
  type FactAge,
  type FactFlag,
  type FactParticipant,
  type FactRecord,
} from '@doru/core/model';
import { dateDraftsEqual, emptyDate, fromDateDraft, rebaseDate, toDateDraft, type DateDraft } from '../person/draft';

/** The event/attribute tags the form suggests; the field stays free text. */
export const EVENT_TYPES = ['BIRT', 'DEAT', 'BURI', 'MARR', 'RESI', 'OCCU', 'EMIG', 'IMMI', 'CENS', 'CHR', 'BAPM'];

/** The fact flags the form edits (Family Historian `_FLGS`). */
export { FACT_FLAGS };

/** The age roles the form offers: '' is the fact's subject, HUSB/WIFE the partners. */
export const FACT_AGE_ROLES = ['', 'HUSB', 'WIFE'] as const;

/**
 * The editable form of a fact. The text fields mirror the fact columns;
 * `place` is the free place text and `placeId` its optional stored-place
 * link. `ages`, `participants` and `flags` are edited as plain lists;
 * `primary` is the separate AGES! `_PRI` marker.
 */
export interface FactDraft {
  id: string;
  personId?: string | undefined;
  familyId?: string | undefined;
  tag: string;
  type: string;
  value: string;
  negation: boolean;
  date: DateDraft;
  sortDate: DateDraft;
  place: string;
  placeId?: string | undefined;
  /** True when the place link was explicitly picked from the place list. */
  placeIdTouched?: boolean | undefined;
  additionalPlaceIds: string[];
  addressId?: string | undefined;
  placePrefix: string;
  eventNumber: string;
  birthLength: string;
  birthWeight: string;
  cemetery: string;
  fna: boolean;
  descriptionAware: boolean;
  mapLatitude: string;
  mapLongitude: string;
  agency: string;
  religiousAffiliation: string;
  cause: string;
  sentence: string;
  quality: string;
  ages: FactAge[];
  participants: FactParticipant[];
  flags: FactFlag[];
  /** The AGES! `_PRI` marker, separate from the FH `_FLGS` flags. */
  primary: boolean;
  /** The family an event belongs to (event-level FAMC). */
  relatedFamilyId: string;
  familyLinkId?: string | undefined;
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

/** Moves the fact to another owner, clearing the other owner column. */
export function setFactOwner(draft: FactDraft, owner: FactOwnerRef): FactDraft {
  return {
    ...draft,
    personId: owner.kind === 'person' ? owner.id : undefined,
    familyId: owner.kind === 'family' ? owner.id : undefined,
  };
}

export function emptyFactDraft(owner: { personId?: string; familyId?: string }): FactDraft {
  return {
    id: crypto.randomUUID(),
    personId: owner.personId,
    familyId: owner.familyId,
    tag: '',
    type: '',
    value: '',
    negation: false,
    date: emptyDate(),
    sortDate: emptyDate(),
    place: '',
    placeIdTouched: false,
    additionalPlaceIds: [],
    placePrefix: '',
    eventNumber: '',
    birthLength: '',
    birthWeight: '',
    cemetery: '',
    fna: false,
    descriptionAware: false,
    mapLatitude: '',
    mapLongitude: '',
    agency: '',
    religiousAffiliation: '',
    cause: '',
    sentence: '',
    quality: '',
    ages: [],
    participants: [],
    flags: [],
    primary: false,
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
    tag: fact.tag,
    type: fact.type ?? '',
    value: fact.value ?? '',
    negation: fact.negation === true,
    date: toDateDraft(fact.date),
    sortDate: toDateDraft(fact.sortDate),
    place: fact.place ?? '',
    placeId: fact.placeId,
    placeIdTouched: false,
    additionalPlaceIds: [...(fact.additionalPlaceIds ?? [])],
    addressId: fact.addressId,
    placePrefix: fact.placePrefix ?? '',
    eventNumber: fact.eventNumber ?? '',
    birthLength: fact.birthLength ?? '',
    birthWeight: fact.birthWeight ?? '',
    cemetery: fact.cemetery ?? '',
    fna: fact.fna === true,
    descriptionAware: fact.descriptionAware === true,
    mapLatitude: fact.map !== undefined ? String(fact.map.latitude) : '',
    mapLongitude: fact.map !== undefined ? String(fact.map.longitude) : '',
    agency: fact.agency ?? '',
    religiousAffiliation: fact.religiousAffiliation ?? '',
    cause: fact.cause ?? '',
    sentence: fact.sentence ?? '',
    quality: fact.quality ?? '',
    ages: (fact.ages ?? []).map((age) => ({ ...age })),
    participants: (fact.participants ?? []).map((participant) => ({ ...participant })),
    flags: [...(fact.flags ?? [])],
    primary: fact.primary === true,
    relatedFamilyId: fact.familyLinks?.[0]?.familyId ?? '',
    familyLinkId: fact.familyLinks?.[0]?.id,
    adoptedBy: fact.familyLinks?.[0]?.adoptedBy ?? '',
    adoptionPhrase: fact.familyLinks?.[0]?.phrase ?? '',
  };
}

export function factDraftToRecord(draft: FactDraft, existing?: FactRecord): FactRecord {
  const date = factDateToRecord(draft, existing);
  const place = draft.place.trim() || undefined;
  // A changed place text invalidates the stored link, but a link the user
  // has just picked for the new text is kept. Typing clears the draft link
  // in PlaceField, so a stale stored link is the only case handled here.
  const storedPlaceId = existing?.placeId;
  const placeChanged = existing !== undefined && (existing.place ?? '') !== (place ?? '');
  const placeId =
    placeChanged && draft.placeIdTouched !== true && draft.placeId === storedPlaceId ? undefined : draft.placeId;
  const sortDate = factSortDateToRecord(draft, existing);
  // The form edits one identified link; keep every other link by identity.
  // If that link disappeared from the stored fact, do not recreate it: the
  // draft is stale, and unrelated links still survive.
  const existingLinks = existing?.familyLinks ?? [];
  const editedLinkId = draft.familyLinkId;
  const remainingLinks = existingLinks.filter((link) => link.id !== editedLinkId);
  const editedLinkExists =
    existing === undefined || editedLinkId === undefined || existingLinks.some((link) => link.id === editedLinkId);
  const familyLinks =
    draft.relatedFamilyId !== '' && editedLinkExists
      ? [
          {
            id: draft.familyLinkId ?? crypto.randomUUID(),
            familyId: draft.relatedFamilyId,
            ...(draft.adoptedBy !== '' ? { adoptedBy: draft.adoptedBy as 'HUSB' | 'WIFE' | 'BOTH' } : {}),
            ...(draft.adoptionPhrase.trim() !== '' ? { phrase: draft.adoptionPhrase.trim() } : {}),
            position: 0,
          },
          ...remainingLinks,
        ]
      : remainingLinks;
  return {
    id: draft.id,
    personId: draft.personId,
    familyId: draft.familyId,
    tag: draft.tag.trim() || 'EVEN',
    type: draft.type.trim() || undefined,
    value: draft.value.trim() || undefined,
    negation: draft.negation || undefined,
    date,
    sortDate,
    place,
    placeId,
    ...(draft.additionalPlaceIds.filter((id) => id !== '').length > 0
      ? { additionalPlaceIds: draft.additionalPlaceIds.filter((id) => id !== '') }
      : {}),
    addressId: draft.addressId,
    placePrefix: draft.placePrefix.trim() || undefined,
    eventNumber: draft.eventNumber.trim() || undefined,
    birthLength: draft.birthLength.trim() || undefined,
    birthWeight: draft.birthWeight.trim() || undefined,
    cemetery: draft.cemetery.trim() || undefined,
    fna: draft.fna || undefined,
    descriptionAware: draft.descriptionAware || undefined,
    ...(draft.mapLatitude.trim() !== '' && draft.mapLongitude.trim() !== ''
      ? { map: { latitude: Number(draft.mapLatitude), longitude: Number(draft.mapLongitude) } }
      : {}),
    agency: draft.agency.trim() || undefined,
    religiousAffiliation: draft.religiousAffiliation.trim() || undefined,
    cause: draft.cause.trim() || undefined,
    sentence: draft.sentence.trim() || undefined,
    quality: draft.quality.trim() || undefined,
    ages: draft.ages.length > 0 ? draft.ages : undefined,
    participants: draft.participants.length > 0 ? draft.participants : undefined,
    flags: draft.flags.length > 0 ? draft.flags : undefined,
    primary: draft.primary || undefined,
    ...(familyLinks.length > 0 ? { familyLinks } : {}),
  };
}

/**
 * The fact's date: when the visible fields are unchanged, the stored value
 * is kept verbatim; otherwise it is rebuilt with the invisible fields carried
 * over (see rebaseDate). The place and its link are handled separately.
 */
function factDateToRecord(draft: FactDraft, existing: FactRecord | undefined): DateValue | undefined {
  if (existing !== undefined && dateDraftsEqual(draft.date, toDateDraft(existing.date))) {
    return existing.date;
  }
  return rebaseDate(fromDateDraft(draft.date), existing?.date);
}

function factSortDateToRecord(draft: FactDraft, existing: FactRecord | undefined): DateValue | undefined {
  if (existing?.sortDate !== undefined && dateDraftsEqual(draft.sortDate, toDateDraft(existing.sortDate))) {
    return existing.sortDate;
  }
  return rebaseDate(fromDateDraft(draft.sortDate), existing?.sortDate);
}

/** The display label of a fact's kind: the tag, refined by the subtype. */
export function factKindLabel(draft: FactDraft): string {
  const tag = draft.tag.trim().toUpperCase();
  const subtype = draft.type.trim();
  if (tag === '' && subtype === '') {
    return '—';
  }
  return [tag, subtype].filter((part) => part !== '').join(' · ');
}
