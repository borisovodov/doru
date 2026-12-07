import type { AttachmentsSnapshot, FactRecord, FamilyRecord, PlaceRecord } from '../model/types';
import { emptyAttachments } from '../model/types';
import type { Op } from './op';
import { attachmentsMatch, restorePlace, sameRecord } from './restore';

export function addPlaceOp(place: PlaceRecord): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'place.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'place', targetId: place.id, kind: 'created' },
    apply(ctx) {
      ctx.repo.insertPlace(place);
    },
    inverse(ctx) {
      ctx.repo.deletePlace(place.id);
    },
  };
}

export function updatePlaceOp(before: PlaceRecord, after: PlaceRecord): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'place.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'place', targetId: before.id, kind: 'changed' },
    apply(ctx) {
      ctx.repo.updatePlace(after);
    },
    inverse(ctx) {
      ctx.repo.updatePlace(before);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getPlace(before.id);
      return current !== undefined && sameRecord(current, before);
    },
  };
}

/**
 * Deletes a place and detaches the facts and marriage statuses that reference
 * it. The place's attachments are snapshotted too; inverse restores everything
 * in one undo step.
 */
export function deletePlaceOp(
  place: PlaceRecord,
  facts: Array<{ before: FactRecord; after: FactRecord }>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  families: FamilyRecord[] = [],
): Op {
  let baselinePlace = place;
  let baselineFacts = facts;
  let baselineStatuses = new Set<string>();
  let appliedRemovals: string[] = [];
  return {
    id: crypto.randomUUID(),
    kind: 'place.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'place', targetId: place.id, kind: 'changed' },
    snapshots: [attachments],
    apply(ctx) {
      appliedRemovals = [];
      for (const link of facts) {
        const current = ctx.repo.getFact(link.before.id);
        if (current === undefined || current.placeId !== place.id) {
          continue;
        }
        appliedRemovals.push(link.before.id);
        ctx.repo.clearFactPlaceId(link.before.id, place.id);
      }
      ctx.repo.deletePlace(place.id);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getPlace(place.id);
      if (current === undefined || !sameRecord(current, baselinePlace)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'place', place.id, attachments)) {
        return false;
      }
      // Consumers added since the undo would be cleared by the redo and are
      // absent from the captured snapshots, so they could never come back.
      const capturedFactEntries = new Map(baselineFacts.map((link) => [link.before.id, link]));
      for (const fact of ctx.repo.listFactsForPlace(place.id)) {
        if (!capturedFactEntries.has(fact.id)) {
          return false;
        }
      }
      for (const [factId, entry] of capturedFactEntries) {
        const captured = entry.before;
        const fact = ctx.repo.getFact(factId);
        if (fact === undefined) {
          continue;
        }
        if ((fact.placeId === place.id) !== (captured.placeId === place.id)) {
          return false;
        }
      }
      const capturedStatuses = baselineStatuses;
      const currentStatuses = new Set(
        ctx.repo
          .listFamilies()
          .flatMap((family) =>
            (family.marriageStatuses ?? []).filter((status) => status.placeId === place.id).map((status) => status.id),
          ),
      );
      return (
        capturedStatuses.size === currentStatuses.size && [...capturedStatuses].every((id) => currentStatuses.has(id))
      );
    },
    inverse(ctx) {
      restorePlace(ctx, place);
      for (const family of families) {
        for (const status of family.marriageStatuses ?? []) {
          if (status.placeId === place.id) {
            ctx.repo.setFamilyMarriageStatusPlaceId(status.id, place.id);
          }
        }
      }
      for (const factId of [...appliedRemovals].reverse()) {
        // Restore only what the latest delete removed, and only when the
        // fact still has no place reference.
        const current = ctx.repo.getFact(factId);
        if (current !== undefined && current.placeId === undefined) {
          ctx.repo.setFactPlaceId(factId, place.id);
        }
      }
      // A fact moved to another place before undo keeps that reference; the
      // redo guard must follow what undo actually restored.
      baselineFacts = facts.flatMap((entry) => {
        const fact = ctx.repo.getFact(entry.before.id);
        return fact === undefined ? [] : [{ before: fact, after: entry.after }];
      });
      baselineStatuses = new Set(
        ctx.repo
          .listFamilies()
          .flatMap((family) =>
            (family.marriageStatuses ?? []).filter((status) => status.placeId === place.id).map((status) => status.id),
          ),
      );
      baselinePlace = ctx.repo.getPlace(place.id) ?? place;
      ctx.repo.restoreAttachments(attachments);
    },
  };
}
