import type { DateValue, FactRecord, NewRecord, PlaceRecord } from '@doru/domain';
import {
  invalidError,
  normalizeDateValue,
  normalizeFactInput,
  normalizePlaceInput,
  normalizeText,
  notFoundError,
  staleError,
  stampNewRecord,
} from '@doru/domain';
import {
  addFactOp,
  addPlaceOp,
  composeOps,
  deleteFactOp,
  sameRecord,
  setFactPlaceOp,
  updateFactOp,
  type Op,
} from '@doru/store/internal';
import {
  addressDeletionOps,
  applyAfterCommit,
  assertFactAddressesAvailable,
  assertPlaceExists,
  factOwnerStamps,
  type ServiceContext,
} from './context';
import { findPlaceByText } from './places';

/** Person ids an agent selected as adopting partner(s) for an ADOP fact. */
export interface FactAdoptionBinding {
  eventFamilyId?: string | undefined;
  adopterIds: readonly string[];
}

function assertFactOwnerExists(ctx: ServiceContext, fact: FactRecord): void {
  if (fact.personId !== undefined && ctx.repo.getPerson(fact.personId) === undefined) {
    throw notFoundError('personId', `Person not found: ${fact.personId}`, { personId: fact.personId });
  }
  if (fact.familyId !== undefined && ctx.repo.getFamily(fact.familyId) === undefined) {
    throw notFoundError('familyId', `Family not found: ${fact.familyId}`, { familyId: fact.familyId });
  }
}

function withExistingEventFamily(ctx: ServiceContext, fact: FactRecord): FactRecord {
  if (fact.eventFamilyId === undefined || ctx.repo.getFamily(fact.eventFamilyId) !== undefined) {
    return fact;
  }
  const rest = { ...fact };
  delete rest.eventFamilyId;
  delete rest.adoptedBy;
  delete rest.adoptionPhrase;
  return rest;
}

function mergeFactEdit(before: FactRecord, after: FactRecord, current: FactRecord): FactRecord {
  const merged: FactRecord = { ...current };
  const keys = new Set<keyof FactRecord>([
    ...(Object.keys(before) as Array<keyof FactRecord>),
    ...(Object.keys(after) as Array<keyof FactRecord>),
  ]);
  for (const key of keys) {
    if (key === 'id') {
      continue;
    }
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) {
      continue;
    }
    if (after[key] === undefined) {
      Reflect.deleteProperty(merged, key);
    } else {
      (merged as unknown as Record<string, unknown>)[key] = after[key];
    }
  }
  return merged;
}

/**
 * Resolves agent-supplied adopter person ids against the family's current
 * partner order inside the write transaction. If a selected partner was
 * removed or reordered after the agent read the family, the marker is
 * derived from the live membership or the write is rejected, so a slot
 * marker can never silently attach to a different person.
 */
function withBoundAdopters(ctx: ServiceContext, fact: FactRecord, adoption: FactAdoptionBinding): FactRecord {
  if (fact.personId === undefined || fact.type !== 'ADOP') {
    throw invalidError('adoptedByPersonIds', 'adoptedByPersonIds is only valid for a person ADOP fact');
  }
  const requestedFamilyId =
    adoption.eventFamilyId === undefined ? undefined : normalizeText(adoption.eventFamilyId, 'eventFamilyId');
  if (fact.eventFamilyId === undefined || requestedFamilyId === undefined) {
    throw invalidError('adoptedByPersonIds', 'adoptedByPersonIds requires an eventFamilyId');
  }
  if (fact.eventFamilyId !== requestedFamilyId) {
    throw staleError(
      'eventFamilyId',
      `Event family changed from ${requestedFamilyId} to ${fact.eventFamilyId}; read the fact again before saving`,
    );
  }
  const family = ctx.repo.getFamily(requestedFamilyId);
  if (family === undefined) {
    throw notFoundError('eventFamilyId', `Family not found: ${requestedFamilyId}`, { familyId: requestedFamilyId });
  }
  const adopterIds = adoption.adopterIds;
  const partners =
    family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
  const ids = [...new Set(adopterIds)];
  if (ids.length !== adopterIds.length || ids.length === 0 || ids.length > 2) {
    throw invalidError('adoptedByPersonIds', 'adoptedByPersonIds must contain one or two distinct person ids');
  }
  const slots = ids.map((id) => partners.indexOf(id));
  if (slots.some((index) => index < 0 || index > 1)) {
    throw invalidError(
      'adoptedByPersonIds',
      `Adopter is not a current partner of family ${family.id}; read get_family again`,
    );
  }
  if (ids.length === 2) {
    if (partners.length < 2 || !slots.includes(0) || !slots.includes(1)) {
      throw invalidError(
        'adoptedByPersonIds',
        `Both adopters must be the two current partners of family ${family.id}; read get_family again`,
      );
    }
    return { ...fact, adoptedBy: 'BOTH' };
  }
  const adoptedBy = partners.length === 1 || slots[0] === 0 ? 'HUSB' : 'WIFE';
  return { ...fact, adoptedBy };
}

function assertFactReferences(
  ctx: ServiceContext,
  fact: FactRecord,
  options: { allowStaleEventFamily?: boolean; newPlaceId?: string } = {},
): FactRecord {
  assertFactOwnerExists(ctx, fact);
  if (
    fact.placeId !== undefined &&
    fact.placeId !== options.newPlaceId &&
    ctx.repo.getPlace(fact.placeId) === undefined
  ) {
    throw notFoundError('placeId', `Place not found: ${fact.placeId}`, { placeId: fact.placeId });
  }
  let result = fact;
  if (result.eventFamilyId !== undefined) {
    if (ctx.repo.getFamily(result.eventFamilyId) === undefined) {
      if (options.allowStaleEventFamily === true) {
        result = withExistingEventFamily(ctx, result);
      } else {
        throw notFoundError('eventFamilyId', `Family not found: ${result.eventFamilyId}`, {
          familyId: result.eventFamilyId,
        });
      }
    }
  }
  assertFactAddressesAvailable(ctx, [result]);
  return result;
}

function buildAddFactOp(ctx: ServiceContext, factInput: FactRecord, adoption?: FactAdoptionBinding): Op | undefined {
  let fact = normalizeFactInput(factInput);
  if (adoption !== undefined) {
    fact = withBoundAdopters(ctx, fact, adoption);
  }
  fact = assertFactReferences(ctx, fact);
  const now = Date.now();
  return addFactOp(fact, factOwnerStamps(ctx, [fact], now));
}

function buildAddFactWithPlaceOp(
  ctx: ServiceContext,
  factInput: FactRecord,
  placeInput: NewRecord<PlaceRecord>,
  adoption?: FactAdoptionBinding,
): Op | undefined {
  const place = normalizePlaceInput(placeInput);
  let fact = normalizeFactInput({ ...factInput, placeId: place.id });
  if (adoption !== undefined) {
    fact = withBoundAdopters(ctx, fact, adoption);
  }
  fact = assertFactReferences(ctx, fact, { newPlaceId: place.id });
  const now = Date.now();
  return composeOps([addPlaceOp(stampNewRecord(place, now)), addFactOp(fact, factOwnerStamps(ctx, [fact], now))]);
}

export function addFact(ctx: ServiceContext, factInput: FactRecord, adoption?: FactAdoptionBinding) {
  return applyAfterCommit(ctx, () => buildAddFactOp(ctx, factInput, adoption));
}

/** Saves a new fact together with its new place in one undo step. */
export function addFactWithPlace(
  ctx: ServiceContext,
  factInput: FactRecord,
  placeInput: NewRecord<PlaceRecord>,
  adoption?: FactAdoptionBinding,
) {
  return applyAfterCommit(ctx, () => buildAddFactWithPlaceOp(ctx, factInput, placeInput, adoption));
}

/**
 * Agent-facing fact creation with place text: resolve an existing matching
 * place or create the place together with the fact inside one write
 * transaction, so concurrent clients cannot both create the same text.
 */
export function addFactWithPlaceText(
  ctx: ServiceContext,
  factInput: FactRecord,
  placeTextInput?: string,
  adoption?: FactAdoptionBinding,
) {
  const placeText = placeTextInput === undefined ? undefined : normalizeText(placeTextInput, 'place');
  if (placeText === undefined) {
    return addFact(ctx, factInput, adoption);
  }
  return applyAfterCommit(ctx, () => {
    const existing = findPlaceByText(ctx, placeText);
    if (existing !== undefined) {
      return buildAddFactOp(ctx, { ...factInput, placeId: existing.id }, adoption);
    }
    return buildAddFactWithPlaceOp(ctx, factInput, { id: crypto.randomUUID(), place: placeText }, adoption);
  });
}

function buildUpdateFactOp(
  ctx: ServiceContext,
  beforeInput: FactRecord,
  afterInput: FactRecord,
  adoption?: FactAdoptionBinding,
): Op | undefined {
  const stored = ctx.repo.getFact(beforeInput.id) ?? beforeInput;
  const before = normalizeFactInput(beforeInput, { previous: stored });
  const after = normalizeFactInput(afterInput, { previous: stored });
  const current = withExistingEventFamily(ctx, stored);
  let merged = mergeFactEdit(before, after, stored);
  if (adoption !== undefined) {
    merged = withBoundAdopters(ctx, merged, adoption);
  }
  let nextFact = normalizeFactInput(merged, { previous: stored });
  nextFact = assertFactReferences(ctx, nextFact, { allowStaleEventFamily: true });
  if (sameRecord(current, nextFact)) {
    return undefined;
  }
  const now = Date.now();
  return composeOps([
    updateFactOp(current, nextFact, factOwnerStamps(ctx, [current, nextFact], now)),
    ...addressDeletionOps(ctx, current.addressId === nextFact.addressId ? [] : [current.addressId]),
  ]);
}

export function updateFact(
  ctx: ServiceContext,
  beforeInput: FactRecord,
  afterInput: FactRecord,
  adoption?: FactAdoptionBinding,
) {
  return applyAfterCommit(ctx, () => buildUpdateFactOp(ctx, beforeInput, afterInput, adoption));
}

function buildUpdateFactWithPlaceOp(
  ctx: ServiceContext,
  beforeInput: FactRecord,
  afterInput: FactRecord,
  placeInput: NewRecord<PlaceRecord>,
  adoption?: FactAdoptionBinding,
): Op | undefined {
  const place = normalizePlaceInput(placeInput);
  const stored = ctx.repo.getFact(beforeInput.id) ?? beforeInput;
  const before = normalizeFactInput(beforeInput, { previous: stored });
  const after = normalizeFactInput({ ...afterInput, placeId: place.id }, { previous: stored });
  const current = withExistingEventFamily(ctx, stored);
  let merged = mergeFactEdit(before, after, stored);
  if (adoption !== undefined) {
    merged = withBoundAdopters(ctx, merged, adoption);
  }
  let nextFact = normalizeFactInput(merged, { previous: stored });
  if (nextFact.placeId !== place.id) {
    nextFact = { ...nextFact, placeId: place.id };
  }
  nextFact = assertFactReferences(ctx, nextFact, { allowStaleEventFamily: true, newPlaceId: place.id });
  if (sameRecord(current, nextFact)) {
    return undefined;
  }
  const now = Date.now();
  return composeOps([
    addPlaceOp(stampNewRecord(place, now)),
    updateFactOp(current, nextFact, factOwnerStamps(ctx, [current, nextFact], now)),
    ...addressDeletionOps(ctx, current.addressId === nextFact.addressId ? [] : [current.addressId]),
  ]);
}

/**
 * Saves a fact together with a newly created place in one undo step. The
 * place is created before the fact update so the updated place_id has a
 * target, but neither row survives if the other write fails.
 */
export function updateFactWithPlace(
  ctx: ServiceContext,
  beforeInput: FactRecord,
  afterInput: FactRecord,
  placeInput: NewRecord<PlaceRecord>,
  adoption?: FactAdoptionBinding,
) {
  return applyAfterCommit(ctx, () => buildUpdateFactWithPlaceOp(ctx, beforeInput, afterInput, placeInput, adoption));
}

export interface FactUpdatePatch {
  type?: string | undefined;
  date?: DateValue | null | undefined;
  value?: string | null | undefined;
  placeId?: string | null | undefined;
  negation?: boolean | undefined;
  agency?: string | null | undefined;
  religiousAffiliation?: string | null | undefined;
  cause?: string | null | undefined;
  eventFamilyId?: string | null | undefined;
  adoptedByPersonIds?: readonly string[] | null | undefined;
  adoptionPhrase?: string | null | undefined;
}

function buildFactPatch(
  ctx: ServiceContext,
  factIdInput: string,
  patch: FactUpdatePatch,
): { current: FactRecord; next: FactRecord; binding: FactAdoptionBinding | undefined } {
  const factId = normalizeText(factIdInput, 'factId');
  if (factId === undefined) {
    throw invalidError('factId', 'A fact id is required.');
  }
  const current = ctx.repo.getFact(factId);
  if (current === undefined) {
    throw notFoundError('factId', `Fact not found: ${factId}`, { factId });
  }
  const next: FactRecord = { ...current };
  if (patch.type !== undefined) {
    const type = normalizeText(patch.type, 'type');
    if (type === undefined) {
      throw invalidError('type', 'update_fact "type" must not be empty');
    }
    next.type = type as FactRecord['type'];
  }
  if (patch.date !== undefined) {
    if (patch.date === null) {
      delete next.date;
    } else {
      next.date = normalizeDateValue(patch.date, 'date');
    }
  }
  for (const key of ['value', 'agency', 'religiousAffiliation', 'cause', 'adoptionPhrase'] as const) {
    const input = patch[key];
    if (input === undefined) {
      continue;
    }
    const value = normalizeText(input, key);
    if (value === undefined) {
      switch (key) {
        case 'value':
          delete next.value;
          break;
        case 'agency':
          delete next.agency;
          break;
        case 'religiousAffiliation':
          delete next.religiousAffiliation;
          break;
        case 'cause':
          delete next.cause;
          break;
        case 'adoptionPhrase':
          delete next.adoptionPhrase;
          break;
      }
    } else {
      next[key] = value;
    }
  }
  if (patch.placeId !== undefined) {
    if (patch.placeId === null) {
      delete next.placeId;
    } else {
      const value = normalizeText(patch.placeId, 'placeId');
      if (value === undefined) {
        delete next.placeId;
      } else {
        next.placeId = value;
      }
    }
  }
  if (patch.negation !== undefined) {
    if (patch.negation) {
      next.negation = true;
    } else {
      delete next.negation;
    }
  }
  if (patch.eventFamilyId !== undefined) {
    const value = normalizeText(patch.eventFamilyId, 'eventFamilyId');
    if (value === undefined) {
      delete next.eventFamilyId;
    } else {
      if (ctx.repo.getFamily(value) === undefined) {
        throw notFoundError('eventFamilyId', `Family not found: ${value}`, { familyId: value });
      }
      next.eventFamilyId = value;
    }
    if (
      (patch.adoptedByPersonIds === undefined || patch.adoptedByPersonIds === null) &&
      value !== current.eventFamilyId
    ) {
      delete next.adoptedBy;
      delete next.adoptionPhrase;
    }
  }
  if (patch.adoptedByPersonIds === null) {
    delete next.adoptedBy;
  }
  const binding =
    patch.adoptedByPersonIds !== undefined && patch.adoptedByPersonIds !== null
      ? {
          eventFamilyId: next.eventFamilyId,
          adopterIds: patch.adoptedByPersonIds,
        }
      : undefined;
  return { current, next, binding };
}

/** Applies an agent/tool-shaped fact patch; all validation stays in the facade. */
export function patchFact(ctx: ServiceContext, factIdInput: string, patch: FactUpdatePatch) {
  const { current, next, binding } = buildFactPatch(ctx, factIdInput, patch);
  return updateFact(ctx, current, next, binding);
}

/** Applies a fact patch and creates its new place link in one undo step. */
export function patchFactWithPlace(
  ctx: ServiceContext,
  factIdInput: string,
  patch: FactUpdatePatch,
  placeInput: NewRecord<PlaceRecord>,
) {
  const { current, next, binding } = buildFactPatch(ctx, factIdInput, patch);
  return updateFactWithPlace(ctx, current, next, placeInput, binding);
}

/**
 * Agent-facing fact patch with place text: undefined keeps the current place,
 * null or empty clears it, and text reuses an existing matching place or
 * creates a new one together with the patch in one undo step.
 */
export function patchFactWithPlaceText(
  ctx: ServiceContext,
  factIdInput: string,
  patch: FactUpdatePatch,
  placeInput: string | null | undefined,
) {
  if (placeInput === undefined) {
    return patchFact(ctx, factIdInput, patch);
  }
  if (placeInput === null) {
    return patchFact(ctx, factIdInput, { ...patch, placeId: null });
  }
  const placeText = normalizeText(placeInput, 'place');
  if (placeText === undefined) {
    return patchFact(ctx, factIdInput, { ...patch, placeId: null });
  }
  return applyAfterCommit(ctx, () => {
    const existing = findPlaceByText(ctx, placeText);
    if (existing !== undefined) {
      const { current, next, binding } = buildFactPatch(ctx, factIdInput, { ...patch, placeId: existing.id });
      return buildUpdateFactOp(ctx, current, next, binding);
    }
    const { current, next, binding } = buildFactPatch(ctx, factIdInput, patch);
    return buildUpdateFactWithPlaceOp(ctx, current, next, { id: crypto.randomUUID(), place: placeText }, binding);
  });
}

export function deleteFact(ctx: ServiceContext, fact: FactRecord) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getFact(fact.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('fact', current.id);
    const now = Date.now();
    return composeOps([
      deleteFactOp(current, attachments, factOwnerStamps(ctx, [current], now)),
      ...addressDeletionOps(ctx, [current.addressId]),
    ]);
  });
}

/**
 * Changes only one fact's place link. `expectedPlaceId` makes an unlink a
 * no-op when another writer already moved the fact elsewhere.
 */
export function setFactPlace(
  ctx: ServiceContext,
  factId: string,
  placeId: string | undefined,
  expectedPlaceId?: string,
): string | undefined {
  applyAfterCommit(ctx, () => {
    const current = ctx.repo.getFact(factId);
    if (
      current === undefined ||
      (expectedPlaceId !== undefined && current.placeId !== expectedPlaceId) ||
      current.placeId === placeId
    ) {
      return undefined;
    }
    if (placeId !== undefined) {
      assertPlaceExists(ctx, placeId);
    }
    return setFactPlaceOp(factId, placeId, factOwnerStamps(ctx, [current], Date.now()));
  });
  return ctx.repo.getFact(factId)?.placeId;
}

/** Deletes a fact by id, reporting a missing id as not-found. */
export function deleteFactById(ctx: ServiceContext, factIdInput: string) {
  const factId = normalizeText(factIdInput, 'factId');
  if (factId === undefined) {
    throw invalidError('factId', 'A fact id is required.');
  }
  const current = ctx.repo.getFact(factId);
  if (current === undefined) {
    throw notFoundError('factId', `Fact not found: ${factId}`, { factId });
  }
  return deleteFact(ctx, current);
}
