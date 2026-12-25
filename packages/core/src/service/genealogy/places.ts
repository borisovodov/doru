import type { NewRecord, PlaceRecord } from '@doru/domain';
import { foldCase, normalizePlaceInput, normalizeText, stampRecordEdit } from '@doru/domain';
import { addPlaceOp, deletePlaceOp, updatePlaceOp } from '@doru/store/internal';
import { apply, applyAfterCommit, sameRecordContent, type ServiceContext } from './context';

/**
 * Finds an existing place by its display text (or raw full-place field),
 * case-insensitively. This is the agent-facing text resolution policy for
 * places; the UI attaches an existing place explicitly or creates a new one.
 */
export function findPlaceByText(ctx: ServiceContext, textInput: string): PlaceRecord | undefined {
  const text = normalizeText(textInput, 'place');
  if (text === undefined) {
    return undefined;
  }
  const needle = foldCase(text);
  const entries = ctx.repo.listPlaceTextEntries();
  const match =
    entries.find((entry) => foldCase(entry.display) === needle) ??
    entries.find((entry) => foldCase(entry.place) === needle);
  return match === undefined ? undefined : ctx.repo.getPlace(match.id);
}

export function addPlace(ctx: ServiceContext, placeInput: NewRecord<PlaceRecord>) {
  const place = normalizePlaceInput(placeInput);
  const now = Date.now();
  return apply(ctx, addPlaceOp({ ...place, createdAt: now, updatedAt: now }));
}

export function updatePlace(
  ctx: ServiceContext,
  beforeInput: NewRecord<PlaceRecord>,
  afterInput: NewRecord<PlaceRecord>,
) {
  const after = normalizePlaceInput(afterInput);
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getPlace(beforeInput.id) ?? {
      ...beforeInput,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const normalized: PlaceRecord = {
      ...after,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updatePlaceOp(current, stampRecordEdit(current, normalized, Date.now()));
  });
}

/**
 * Deletes the place, detaching the facts and marriage statuses that
 * reference it, and restores every affected link and attachment on undo.
 */
export function deletePlace(ctx: ServiceContext, place: NewRecord<PlaceRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getPlace(place.id);
    if (current === undefined) {
      return undefined;
    }
    const facts = ctx.repo.listFactsForPlace(current.id).map((fact) => {
      const after: typeof fact = { ...fact };
      delete after.placeId;
      return { before: fact, after };
    });
    const attachments = ctx.repo.listAttachmentsFor('place', current.id);
    return deletePlaceOp(current, facts, attachments);
  });
}
