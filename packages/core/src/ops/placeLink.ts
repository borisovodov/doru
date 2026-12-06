import type { Op } from './op';

/**
 * Sets only a fact's place link. The current value is captured inside the
 * operation, so a concurrent edit to another fact field is never rewritten.
 */
export function setFactPlaceOp(factId: string, placeId: string | undefined): Op {
  let beforePlaceId: string | undefined;
  let applied = false;
  return {
    id: crypto.randomUUID(),
    kind: 'fact.place.set',
    timestamp: new Date().toISOString(),
    change: { targetType: 'fact', targetId: factId, kind: 'changed' },
    apply(ctx) {
      const current = ctx.repo.getFact(factId);
      if (current === undefined) {
        applied = false;
        return;
      }
      beforePlaceId = current.placeId;
      if (beforePlaceId === placeId) {
        applied = false;
        return;
      }
      ctx.repo.updateFactPlaceId(factId, placeId);
      applied = true;
    },
    inverse(ctx) {
      if (applied) {
        ctx.repo.updateFactPlaceId(factId, beforePlaceId);
      }
    },
    redoSafe(ctx) {
      return applied && ctx.repo.getFact(factId)?.placeId === beforePlaceId;
    },
  };
}

/**
 * Sets only one marriage status's place link, leaving the rest of the family
 * aggregate untouched.
 */
export function setFamilyMarriageStatusPlaceOp(statusId: string, placeId: string | undefined): Op {
  let beforePlaceId: string | undefined;
  let applied = false;
  return {
    id: crypto.randomUUID(),
    kind: 'family.marriageStatus.place.set',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family_marriage_status', targetId: statusId, kind: 'changed' },
    apply(ctx) {
      const family = ctx.repo
        .listFamilies()
        .find((entry) => (entry.marriageStatuses ?? []).some((status) => status.id === statusId));
      const status = family?.marriageStatuses?.find((entry) => entry.id === statusId);
      if (status === undefined) {
        applied = false;
        return;
      }
      beforePlaceId = status.placeId;
      if (beforePlaceId === placeId) {
        applied = false;
        return;
      }
      ctx.repo.updateFamilyMarriageStatusPlaceId(statusId, placeId);
      applied = true;
    },
    inverse(ctx) {
      if (applied) {
        ctx.repo.updateFamilyMarriageStatusPlaceId(statusId, beforePlaceId);
      }
    },
    redoSafe(ctx) {
      const status = ctx.repo
        .listFamilies()
        .flatMap((family) => family.marriageStatuses ?? [])
        .find((entry) => entry.id === statusId);
      return applied && status?.placeId === beforePlaceId;
    },
  };
}
