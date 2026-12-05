import type { AttachmentsSnapshot, FactRecord, FamilyRecord, PlaceRecord } from '../model/types';
import { emptyAttachments } from '../model/types';
import type { NestedAttachments, Op } from './op';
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

export function updatePlaceOp(
  before: PlaceRecord,
  after: PlaceRecord,
  removedAttachments: NestedAttachments[] = [],
): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'place.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'place', targetId: before.id, kind: 'changed' },
    snapshots: removedAttachments.map((nested) => nested.attachments),
    apply(ctx) {
      ctx.repo.updatePlace(after);
    },
    inverse(ctx) {
      ctx.repo.updatePlace(before);
      for (const nested of removedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
    },
    redoSafe(ctx) {
      const current = ctx.repo.getPlace(before.id);
      if (current === undefined || !sameRecord(current, before)) {
        return false;
      }
      const nameIds = new Set(current.names.map((name) => name.id));
      const hierarchyIds = new Set((current.hierarchy ?? []).map((link) => link.id));
      return removedAttachments.every((nested) => {
        const exists =
          nested.targetType === 'place_name'
            ? nameIds.has(nested.targetId)
            : nested.targetType === 'place_hierarchy'
              ? hierarchyIds.has(nested.targetId)
              : true;
        return !exists || attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments);
      });
    },
  };
}

/**
 * Deletes a place and detaches the facts that referenced it. The place's
 * attachments and hierarchy rows are snapshotted too; inverse restores
 * everything in one undo step.
 */
export interface PlaceConsumers {
  /** Families whose marriage-status row points at the place (FK SET NULL). */
  families?: FamilyRecord[];
  /** Places whose hierarchy row has the deleted place as its parent (FK CASCADE). */
  childPlaces?: PlaceRecord[];
}

export function deletePlaceOp(
  place: PlaceRecord,
  facts: Array<{ before: FactRecord; after: FactRecord }>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  consumers: PlaceConsumers = {},
  nestedAttachments: NestedAttachments[] = [],
): Op {
  let baselinePlace = place;
  let baselineFacts = facts;
  let baselineStatuses = new Set<string>();
  let appliedRemovals: string[] = [];
  let baselineHierarchyLinks = [
    ...(place.hierarchy ?? []),
    ...(consumers.childPlaces ?? []).flatMap((child) =>
      (child.hierarchy ?? []).filter((link) => link.parentId === place.id),
    ),
  ];
  return {
    id: crypto.randomUUID(),
    kind: 'place.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'place', targetId: place.id, kind: 'changed' },
    snapshots: [attachments, ...nestedAttachments.map((nested) => nested.attachments)],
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
      const places = ctx.repo.listPlaces();
      const liveHierarchyLinks = [
        ...(current.hierarchy ?? []),
        ...places.flatMap((entry) => (entry.hierarchy ?? []).filter((link) => link.parentId === place.id)),
      ];
      const liveHierarchy = new Set(liveHierarchyLinks.map((link) => link.id));
      const liveNames = new Set(current.names.map((name) => name.id));
      for (const nested of nestedAttachments) {
        if (nested.targetType === 'place_name' && liveNames.has(nested.targetId)) {
          if (!attachmentsMatch(ctx, 'place_name', nested.targetId, nested.attachments)) {
            return false;
          }
        }
        if (nested.targetType === 'place_hierarchy' && liveHierarchy.has(nested.targetId)) {
          if (!attachmentsMatch(ctx, 'place_hierarchy', nested.targetId, nested.attachments)) {
            return false;
          }
        }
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
      if (
        capturedStatuses.size !== currentStatuses.size ||
        [...capturedStatuses].some((id) => !currentStatuses.has(id))
      ) {
        return false;
      }
      if (
        JSON.stringify(baselineHierarchyLinks.map((link) => JSON.stringify(link)).sort()) !==
        JSON.stringify(liveHierarchyLinks.map((link) => JSON.stringify(link)).sort())
      ) {
        return false;
      }
      return true;
    },
    inverse(ctx) {
      restorePlace(ctx, place);
      // Only the hierarchy row whose parent was deleted cascades; restore it
      // by id and leave any later edits to the child place intact. A child
      // deleted by another writer cannot take the row (or its attachments).
      const skippedHierarchy = new Set<string>();
      for (const child of consumers.childPlaces ?? []) {
        if (ctx.repo.getPlace(child.id) === undefined) {
          for (const link of child.hierarchy ?? []) {
            if (link.parentId === place.id) {
              skippedHierarchy.add(link.id);
            }
          }
          continue;
        }
        for (const link of child.hierarchy ?? []) {
          if (link.parentId === place.id) {
            ctx.repo.insertPlaceHierarchy(child.id, link);
          }
        }
      }
      for (const family of consumers.families ?? []) {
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
      const restoredPlace = ctx.repo.getPlace(place.id);
      baselineHierarchyLinks =
        restoredPlace === undefined
          ? []
          : [
              ...(restoredPlace.hierarchy ?? []),
              ...ctx.repo
                .listPlaces()
                .flatMap((entry) => (entry.hierarchy ?? []).filter((link) => link.parentId === place.id)),
            ];
      ctx.repo.restoreAttachments(attachments);
      const restoredNames = new Set(ctx.repo.getPlace(place.id)?.names.map((name) => name.id) ?? []);
      const restoredHierarchy = new Set([
        ...(ctx.repo.getPlace(place.id)?.hierarchy ?? []).map((link) => link.id),
        ...ctx.repo
          .listPlaces()
          .flatMap((entry) =>
            (entry.hierarchy ?? []).filter((link) => link.parentId === place.id).map((link) => link.id),
          ),
      ]);
      for (const nested of nestedAttachments) {
        if (nested.targetType === 'place_hierarchy') {
          if (skippedHierarchy.has(nested.targetId) || !restoredHierarchy.has(nested.targetId)) {
            continue;
          }
        }
        if (nested.targetType === 'place_name' && !restoredNames.has(nested.targetId)) {
          continue;
        }
        ctx.repo.restoreAttachments(nested.attachments);
      }
      baselinePlace = ctx.repo.getPlace(place.id) ?? place;
      baselineHierarchyLinks = [
        ...(baselinePlace.hierarchy ?? []),
        ...ctx.repo
          .listPlaces()
          .flatMap((entry) => (entry.hierarchy ?? []).filter((link) => link.parentId === place.id)),
      ];
    },
  };
}
