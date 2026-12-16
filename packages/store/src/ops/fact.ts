import type { AttachmentsSnapshot, FactRecord } from '@doru/domain';
import { emptyAttachments } from '@doru/domain';
import {
  adoptionFamilyIdsForFacts,
  adoptionIdentitiesForFamilies,
  adoptionIdentityForFact,
  capturePartnerOrders,
  remapAdoptionsForFamilies,
  recordAdoptionExpectations,
  remapChildRelationsForFamilies,
  restoreAdoptionIdentities,
  sameAdopterIds,
  unguardAdoptionFact,
  type AdoptionIdentity,
} from './adoption';
import { withRedoSafe, type MutationContext, type Op } from './op';
import { attachmentsMatch, restoreFact, sameRecord } from './restore';

/**
 * The owning record whose edit instant a fact change moves. Facts are part of
 * the person/family aggregate, but they have their own mutation path, so the
 * op carries the owner's previous and next `updatedAt` and restores it on
 * undo. A fact can change owners; both sides are stamped.
 */
export interface FactOwnerStamp {
  targetType: 'person' | 'family';
  targetId: string;
  before: number | undefined;
  after: number;
}

export function applyOwnerStamps(
  ctx: MutationContext,
  stamps: readonly FactOwnerStamp[],
  side: 'before' | 'after',
): void {
  for (const stamp of stamps) {
    if (stamp.targetType === 'person') {
      ctx.repo.setPersonUpdatedAt(stamp.targetId, stamp[side]);
    } else {
      ctx.repo.setFamilyUpdatedAt(stamp.targetId, stamp[side]);
    }
  }
}

function ownerTimestamp(ctx: MutationContext, stamp: FactOwnerStamp): number | undefined {
  return stamp.targetType === 'person'
    ? ctx.repo.getPerson(stamp.targetId)?.updatedAt
    : ctx.repo.getFamily(stamp.targetId)?.updatedAt;
}

export function ownerStampsMatch(ctx: MutationContext, stamps: readonly FactOwnerStamp[]): boolean {
  return stamps.every((stamp) => ownerTimestamp(ctx, stamp) === stamp.before);
}

/**
 * Undo restores the captured stamp only when the owner still has the edit
 * instant this operation wrote. A newer external edit stays untouched.
 */
export function restoreOwnerStamps(ctx: MutationContext, stamps: readonly FactOwnerStamp[]): void {
  for (const stamp of stamps) {
    if (ownerTimestamp(ctx, stamp) === stamp.after) {
      applyOwnerStamps(ctx, [stamp], 'before');
    }
  }
}

function identityFamilyIds(ctx: MutationContext, facts: readonly FactRecord[]): string[] {
  const ids = new Set(adoptionFamilyIdsForFacts(ctx, facts));
  for (const fact of facts) {
    if (fact.eventFamilyId !== undefined && fact.adoptedBy !== undefined) {
      ids.add(fact.eventFamilyId);
    }
  }
  return [...ids];
}

/**
 * Reverts only the fact fields changed by this operation onto the live row,
 * keeping later edits to unrelated fields made by another writer.
 */
function factWithUndoDelta(before: FactRecord, after: FactRecord, current: FactRecord): FactRecord {
  const restored: FactRecord = { ...current };
  const keys = new Set<keyof FactRecord>([
    ...(Object.keys(before) as Array<keyof FactRecord>),
    ...(Object.keys(after) as Array<keyof FactRecord>),
  ]);
  for (const key of keys) {
    if (key === 'id' || JSON.stringify(before[key]) === JSON.stringify(after[key])) {
      continue;
    }
    if (before[key] === undefined) {
      Reflect.deleteProperty(restored, key);
    } else {
      (restored as unknown as Record<string, unknown>)[key] = before[key];
    }
  }
  return restored;
}

export function addFactOp(fact: FactRecord, ownerStamps: readonly FactOwnerStamp[] = []): Op {
  let adoptionIdentities: AdoptionIdentity[] = [];
  let addedIdentity: AdoptionIdentity | undefined;
  return {
    id: crypto.randomUUID(),
    kind: 'fact.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'fact', targetId: fact.id, kind: 'created' },
    dependsOn: [fact.personId, fact.familyId].filter((id): id is string => id !== undefined),
    apply(ctx) {
      const familyIds = identityFamilyIds(ctx, [fact]);
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
      const remapIds = adoptionFamilyIdsForFacts(ctx, [fact]);
      const beforeOrders = capturePartnerOrders(ctx, remapIds);
      ctx.repo.insertFact(fact);
      applyOwnerStamps(ctx, ownerStamps, 'after');
      remapAdoptionsForFamilies(ctx, remapIds, beforeOrders);
      recordAdoptionExpectations(ctx, adoptionIdentities);
      const storedFact = ctx.repo.getFact(fact.id) ?? fact;
      if (addedIdentity === undefined) {
        addedIdentity = adoptionIdentityForFact(ctx, storedFact);
      } else {
        addedIdentity.expectedAdoptedBy = storedFact.adoptedBy;
      }
      if (addedIdentity !== undefined) {
        restoreAdoptionIdentities(ctx, [addedIdentity]);
      }
    },
    inverse(ctx) {
      const remapIds = adoptionFamilyIdsForFacts(ctx, [fact]);
      const afterOrders = capturePartnerOrders(ctx, remapIds);
      const currentIdentities = adoptionIdentitiesForFamilies(ctx, remapIds);
      ctx.repo.deleteFact(fact.id);
      restoreOwnerStamps(ctx, ownerStamps);
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      restoreAdoptionIdentities(ctx, currentIdentities);
      remapChildRelationsForFamilies(ctx, remapIds, afterOrders);
    },
    redoSafe(ctx) {
      return ctx.repo.getFact(fact.id) === undefined && ownerStampsMatch(ctx, ownerStamps);
    },
  };
}

export function updateFactOp(before: FactRecord, after: FactRecord, ownerStamps: readonly FactOwnerStamp[] = []): Op {
  let adoptionIdentities: AdoptionIdentity[] = [];
  let afterIdentity: AdoptionIdentity | undefined;
  return {
    id: crypto.randomUUID(),
    kind: 'fact.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'fact', targetId: before.id, kind: 'changed' },
    apply(ctx) {
      const familyIds = identityFamilyIds(ctx, [before, after]);
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
      const remapIds = adoptionFamilyIdsForFacts(ctx, [before, after]);
      const beforeOrders = capturePartnerOrders(ctx, remapIds);
      ctx.repo.updateFact(after);
      applyOwnerStamps(ctx, ownerStamps, 'after');
      remapAdoptionsForFamilies(ctx, remapIds, beforeOrders);
      recordAdoptionExpectations(ctx, adoptionIdentities);
      const storedAfter = ctx.repo.getFact(after.id) ?? after;
      if (afterIdentity === undefined) {
        // Capture the marker after remapping against the live family order so
        // an order change triggered by this fact edit (for example BIRT -> ADOP
        // removing a birth sort key) keeps the intended adopter.
        afterIdentity = adoptionIdentityForFact(ctx, storedAfter);
      } else {
        // On redo the replay writes the original marker, which may decode
        // differently after an external partner-order change; the cached
        // adopter identity is authoritative, not an external edit.
        afterIdentity.expectedAdoptedBy = storedAfter.adoptedBy;
      }
      if (afterIdentity !== undefined) {
        restoreAdoptionIdentities(ctx, [afterIdentity]);
      }
    },
    inverse(ctx) {
      const remapIds = adoptionFamilyIdsForFacts(ctx, [before, after]);
      const afterOrders = capturePartnerOrders(ctx, remapIds);
      const currentIdentities = adoptionIdentitiesForFamilies(ctx, remapIds);
      const currentFact = ctx.repo.getFact(before.id);
      const externalIdentity =
        currentFact !== undefined && currentFact.adoptedBy !== after.adoptedBy && currentFact.adoptedBy !== undefined
          ? adoptionIdentityForFact(ctx, currentFact)
          : undefined;
      const capturedIdentity = adoptionIdentities.find((identity) => identity.factId === before.id);
      const restoreExternal =
        externalIdentity !== undefined &&
        capturedIdentity !== undefined &&
        sameAdopterIds(externalIdentity.adopterIds, capturedIdentity.adopterIds);
      const identityToRestore = restoreExternal ? externalIdentity : undefined;
      if (identityToRestore !== undefined) {
        identityToRestore.guard = false;
      }
      ctx.repo.updateFact(factWithUndoDelta(before, after, currentFact ?? before));
      restoreOwnerStamps(ctx, ownerStamps);
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      restoreAdoptionIdentities(ctx, currentIdentities);
      if (identityToRestore !== undefined) {
        restoreAdoptionIdentities(ctx, [identityToRestore]);
      }
      remapChildRelationsForFamilies(ctx, remapIds, afterOrders);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getFact(before.id);
      return current !== undefined && sameRecord(current, before) && ownerStampsMatch(ctx, ownerStamps);
    },
  };
}

/** Deletes a fact together with its attachments; undo restores both. */
export function deleteFactOp(
  fact: FactRecord,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  ownerStamps: readonly FactOwnerStamp[] = [],
): Op {
  let baseline = fact;
  let attachmentBaseline = attachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  return withRedoSafe(
    {
      id: crypto.randomUUID(),
      kind: 'fact.delete',
      timestamp: new Date().toISOString(),
      ...(fact.personId !== undefined
        ? { change: { targetType: 'person', targetId: fact.personId, kind: 'changed' as const } }
        : fact.familyId !== undefined
          ? { change: { targetType: 'family', targetId: fact.familyId, kind: 'changed' as const } }
          : {}),
      apply(ctx) {
        const familyIds = identityFamilyIds(ctx, [fact]);
        adoptionIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
        const remapIds = adoptionFamilyIdsForFacts(ctx, [fact]);
        const beforeOrders = capturePartnerOrders(ctx, remapIds);
        ctx.repo.deleteFact(fact.id);
        applyOwnerStamps(ctx, ownerStamps, 'after');
        remapAdoptionsForFamilies(ctx, remapIds, beforeOrders);
        recordAdoptionExpectations(ctx, adoptionIdentities);
        unguardAdoptionFact(adoptionIdentities, fact.id);
      },
      inverse(ctx) {
        const remapIds = adoptionFamilyIdsForFacts(ctx, [fact]);
        const afterOrders = capturePartnerOrders(ctx, remapIds);
        const currentIdentities = adoptionIdentitiesForFamilies(ctx, remapIds);
        if (restoreFact(ctx, fact)) {
          restoreAdoptionIdentities(ctx, adoptionIdentities);
          restoreAdoptionIdentities(ctx, currentIdentities);
          remapChildRelationsForFamilies(ctx, remapIds, afterOrders);
          baseline = ctx.repo.getFact(fact.id) ?? fact;
          ctx.repo.restoreAttachments(attachments);
          attachmentBaseline = ctx.repo.listAttachmentsFor('fact', fact.id);
          restoreOwnerStamps(ctx, ownerStamps);
        }
      },
      snapshots: [attachments],
    },
    (ctx) =>
      ctx.repo.getFact(fact.id) !== undefined &&
      sameRecord(ctx.repo.getFact(fact.id), baseline) &&
      attachmentsMatch(ctx, 'fact', fact.id, attachmentBaseline) &&
      ownerStampsMatch(ctx, ownerStamps),
  );
}
