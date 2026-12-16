import type {
  AttachmentsSnapshot,
  FactRecord,
  FamilyChildLink,
  FamilyPartnerLink,
  FamilyRecord,
  PersonRecord,
  NewRecord,
} from '@doru/domain';
import {
  adoptionIdentitiesForFamilies,
  adopterIdsForMarker,
  remapAdoptionFacts,
  remapAdoptionMarker,
  recordAdoptionExpectations,
  remapChildRelationsForFamilies,
  restoreAdoptionIdentities,
  sameAdopterIds,
  type AdoptionIdentity,
} from './adoption';
import { compareFamilyPartners, emptyAttachments, stampStoredRecord } from '@doru/domain';
import type { MutationContext, NestedAttachments, Op } from './op';
import {
  attachmentTargetExists,
  attachmentsMatch,
  restoreFact,
  restoreFamily,
  sameFamilyRecord,
  sameRecord,
} from './restore';

export function addFamilyOp(family: NewRecord<FamilyRecord>, redoSafe?: NonNullable<Op['redoSafe']>): Op {
  const stored = stampStoredRecord<FamilyRecord>(family);
  return {
    ...(redoSafe ? { redoSafe } : {}),
    id: crypto.randomUUID(),
    kind: 'family.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: stored.id, kind: 'created' },
    apply(ctx) {
      ctx.repo.insertFamily(stored);
    },
    inverse(ctx) {
      const live = ctx.repo.getFamily(stored.id);
      if (live !== undefined && !sameFamilyMembership(live, stored)) {
        throw undoConflict(stored.id, 'membership changed after the family was created');
      }
      ctx.repo.deleteFamily(stored.id);
    },
  };
}

export interface FamilyChildRelationEdit {
  childId: string;
  parentId: string;
  relation: string | null;
}

function familyMembersExist(ctx: MutationContext, family: NewRecord<FamilyRecord>): boolean {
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

interface ResultChildLink {
  id: string | undefined;
  childId: string;
  relations: Map<string, string | undefined>;
  beforeSource: ChildLinkView | undefined;
  appliedSource: ChildLinkView | undefined;
  liveSource: ChildLinkView | undefined;
}

function partnerLinkViews(family: NewRecord<FamilyRecord>): FamilyLinkView<PartnerLinkView> {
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

function childLinkViews(family: NewRecord<FamilyRecord>): FamilyLinkView<ChildLinkView> {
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
      parent1Relation: 'birth',
      parent2Relation: 'birth',
    })),
    explicit: false,
  };
}

function decodeChildRelations(link: ChildLinkView, order: readonly string[]): Map<string, string | undefined> {
  const relations = new Map<string, string | undefined>();
  if (order[0] !== undefined) {
    relations.set(order[0], link.parent1Relation);
  }
  if (order[1] !== undefined) {
    relations.set(order[1], link.parent2Relation);
  }
  return relations;
}

function sameRelationMaps(
  left: ReadonlyMap<string, string | undefined>,
  right: ReadonlyMap<string, string | undefined>,
): boolean {
  for (const parentId of new Set([...left.keys(), ...right.keys()])) {
    if ((left.get(parentId) ?? undefined) !== (right.get(parentId) ?? undefined)) {
      return false;
    }
  }
  return true;
}

function samePartnerOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((personId, index) => personId === right[index]);
}

function sameFamilyMembership(live: NewRecord<FamilyRecord>, expected: NewRecord<FamilyRecord>): boolean {
  const livePartners = partnerLinkViews(live);
  const expectedPartners = partnerLinkViews(expected);
  if (livePartners.links.length !== expectedPartners.links.length) {
    return false;
  }
  const livePartnerById = new Map(livePartners.links.map((link) => [link.personId, link]));
  for (const link of expectedPartners.links) {
    const current = livePartnerById.get(link.personId);
    if (current === undefined) {
      return false;
    }
    if (expectedPartners.explicit && link.id !== undefined && current.id !== link.id) {
      return false;
    }
  }
  const liveChildren = childLinkViews(live);
  const expectedChildren = childLinkViews(expected);
  if (liveChildren.links.length !== expectedChildren.links.length) {
    return false;
  }
  const liveChildById = new Map(liveChildren.links.map((link) => [link.childId, link]));
  for (const link of expectedChildren.links) {
    const current = liveChildById.get(link.childId);
    if (current === undefined) {
      return false;
    }
    if (expectedChildren.explicit && link.id !== undefined && current.id !== link.id) {
      return false;
    }
  }
  return true;
}

function undoConflict(familyId: string, reason: string): Error {
  return new Error(`Family ${familyId} cannot be undone safely: ${reason}`);
}

function familyLinkPresent(family: NewRecord<FamilyRecord>, targetType: string, targetId: string): boolean {
  if (targetType === 'family_partner') {
    return (family.partnerLinks ?? []).some((link) => link.id === targetId);
  }
  if (targetType === 'family_child') {
    return (family.childLinks ?? []).some((link) => link.id === targetId);
  }
  return false;
}

function familyLinkIdInUse(ctx: MutationContext, targetType: 'family_partner' | 'family_child', id: string): boolean {
  for (const family of ctx.repo.listFamiliesForGraph()) {
    if (targetType === 'family_partner') {
      if ((family.partnerLinks ?? []).some((link) => link.id === id)) {
        return true;
      }
    } else if ((family.childLinks ?? []).some((link) => link.id === id)) {
      return true;
    }
  }
  return false;
}

function rawSlotRelation(link: ChildLinkView, slot: 0 | 1): string | undefined {
  return slot === 0 ? link.parent1Relation : link.parent2Relation;
}

function resolveUnassignedRelation(
  child: ResultChildLink,
  slot: 0 | 1,
  beforeOrder: readonly string[],
  appliedOrder: readonly string[],
  liveOrder: readonly string[],
  conflict: (reason: string) => never,
): string | undefined {
  const beforeAvailable = child.beforeSource !== undefined && beforeOrder.length <= slot;
  const appliedAvailable = child.appliedSource !== undefined && appliedOrder.length <= slot;
  const liveAvailable = child.liveSource !== undefined && liveOrder.length <= slot;
  const beforeValue =
    beforeAvailable && child.beforeSource !== undefined ? rawSlotRelation(child.beforeSource, slot) : undefined;
  const appliedValue =
    appliedAvailable && child.appliedSource !== undefined ? rawSlotRelation(child.appliedSource, slot) : undefined;
  const liveValue =
    liveAvailable && child.liveSource !== undefined ? rawSlotRelation(child.liveSource, slot) : undefined;
  if (beforeAvailable && appliedAvailable) {
    if (beforeValue === appliedValue) {
      return liveAvailable ? liveValue : beforeValue;
    }
    if (liveAvailable && liveValue !== appliedValue && liveValue !== beforeValue) {
      conflict(`unassigned child relation slot ${slot} changed after the edit`);
    }
    return beforeValue;
  }
  if (liveAvailable) {
    return liveValue;
  }
  if (beforeAvailable) {
    return beforeValue;
  }
  if (appliedAvailable) {
    return appliedValue;
  }
  return undefined;
}

function mergedFamilyForUndo(
  ctx: MutationContext,
  before: NewRecord<FamilyRecord>,
  after: NewRecord<FamilyRecord>,
  live: NewRecord<FamilyRecord>,
): NewRecord<FamilyRecord> {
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
      if ([...resultPartners.values()].some((link) => link.id === id) || familyLinkIdInUse(ctx, 'family_partner', id)) {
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
  const partnerPersons = new Map<string, PersonRecord>();
  for (const personId of resultPartners.keys()) {
    const person = ctx.repo.getPerson(personId);
    if (person !== undefined) {
      partnerPersons.set(personId, person);
    }
  }
  const partnerLinks: FamilyPartnerLink[] = [...resultPartners.values()]
    .map((link) => ({ id: link.id ?? crypto.randomUUID(), personId: link.personId }))
    .sort((left, right) => compareFamilyPartners(left, right, partnerPersons));
  const resultPartnerOrder = partnerLinks.map((link) => link.personId);

  const beforeOrder = beforePartners.links.map((link) => link.personId);
  const appliedOrder = afterPartners.links.map((link) => link.personId);
  const liveOrder = livePartners.links.map((link) => link.personId);
  const beforeChildren = childLinkViews(before);
  const afterChildren = childLinkViews(after);
  const liveChildren = childLinkViews(live);
  const beforeChildMap = new Map(beforeChildren.links.map((link) => [link.childId, link]));
  const afterChildMap = new Map(afterChildren.links.map((link) => [link.childId, link]));
  const liveChildMap = new Map(liveChildren.links.map((link) => [link.childId, link]));
  const resultChildren = new Map<string, ResultChildLink>();
  for (const [childId, link] of liveChildMap) {
    resultChildren.set(childId, {
      id: link.id,
      childId,
      relations: decodeChildRelations(link, liveOrder),
      beforeSource: beforeChildMap.get(childId),
      appliedSource: afterChildMap.get(childId),
      liveSource: link,
    });
  }
  for (const childId of new Set([...beforeChildMap.keys(), ...afterChildMap.keys()])) {
    const previous = beforeChildMap.get(childId);
    const applied = afterChildMap.get(childId);
    const current = liveChildMap.get(childId);
    const beforeRelations =
      previous !== undefined ? decodeChildRelations(previous, beforeOrder) : new Map<string, string | undefined>();
    const appliedRelations =
      applied !== undefined ? decodeChildRelations(applied, appliedOrder) : new Map<string, string | undefined>();
    const liveRelations =
      current !== undefined ? decodeChildRelations(current, liveOrder) : new Map<string, string | undefined>();
    if (previous !== undefined && applied === undefined) {
      // Removed by this edit: restore it unless a replacement link exists.
      if (current !== undefined) {
        if (
          !beforeChildren.explicit ||
          previous.id === undefined ||
          current.id !== previous.id ||
          !sameRelationMaps(liveRelations, beforeRelations)
        ) {
          finish(`child link for ${childId} was replaced after the edit`);
        }
        continue;
      }
      if (ctx.repo.getPerson(childId) === undefined) {
        throw new Error(`person ${childId} no longer exists`);
      }
      const id = previous.id ?? crypto.randomUUID();
      if ([...resultChildren.values()].some((link) => link.id === id) || familyLinkIdInUse(ctx, 'family_child', id)) {
        finish(`child link id ${id} is already in use`);
      }
      resultChildren.set(childId, {
        id,
        childId,
        relations: beforeRelations,
        beforeSource: previous,
        appliedSource: undefined,
        liveSource: undefined,
      });
    } else if (previous === undefined && applied !== undefined) {
      // Added by this edit: remove only the exact unchanged link it created.
      if (current === undefined) {
        continue;
      }
      if (afterChildren.explicit && applied.id !== undefined && current.id !== applied.id) {
        continue;
      }
      if (afterChildren.explicit && !sameRelationMaps(liveRelations, appliedRelations)) {
        finish(`child link for ${childId} changed after the edit`);
      }
      resultChildren.delete(childId);
    } else if (previous !== undefined && applied !== undefined) {
      // Surviving link: revert only the relation changes made by this edit.
      if (current === undefined) {
        continue;
      }
      if (afterChildren.explicit && applied.id !== undefined && current.id !== applied.id) {
        continue;
      }
      const entry = resultChildren.get(childId);
      if (entry === undefined) {
        continue;
      }
      for (const parentId of new Set([...beforeRelations.keys(), ...appliedRelations.keys()])) {
        const beforeHad = beforeRelations.has(parentId);
        const appliedHad = appliedRelations.has(parentId);
        if (beforeHad && appliedHad) {
          const beforeValue = beforeRelations.get(parentId);
          const appliedValue = appliedRelations.get(parentId);
          if (beforeValue !== appliedValue && resultPartnerOrder.includes(parentId)) {
            if (liveRelations.has(parentId)) {
              const liveValue = liveRelations.get(parentId);
              if (liveValue !== appliedValue && liveValue !== beforeValue) {
                finish(`child relations for ${childId} changed after the edit`);
              }
            }
            entry.relations.set(parentId, beforeValue);
          }
        } else if (beforeHad && !appliedHad) {
          if (resultPartnerOrder.includes(parentId)) {
            entry.relations.set(parentId, beforeRelations.get(parentId));
          }
        }
      }
    }
  }

  const childLinks: FamilyChildLink[] = [...resultChildren.values()].map((child) => {
    const parent1 =
      resultPartnerOrder[0] !== undefined
        ? child.relations.get(resultPartnerOrder[0])
        : resolveUnassignedRelation(child, 0, beforeOrder, appliedOrder, liveOrder, finish);
    const parent2 =
      resultPartnerOrder[1] !== undefined
        ? child.relations.get(resultPartnerOrder[1])
        : resolveUnassignedRelation(child, 1, beforeOrder, appliedOrder, liveOrder, finish);
    return {
      id: child.id ?? crypto.randomUUID(),
      childId: child.childId,
      ...(parent1 !== undefined ? { parent1Relation: parent1 } : {}),
      ...(parent2 !== undefined ? { parent2Relation: parent2 } : {}),
    };
  });
  return {
    ...live,
    partners: partnerLinks.map((link) => link.personId),
    children: childLinks.map((link) => link.childId),
    partnerLinks,
    childLinks,
  };
}

export function updateFamilyOp(
  before: NewRecord<FamilyRecord>,
  after: NewRecord<FamilyRecord>,
  removedAttachments: NestedAttachments[] = [],
  relationEdits: readonly FamilyChildRelationEdit[] = [],
): Op {
  let adoptionIdentities: AdoptionIdentity[] = [];
  let adoptionOrderChanged = false;
  let appliedFamily: NewRecord<FamilyRecord> | undefined;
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
      const liveAfter = ctx.repo.getFamily(after.id) ?? after;
      const toPartners = partnerIds(liveAfter);
      adoptionOrderChanged = !samePartnerOrder(liveFromPartners, toPartners);
      if (adoptionOrderChanged) {
        remapAdoptionFacts(ctx, before.id, liveFromPartners, toPartners);
        recordAdoptionExpectations(ctx, adoptionIdentities);
      } else {
        adoptionIdentities = [];
      }
      ctx.repo.remapChildRelations(before.id, fromPartners, toPartners, childRelations);
      appliedFamily = ctx.repo.getFamily(after.id) ?? liveAfter;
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
      const appliedBaseline = appliedFamily ?? after;
      const liveOrder = partnerIds(live);
      const appliedOrder = partnerIds(appliedBaseline);
      const merged = mergedFamilyForUndo(ctx, before, appliedBaseline, live);
      const target: NewRecord<FamilyRecord> = {
        ...merged,
        createdAt: before.createdAt,
        updatedAt: sameFamilyRecord(live, appliedBaseline) ? before.updatedAt : live.updatedAt,
      };
      const graph = [...ctx.repo.listFamiliesForGraph().filter((entry) => entry.id !== target.id), target];
      if (familyHasCycle(target, graph)) {
        throw undoConflict(before.id, 'restoring this membership would create a parent cycle');
      }
      if (partnerIds(target).length === 0 && activeChildIds(target).length === 0) {
        throw undoConflict(before.id, 'undo would leave the family with no members');
      }
      const currentAdoptionFacts = adoptionOrderChanged ? ctx.repo.listFactsLinkedToFamily(before.id) : [];
      const newOrder = partnerIds(target);
      ctx.repo.updateFamily(target);
      if (adoptionOrderChanged) {
        const handled = new Set<string>();
        for (const identity of adoptionIdentities) {
          const fact = currentAdoptionFacts.find((entry) => entry.id === identity.factId);
          if (fact === undefined || fact.eventFamilyId !== identity.eventFamilyId) {
            continue;
          }
          const appliedMarker = identity.expectedAdoptedBy;
          const liveMarker = fact.adoptedBy;
          const adoptersMatch =
            appliedMarker === undefined || liveMarker === undefined
              ? appliedMarker === liveMarker
              : sameAdopterIds(
                  adopterIdsForMarker(appliedMarker, appliedOrder),
                  adopterIdsForMarker(liveMarker, liveOrder),
                );
          if (adoptersMatch) {
            handled.add(fact.id);
          }
        }
        if (handled.size > 0) {
          restoreAdoptionIdentities(
            ctx,
            adoptionIdentities
              .filter((identity) => handled.has(identity.factId))
              .map((identity) => ({ ...identity, guard: false })),
          );
        }
        for (const fact of currentAdoptionFacts) {
          if (handled.has(fact.id) || fact.adoptedBy === undefined || fact.eventFamilyId !== before.id) {
            continue;
          }
          const remapped = remapAdoptionMarker(fact.adoptedBy, liveOrder, newOrder);
          if (remapped !== fact.adoptedBy) {
            ctx.repo.setFactEventFamily(fact.id, {
              eventFamilyId: fact.eventFamilyId,
              adoptedBy: remapped,
              adoptionPhrase: fact.adoptionPhrase,
            });
          }
        }
      }
      for (const nested of removedAttachments) {
        if (familyLinkPresent(target, nested.targetType, nested.targetId)) {
          ctx.repo.restoreAttachments(nested.attachments);
        }
      }
    },
  };
}

export function deleteFamilyOp(
  family: NewRecord<FamilyRecord>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  nestedAttachments: NestedAttachments[] = [],
  facts: FactRecord[] = [],
  linkedFacts: FactRecord[] = [],
): Op {
  const stored = stampStoredRecord<FamilyRecord>(family);
  let baselineFamily = stored;
  let baselineFacts = facts;
  let baselineLinkedFacts = linkedFacts;
  let baselineNestedAttachments = nestedAttachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  return {
    id: crypto.randomUUID(),
    kind: 'family.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'family', targetId: stored.id, kind: 'changed' },
    snapshots: [attachments, ...nestedAttachments.map((nested) => nested.attachments)],
    apply(ctx) {
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, [stored.id]);
      recordAdoptionExpectations(ctx, adoptionIdentities);
      ctx.repo.deleteFamily(stored.id);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getFamily(stored.id);
      if (current === undefined || !sameFamilyRecord(current, baselineFamily)) {
        return false;
      }
      // New facts pointing at the family since the undo would disappear with
      // the redo and are missing from the snapshot.
      if (!attachmentsMatch(ctx, 'family', stored.id, attachments)) {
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
      for (const fact of ctx.repo.listFactsForFamily(stored.id)) {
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
      for (const fact of ctx.repo.listFactsLinkedToFamily(stored.id)) {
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
        [stored.id, stored.partnerLinks?.map((link) => link.personId) ?? stored.partners],
      ]);
      restoreFamily(ctx, stored);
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
          eventFamilyId: stored.id,
          adoptedBy: fact.adoptedBy,
          adoptionPhrase: fact.adoptionPhrase,
        });
      }
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(ctx, [stored.id], snapshotOrders);
      ctx.repo.restoreAttachments(attachments);
      for (const nested of nestedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
      baselineFamily = ctx.repo.getFamily(stored.id) ?? stored;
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

function activeChildIds(family: NewRecord<FamilyRecord>): string[] {
  return family.childLinks !== undefined ? family.childLinks.map((link) => link.childId) : family.children;
}

function partnerIds(family: NewRecord<FamilyRecord>): string[] {
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

function familyHasCycle(family: NewRecord<FamilyRecord>, graph: NewRecord<FamilyRecord>[]): boolean {
  for (const childId of activeChildIds(family)) {
    for (const parentId of partnerIds(family)) {
      if (isAncestor(childId, parentId, graph)) {
        return true;
      }
    }
  }
  return false;
}

function isAncestor(ancestorId: string, personId: string, graph: NewRecord<FamilyRecord>[]): boolean {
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
