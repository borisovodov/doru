import type { AttachmentsSnapshot, FactRecord, FamilyChildLink, FamilyPartnerLink, FamilyRecord } from '@doru/domain';
import {
  adoptionIdentitiesForFamilies,
  remapAdoptionFacts,
  recordAdoptionExpectations,
  remapChildRelationsForFamilies,
  restoreAdoptionIdentities,
  type AdoptionIdentity,
} from './adoption';
import { emptyAttachments } from '@doru/domain';
import type { MutationContext, NestedAttachments, Op } from './op';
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

export interface FamilyChildRelationEdit {
  childId: string;
  parentId: string;
  relation: string | null;
}

function familyMembersExist(ctx: MutationContext, family: FamilyRecord): boolean {
  const memberIds = new Set([
    ...partnerIds(family),
    ...(family.childLinks?.map((link) => link.childId) ?? family.children),
  ]);
  for (const personId of memberIds) {
    if (ctx.repo.getPerson(personId) === undefined) {
      return false;
    }
  }
  return true;
}

interface PartnerLinkView {
  id: string | undefined;
  personId: string;
}

interface ChildLinkView {
  id: string | undefined;
  childId: string;
  parent1Relation: string | undefined;
  parent2Relation: string | undefined;
}

interface FamilyLinkView<T> {
  links: T[];
  explicit: boolean;
}

function partnerLinkViews(family: FamilyRecord): FamilyLinkView<PartnerLinkView> {
  if (family.partnerLinks !== undefined) {
    return {
      links: family.partnerLinks.map((link) => ({ id: link.id, personId: link.personId })),
      explicit: true,
    };
  }
  return {
    links: family.partners.map((personId) => ({ id: undefined, personId })),
    explicit: false,
  };
}

function childLinkViews(family: FamilyRecord): FamilyLinkView<ChildLinkView> {
  if (family.childLinks !== undefined) {
    return {
      links: family.childLinks.map((link) => ({
        id: link.id,
        childId: link.childId,
        parent1Relation: link.parent1Relation,
        parent2Relation: link.parent2Relation,
      })),
      explicit: true,
    };
  }
  return {
    links: family.children.map((childId) => ({
      id: undefined,
      childId,
      parent1Relation: undefined,
      parent2Relation: undefined,
    })),
    explicit: false,
  };
}

function sameChildRelations(left: ChildLinkView, right: ChildLinkView): boolean {
  return left.parent1Relation === right.parent1Relation && left.parent2Relation === right.parent2Relation;
}

function undoConflict(familyId: string, reason: string): Error {
  return new Error(`Family ${familyId} cannot be undone safely: ${reason}`);
}

function familyLinkPresent(family: FamilyRecord, targetType: string, targetId: string): boolean {
  if (targetType === 'family_partner') {
    return (family.partnerLinks ?? []).some((link) => link.id === targetId);
  }
  if (targetType === 'family_child') {
    return (family.childLinks ?? []).some((link) => link.id === targetId);
  }
  return false;
}

function mergedFamilyForUndo(
  ctx: MutationContext,
  before: FamilyRecord,
  after: FamilyRecord,
  live: FamilyRecord,
): FamilyRecord {
  const finish = (reason: string): never => {
    throw undoConflict(before.id, reason);
  };

  const beforePartners = partnerLinkViews(before);
  const afterPartners = partnerLinkViews(after);
  const livePartners = partnerLinkViews(live);
  const beforePartnerMap = new Map(beforePartners.links.map((link) => [link.personId, link]));
  const afterPartnerMap = new Map(afterPartners.links.map((link) => [link.personId, link]));
  const livePartnerMap = new Map(livePartners.links.map((link) => [link.personId, link]));
  const resultPartners = new Map(livePartnerMap);
  for (const personId of new Set([...beforePartnerMap.keys(), ...afterPartnerMap.keys()])) {
    const previous = beforePartnerMap.get(personId);
    const applied = afterPartnerMap.get(personId);
    const current = livePartnerMap.get(personId);
    if (previous !== undefined && applied === undefined) {
      // Removed by this edit: restore it unless the link was replaced later.
      if (current !== undefined) {
        if (!beforePartners.explicit || previous.id === undefined || current.id !== previous.id) {
          finish(`partner link for ${personId} was replaced after the edit`);
        }
        continue;
      }
      if (ctx.repo.getPerson(personId) === undefined) {
        throw new Error(`person ${personId} no longer exists`);
      }
      const id = previous.id ?? crypto.randomUUID();
      if ([...resultPartners.values()].some((link) => link.id === id)) {
        finish(`partner link id ${id} is already in use`);
      }
      resultPartners.set(personId, { id, personId });
    } else if (previous === undefined && applied !== undefined) {
      // Added by this edit: remove only the exact link it created.
      if (current === undefined) {
        continue;
      }
      if (afterPartners.explicit && applied.id !== undefined && current.id !== applied.id) {
        continue;
      }
      resultPartners.delete(personId);
    }
  }
  const maxPartners = Math.max(2, beforePartners.links.length);
  if (resultPartners.size > maxPartners) {
    finish('restoring the removed partner would exceed the partner limit');
  }

  const beforeChildren = childLinkViews(before);
  const afterChildren = childLinkViews(after);
  const liveChildren = childLinkViews(live);
  const beforeChildMap = new Map(beforeChildren.links.map((link) => [link.childId, link]));
  const afterChildMap = new Map(afterChildren.links.map((link) => [link.childId, link]));
  const liveChildMap = new Map(liveChildren.links.map((link) => [link.childId, link]));
  const resultChildren = new Map(liveChildMap);
  for (const childId of new Set([...beforeChildMap.keys(), ...afterChildMap.keys()])) {
    const previous = beforeChildMap.get(childId);
    const applied = afterChildMap.get(childId);
    const current = liveChildMap.get(childId);
    if (previous !== undefined && applied === undefined) {
      // Removed by this edit: restore it unless a replacement link exists.
      if (current !== undefined) {
        if (
          !beforeChildren.explicit ||
          previous.id === undefined ||
          current.id !== previous.id ||
          !sameChildRelations(current, previous)
        ) {
          finish(`child link for ${childId} was replaced after the edit`);
        }
        continue;
      }
      if (ctx.repo.getPerson(childId) === undefined) {
        throw new Error(`person ${childId} no longer exists`);
      }
      const id = previous.id ?? crypto.randomUUID();
      if ([...resultChildren.values()].some((link) => link.id === id)) {
        finish(`child link id ${id} is already in use`);
      }
      resultChildren.set(childId, {
        id,
        childId,
        parent1Relation: beforeChildren.explicit ? previous.parent1Relation : undefined,
        parent2Relation: beforeChildren.explicit ? previous.parent2Relation : undefined,
      });
    } else if (previous === undefined && applied !== undefined) {
      // Added by this edit: remove only the exact unchanged link it created.
      if (current === undefined) {
        continue;
      }
      if (afterChildren.explicit && applied.id !== undefined && current.id !== applied.id) {
        continue;
      }
      if (afterChildren.explicit && !sameChildRelations(current, applied)) {
        finish(`child link for ${childId} changed after the edit`);
      }
      resultChildren.delete(childId);
    } else if (previous !== undefined && applied !== undefined) {
      // Surviving link: revert only the relation change made by this edit.
      if (current === undefined) {
        continue;
      }
      if (afterChildren.explicit && applied.id !== undefined && current.id !== applied.id) {
        continue;
      }
      const changedByEdit = beforeChildren.explicit && afterChildren.explicit && !sameChildRelations(previous, applied);
      if (!changedByEdit) {
        continue;
      }
      if (current.id === undefined || applied.id === undefined || current.id !== applied.id) {
        continue;
      }
      if (!sameChildRelations(current, applied)) {
        if (sameChildRelations(current, previous)) {
          continue;
        }
        finish(`child relations for ${childId} changed after the edit`);
      }
      resultChildren.set(childId, {
        ...current,
        parent1Relation: previous.parent1Relation,
        parent2Relation: previous.parent2Relation,
      });
    }
  }

  const partnerLinks: FamilyPartnerLink[] = [...resultPartners.values()].map((link) => ({
    id: link.id ?? crypto.randomUUID(),
    personId: link.personId,
  }));
  const childLinks: FamilyChildLink[] = [...resultChildren.values()].map((link) => ({
    id: link.id ?? crypto.randomUUID(),
    childId: link.childId,
    ...(link.parent1Relation !== undefined ? { parent1Relation: link.parent1Relation } : {}),
    ...(link.parent2Relation !== undefined ? { parent2Relation: link.parent2Relation } : {}),
  }));
  return {
    ...live,
    createdAt: before.createdAt,
    updatedAt: before.updatedAt,
    partners: partnerLinks.map((link) => link.personId),
    children: childLinks.map((link) => link.childId),
    partnerLinks,
    childLinks,
  };
}

export function updateFamilyOp(
  before: FamilyRecord,
  after: FamilyRecord,
  removedAttachments: NestedAttachments[] = [],
  relationEdits: readonly FamilyChildRelationEdit[] = [],
): Op {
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
  for (const edit of relationEdits) {
    const state = childRelations.get(edit.childId);
    if (state !== undefined && toPartners.includes(edit.parentId)) {
      state.byPerson.set(edit.parentId, edit.relation);
    }
  }
  return {
    id: crypto.randomUUID(),
    kind: 'family.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: before.id, kind: 'changed' },
    snapshots: removedAttachments.map((nested) => nested.attachments),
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
      if (!familyMembersExist(ctx, after)) {
        return false;
      }
      for (const nested of removedAttachments) {
        if (!attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments)) {
          return false;
        }
      }
      const graph = [...ctx.repo.listFamiliesForGraph().filter((entry) => entry.id !== after.id), after];
      return !familyHasCycle(after, graph);
    },
    inverse(ctx) {
      const live = ctx.repo.getFamily(before.id);
      if (live === undefined) {
        throw new Error(`Family ${before.id} no longer exists`);
      }
      const merged = mergedFamilyForUndo(ctx, before, after, live);
      const snapshotOrders = new Map([
        [before.id, before.partnerLinks?.map((link) => link.personId) ?? before.partners],
      ]);
      ctx.repo.updateFamily(merged);
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(ctx, [before.id], snapshotOrders);
      for (const nested of removedAttachments) {
        if (familyLinkPresent(merged, nested.targetType, nested.targetId)) {
          ctx.repo.restoreAttachments(nested.attachments);
        }
      }
    },
  };
}

export function deleteFamilyOp(
  family: FamilyRecord,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  nestedAttachments: NestedAttachments[] = [],
  facts: FactRecord[] = [],
  linkedFacts: FactRecord[] = [],
): Op {
  let baselineFamily = family;
  let baselineFacts = facts;
  let baselineLinkedFacts = linkedFacts;
  let baselineNestedAttachments = nestedAttachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  return {
    id: crypto.randomUUID(),
    kind: 'family.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: family.id, kind: 'changed' },
    snapshots: [attachments, ...nestedAttachments.map((nested) => nested.attachments)],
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
      for (const nested of nestedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
      baselineFamily = ctx.repo.getFamily(family.id) ?? family;
      baselineFacts = ctx.repo.listFactsForFamily(family.id);
      baselineLinkedFacts = ctx.repo.listFactsLinkedToFamily(family.id);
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
