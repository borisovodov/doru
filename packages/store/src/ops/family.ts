import type { AttachmentsSnapshot, FactRecord, FamilyRecord } from '@doru/domain';
import {
  adoptionIdentitiesForFamilies,
  remapAdoptionFacts,
  recordAdoptionExpectations,
  remapChildRelationsForFamilies,
  restoreAdoptionIdentities,
  type AdoptionIdentity,
} from './adoption';
import { emptyAttachments } from '@doru/domain';
import type { NestedAttachments, Op } from './op';
import {
  attachmentTargetExists,
  attachmentsMatch,
  restoreFact,
  restoreFamily,
  sameFamilyRecord,
  sameRecord,
} from './restore';

export function addFamilyOp(family: FamilyRecord, redoSafe?: NonNullable<Op['redoSafe']>): Op {
  return {
    ...(redoSafe ? { redoSafe } : {}),
    id: crypto.randomUUID(),
    kind: 'family.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: family.id, kind: 'created' },
    apply(ctx) {
      ctx.repo.insertFamily(family);
    },
    inverse(ctx) {
      ctx.repo.deleteFamily(family.id);
    },
  };
}

export function updateFamilyOp(
  before: FamilyRecord,
  after: FamilyRecord,
  removedLinkAttachments: FamilyLinkAttachments[] = [],
): Op {
  let baselineLinks = removedLinkAttachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  const fromPartners = partnerIds(before);
  const toPartners = partnerIds(after);
  const beforeChildren = new Map((before.childLinks ?? []).map((link) => [link.childId, link]));
  const childRelations = new Map<
    string,
    { byPerson: Map<string, string | null>; edited: [boolean, boolean]; unassignedEdits: [boolean, boolean] }
  >();
  for (const link of after.childLinks ?? []) {
    const previous = beforeChildren.get(link.childId);
    const byPerson = new Map<string, string | null>();
    if (previous !== undefined) {
      if (fromPartners[0] !== undefined) {
        byPerson.set(fromPartners[0], previous.parent1Relation ?? null);
      }
      if (fromPartners[1] !== undefined) {
        byPerson.set(fromPartners[1], previous.parent2Relation ?? null);
      }
    }
    const parent1Edited = previous === undefined || previous.parent1Relation !== link.parent1Relation;
    const parent2Edited = previous === undefined || previous.parent2Relation !== link.parent2Relation;
    if (parent1Edited && toPartners[0] !== undefined) {
      byPerson.set(toPartners[0], link.parent1Relation ?? null);
    }
    if (parent2Edited && toPartners[1] !== undefined) {
      byPerson.set(toPartners[1], link.parent2Relation ?? null);
    }
    // Bind inherited values from a previously unassigned slot to the parent
    // that now occupies it, so a later reorder keeps them with that person.
    if (
      !parent1Edited &&
      fromPartners[0] === undefined &&
      toPartners[0] !== undefined &&
      !byPerson.has(toPartners[0])
    ) {
      byPerson.set(toPartners[0], link.parent1Relation ?? null);
    }
    if (
      !parent2Edited &&
      fromPartners[1] === undefined &&
      toPartners[1] !== undefined &&
      !byPerson.has(toPartners[1])
    ) {
      byPerson.set(toPartners[1], link.parent2Relation ?? null);
    }
    const unassignedEdits: [boolean, boolean] = [
      parent1Edited && toPartners[0] === undefined,
      parent2Edited && toPartners[1] === undefined,
    ];
    childRelations.set(link.childId, {
      byPerson,
      edited: [parent1Edited, parent2Edited],
      unassignedEdits,
    });
  }
  return {
    id: crypto.randomUUID(),
    kind: 'family.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: before.id, kind: 'changed' },
    snapshots: removedLinkAttachments.map((link) => link.attachments),
    apply(ctx) {
      const liveFromPartners = partnerIds(ctx.repo.getFamily(before.id) ?? before);
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, [before.id]);
      ctx.repo.updateFamily(after);
      const toPartners = partnerIds(ctx.repo.getFamily(after.id) ?? after);
      remapAdoptionFacts(ctx, before.id, liveFromPartners, toPartners);
      ctx.repo.remapChildRelations(before.id, fromPartners, toPartners, childRelations);
      recordAdoptionExpectations(ctx, adoptionIdentities);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getFamily(before.id);
      if (current === undefined || !sameFamilyRecord(current, before)) {
        return false;
      }
      for (const link of baselineLinks) {
        if (
          attachmentTargetExists(ctx, link.targetType, link.targetId) &&
          !attachmentsMatch(ctx, link.targetType, link.targetId, link.attachments)
        ) {
          return false;
        }
      }
      const graph = [...ctx.repo.listFamiliesForGraph().filter((entry) => entry.id !== after.id), after];
      return !familyHasCycle(after, graph);
    },
    inverse(ctx) {
      const snapshotOrders = new Map([
        [before.id, before.partnerLinks?.map((link) => link.personId) ?? before.partners],
      ]);
      ctx.repo.updateFamily(before);
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(ctx, [before.id], snapshotOrders);
      for (const link of removedLinkAttachments) {
        ctx.repo.restoreAttachments(link.attachments);
      }
      baselineLinks = removedLinkAttachments
        .filter((link) => attachmentTargetExists(ctx, link.targetType, link.targetId))
        .map((link) => ({
          ...link,
          attachments: ctx.repo.listAttachmentsFor(link.targetType, link.targetId),
        }));
    },
  };
}

/**
 * The attachments of one family link row (family_partner/family_child),
 * captured before the family (and its links) is deleted.
 */
export interface FamilyLinkAttachments {
  targetType: 'family_partner' | 'family_child';
  targetId: string;
  attachments: AttachmentsSnapshot;
}

export function deleteFamilyOp(
  family: FamilyRecord,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  linkAttachments: FamilyLinkAttachments[] = [],
  nestedAttachments: NestedAttachments[] = [],
  facts: FactRecord[] = [],
  linkedFacts: FactRecord[] = [],
): Op {
  let baselineFamily = family;
  let baselineFacts = facts;
  let baselineLinkedFacts = linkedFacts;
  let baselineLinkAttachments = linkAttachments;
  let baselineNestedAttachments = nestedAttachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  return {
    id: crypto.randomUUID(),
    kind: 'family.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: family.id, kind: 'changed' },
    snapshots: [
      attachments,
      ...linkAttachments.map((link) => link.attachments),
      ...nestedAttachments.map((nested) => nested.attachments),
    ],
    apply(ctx) {
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, [family.id]);
      recordAdoptionExpectations(ctx, adoptionIdentities);
      ctx.repo.deleteFamily(family.id);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getFamily(family.id);
      if (current === undefined || !sameFamilyRecord(current, baselineFamily)) {
        return false;
      }
      // New facts pointing at the family since the undo would disappear with
      // the redo and are missing from the snapshot.
      if (!attachmentsMatch(ctx, 'family', family.id, attachments)) {
        return false;
      }
      for (const link of baselineLinkAttachments) {
        if (!attachmentsMatch(ctx, link.targetType, link.targetId, link.attachments)) {
          return false;
        }
      }
      for (const nested of baselineNestedAttachments) {
        const exists =
          nested.targetType === 'fact'
            ? ctx.repo.getFact(nested.targetId) !== undefined
            : attachmentTargetExists(ctx, nested.targetType, nested.targetId);
        if (exists && !attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments)) {
          return false;
        }
      }
      const capturedFactById = new Map(baselineFacts.map((fact) => [fact.id, fact]));
      for (const fact of ctx.repo.listFactsForFamily(family.id)) {
        const captured = capturedFactById.get(fact.id);
        if (captured === undefined || !sameRecord(captured, fact)) {
          return false;
        }
        capturedFactById.delete(fact.id);
      }
      if (capturedFactById.size > 0) {
        return false;
      }
      const capturedLinked = new Map(baselineLinkedFacts.map((fact) => [fact.id, fact]));
      for (const fact of ctx.repo.listFactsLinkedToFamily(family.id)) {
        const captured = capturedLinked.get(fact.id);
        if (captured === undefined) {
          return false;
        }
        if (captured.adoptedBy !== fact.adoptedBy || captured.adoptionPhrase !== fact.adoptionPhrase) {
          return false;
        }
        capturedLinked.delete(fact.id);
      }
      return capturedLinked.size === 0;
    },
    inverse(ctx) {
      const snapshotOrders = new Map([
        [family.id, family.partnerLinks?.map((link) => link.personId) ?? family.partners],
      ]);
      restoreFamily(ctx, family);
      for (const fact of facts) {
        restoreFact(ctx, fact);
      }
      // Facts owned by the family were re-inserted with their event family
      // above. Surviving facts may have been edited since the delete, so
      // restore the event family only when no concurrent retarget claimed it.
      const reinserted = new Set(facts.map((fact) => fact.id));
      for (const fact of linkedFacts) {
        if (reinserted.has(fact.id)) {
          continue;
        }
        const current = ctx.repo.getFact(fact.id);
        if (current === undefined || current.eventFamilyId !== undefined) {
          continue;
        }
        ctx.repo.setFactEventFamily(fact.id, {
          eventFamilyId: family.id,
          adoptedBy: fact.adoptedBy,
          adoptionPhrase: fact.adoptionPhrase,
        });
      }
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(ctx, [family.id], snapshotOrders);
      ctx.repo.restoreAttachments(attachments);
      const restoredFamily = ctx.repo.getFamily(family.id);
      const restoredLinkIds = new Set([
        ...(restoredFamily?.partnerLinks ?? []).map((link) => link.id),
        ...(restoredFamily?.childLinks ?? []).map((link) => link.id),
      ]);
      for (const link of linkAttachments) {
        if (restoredLinkIds.has(link.targetId)) {
          ctx.repo.restoreAttachments(link.attachments);
        }
      }
      for (const nested of nestedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
      baselineFamily = ctx.repo.getFamily(family.id) ?? family;
      baselineFacts = ctx.repo.listFactsForFamily(family.id);
      baselineLinkedFacts = ctx.repo.listFactsLinkedToFamily(family.id);
      const restoredLinks = new Set([
        ...(baselineFamily.partnerLinks ?? []).map((link) => link.id),
        ...(baselineFamily.childLinks ?? []).map((link) => link.id),
      ]);
      baselineLinkAttachments = linkAttachments
        .filter((link) => restoredLinks.has(link.targetId))
        .map((link) => ({
          ...link,
          attachments: ctx.repo.listAttachmentsFor(link.targetType, link.targetId),
        }));
      baselineNestedAttachments = nestedAttachments
        .filter((nested) => ctx.repo.getFact(nested.targetId) !== undefined)
        .map((nested) => ({
          ...nested,
          attachments: ctx.repo.listAttachmentsFor(nested.targetType, nested.targetId),
        }));
    },
  };
}

function activeChildIds(family: FamilyRecord): string[] {
  return family.childLinks !== undefined ? family.childLinks.map((link) => link.childId) : family.children;
}

function partnerIds(family: FamilyRecord): string[] {
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

function familyHasCycle(family: FamilyRecord, graph: FamilyRecord[]): boolean {
  for (const childId of activeChildIds(family)) {
    for (const parentId of partnerIds(family)) {
      if (isAncestor(childId, parentId, graph)) {
        return true;
      }
    }
  }
  return false;
}

function isAncestor(ancestorId: string, personId: string, graph: FamilyRecord[]): boolean {
  if (ancestorId === personId) {
    return true;
  }
  const seen = new Set<string>();
  const stack = [personId];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const family of graph) {
      if (!activeChildIds(family).includes(current)) {
        continue;
      }
      for (const parent of partnerIds(family)) {
        if (parent === ancestorId) {
          return true;
        }
        if (!seen.has(parent)) {
          seen.add(parent);
          stack.push(parent);
        }
      }
    }
  }
  return false;
}
