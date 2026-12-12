import { applyOwnerStamps, ownerStampsMatch, restoreOwnerStamps, type FactOwnerStamp } from './fact';
import type { MutationContext, Op } from './op';

function assertPlaceExists(ctx: MutationContext, placeId: string | undefined): void {
  if (placeId !== undefined && ctx.repo.getPlace(placeId) === undefined) {
    throw new Error(`place ${placeId} no longer exists`);
  }
}

function destinationExists(ctx: MutationContext, placeId: string | undefined): boolean {
  return placeId === undefined || ctx.repo.getPlace(placeId) !== undefined;
}

/**
 * Sets only a fact's place link. The current value is captured inside the
 * operation, so a concurrent edit to another fact field is never rewritten.
 * The owner's aggregate edit instant moves with the link and is restored on
 * undo; a guarded no-op leaves both the link and the timestamp untouched.
 */
export function setFactPlaceOp(
  factId: string,
  placeId: string | undefined,
  ownerStamps: readonly FactOwnerStamp[] = [],
): Op {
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
      assertPlaceExists(ctx, placeId);
      ctx.repo.updateFactPlaceId(factId, placeId);
      applyOwnerStamps(ctx, ownerStamps, 'after');
      applied = true;
    },
    inverse(ctx) {
      if (!applied) {
        return;
      }
      if (ctx.repo.getFact(factId) === undefined) {
        throw new Error(`fact ${factId} no longer exists`);
      }
      assertPlaceExists(ctx, beforePlaceId);
      ctx.repo.updateFactPlaceId(factId, beforePlaceId);
      restoreOwnerStamps(ctx, ownerStamps);
    },
    redoSafe(ctx) {
      return (
        applied &&
        destinationExists(ctx, placeId) &&
        ctx.repo.getFact(factId)?.placeId === beforePlaceId &&
        ownerStampsMatch(ctx, ownerStamps)
      );
    },
  };
}
