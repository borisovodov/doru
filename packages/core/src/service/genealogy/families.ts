import type { FamilyChildLink, FamilyPartnerLink, FamilyRecord, NewRecord } from '@doru/domain';
import {
  FamilyPartnerLimitError,
  duplicateError,
  invalidError,
  notFoundError,
  staleError,
  stampRecordEdit,
  stampStoredRecord,
} from '@doru/domain';
import { addFamilyOp, composeOps, updateFamilyOp, type NestedAttachments, type Op } from '@doru/store/internal';
import {
  activeChildIds,
  applyAfterCommit,
  assertFamilyAcyclic,
  assertPartnerLimit,
  familyChildLinksHaveAttachments,
  familyDeletionOps,
  familyHasCycle,
  familyIsDisposable,
  familyMemberIdsOf,
  orderFamily,
  sameRecordContent,
  type ServiceContext,
} from './context';
import { normalizeFamilyInput, normalizeRelation } from '@doru/domain';

export interface FamilyChildRelationEditInput {
  childId: string;
  parentId: string;
  relation: string | null;
}

interface FamilyPartnerRemoval {
  personId: string;
  linkId: string;
}

interface FamilyChildRemoval {
  childId: string;
  linkId: string;
}

export interface FamilyMembershipEdit {
  removePartners?: readonly FamilyPartnerRemoval[] | undefined;
  removeChildren?: readonly FamilyChildRemoval[] | undefined;
  childRelations?: readonly FamilyChildRelationEditInput[] | undefined;
}

/**
 * Validates the final family result: normalized structure, existing members,
 * partner limit and acyclicity. Used inside every write transaction.
 */
function validateFamilyRecord(ctx: ServiceContext, family: NewRecord<FamilyRecord>): NewRecord<FamilyRecord> {
  const normalized = normalizeFamilyInput(family);
  const members = familyMemberIdsOf(normalized);
  for (const personId of members) {
    if (ctx.repo.getPerson(personId) === undefined) {
      throw notFoundError('personId', `Person not found: ${personId}`, { personId });
    }
  }
  assertPartnerLimit(normalized);
  const asStored: FamilyRecord = {
    ...normalized,
    partners: normalized.partners,
    children: normalized.children,
    createdAt: 0,
    updatedAt: 0,
  };
  assertFamilyAcyclic(ctx, asStored);
  return normalized;
}

export function spouseFamily(ctx: ServiceContext, anchorId: string, relativeId: string): FamilyRecord | undefined {
  return ctx.repo
    .listFamiliesForPerson(anchorId)
    .find((family) => family.partners.includes(anchorId) && family.partners.includes(relativeId));
}

export function assertSpousePairAvailable(ctx: ServiceContext, anchorId: string, relativeId: string): void {
  const existing = spouseFamily(ctx, anchorId, relativeId);
  if (existing !== undefined) {
    throw duplicateError(
      'partners',
      `Persons ${anchorId} and ${relativeId} are already partners in family ${existing.id}`,
    );
  }
}

export function addFamilyRecord(
  ctx: ServiceContext,
  input: unknown,
  options: {
    precheck?: (() => void) | undefined;
    redoGuard?: ((ctx: { repo: ServiceContext['repo'] }) => boolean) | undefined;
  } = {},
): ReturnType<typeof applyAfterCommit> {
  const normalized = normalizeFamilyInput(input);
  return applyAfterCommit(ctx, () => {
    options.precheck?.();
    const validated = validateFamilyRecord(ctx, normalized);
    const now = Date.now();
    const stamped: NewRecord<FamilyRecord> = {
      ...validated,
      createdAt: now,
      updatedAt: now,
    };
    return addFamilyOp(stamped, (ctx2) => {
      for (const personId of familyMemberIdsOf(stamped)) {
        if (ctx2.repo.getPerson(personId) === undefined) {
          return false;
        }
      }
      if (options.redoGuard !== undefined && !options.redoGuard({ repo: ctx2.repo })) {
        return false;
      }
      const graph = [
        ...ctx2.repo.listFamiliesForGraph().filter((entry) => entry.id !== stamped.id),
        stamped as FamilyRecord,
      ];
      return !familyHasCycle(stamped as FamilyRecord, graph);
    });
  });
}

export function addFamily(ctx: ServiceContext, family: NewRecord<FamilyRecord>) {
  return addFamilyRecord(ctx, family);
}

export function updateFamily(
  ctx: ServiceContext,
  beforeInput: NewRecord<FamilyRecord>,
  afterInput: NewRecord<FamilyRecord>,
) {
  const before = normalizeFamilyInput(beforeInput);
  const after = normalizeFamilyInput(afterInput);
  return applyAfterCommit(ctx, () => {
    const stored = ctx.repo.getFamily(before.id);
    const current = stored ?? orderFamily(ctx, stampStoredRecord<FamilyRecord>(before));
    // A caller that edits the flat partner/child lists while carrying the
    // old link rows unchanged means the flat list wins; rebuild the explicit
    // links so their metadata survives and concurrent additions are kept.
    const candidate: FamilyRecord = {
      ...after,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (
      after.partnerLinks !== undefined &&
      JSON.stringify(after.partnerLinks) === JSON.stringify(before.partnerLinks) &&
      JSON.stringify(after.partners) !== JSON.stringify(before.partners)
    ) {
      const links: FamilyPartnerLink[] =
        current.partnerLinks ?? current.partners.map((personId) => ({ id: crypto.randomUUID(), personId }));
      const kept: FamilyPartnerLink[] = [];
      for (const personId of after.partners) {
        const existing = links.find((link) => link.personId === personId);
        if (existing !== undefined) {
          kept.push(existing);
        } else if (!before.partners.includes(personId)) {
          kept.push({ id: crypto.randomUUID(), personId });
        }
      }
      for (const link of links) {
        if (!before.partners.includes(link.personId) && !after.partners.includes(link.personId)) {
          kept.push(link);
        }
      }
      candidate.partnerLinks = kept;
      candidate.partners = kept.map((link) => link.personId);
    }
    if (
      after.childLinks !== undefined &&
      JSON.stringify(after.childLinks) === JSON.stringify(before.childLinks) &&
      JSON.stringify(after.children) !== JSON.stringify(before.children)
    ) {
      const links: FamilyChildLink[] =
        current.childLinks ??
        current.children.map((childId) => ({
          id: crypto.randomUUID(),
          childId,
          parent1Relation: 'birth',
          parent2Relation: 'birth',
        }));
      const kept: FamilyChildLink[] = [];
      for (const childId of after.children) {
        const existing = links.find((link) => link.childId === childId);
        if (existing !== undefined) {
          kept.push(existing);
        } else if (!before.children.includes(childId)) {
          kept.push({
            id: crypto.randomUUID(),
            childId,
            parent1Relation: 'birth',
            parent2Relation: 'birth',
          });
        }
      }
      for (const link of links) {
        const concurrent = !before.children.includes(link.childId) && !after.children.includes(link.childId);
        if (concurrent && !kept.some((entry) => entry.childId === link.childId)) {
          kept.push(link);
        }
      }
      candidate.childLinks = kept;
      candidate.children = kept.map((link) => link.childId);
    }
    // Preserve links another writer added even when the draft did not touch
    // the flat lists (for example, a metadata-only family edit).
    if (
      before.partnerLinks !== undefined &&
      after.partnerLinks !== undefined &&
      JSON.stringify(before.partnerLinks) === JSON.stringify(after.partnerLinks)
    ) {
      const knownPartnerIds = new Set([
        ...before.partnerLinks.map((link) => link.id),
        ...(candidate.partnerLinks ?? []).map((link) => link.id),
      ]);
      const extraPartners = (current.partnerLinks ?? []).filter((link) => !knownPartnerIds.has(link.id));
      if (extraPartners.length > 0) {
        const partnerLinks = [...(candidate.partnerLinks ?? []), ...extraPartners];
        candidate.partnerLinks = partnerLinks;
        candidate.partners = partnerLinks.map((link) => link.personId);
      }
    }
    if (
      before.childLinks !== undefined &&
      after.childLinks !== undefined &&
      JSON.stringify(before.childLinks) === JSON.stringify(after.childLinks)
    ) {
      const knownChildIds = new Set([
        ...before.childLinks.map((link) => link.id),
        ...(candidate.childLinks ?? []).map((link) => link.id),
      ]);
      const extraChildren = (current.childLinks ?? []).filter((link) => !knownChildIds.has(link.id));
      if (extraChildren.length > 0) {
        const childLinks = [...(candidate.childLinks ?? []), ...extraChildren];
        candidate.childLinks = childLinks;
        candidate.children = childLinks.map((link) => link.childId);
      }
    }
    return familyEditOp(ctx, current, candidate);
  });
}

/**
 * Applies targeted family membership and child-relation edits to the live
 * family inside one transaction, preserving concurrent additions and
 * identifying parents by their person id rather than by derived slot.
 */
export function updateFamilyMembers(ctx: ServiceContext, familyId: string, edit: FamilyMembershipEdit) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getFamily(familyId);
    if (current === undefined) {
      throw notFoundError('familyId', `Family not found: ${familyId}`, { familyId });
    }
    const removePartnerRefs = edit.removePartners ?? [];
    const removeChildRefs = edit.removeChildren ?? [];
    const childRelations = edit.childRelations ?? [];
    if (removePartnerRefs.length === 0 && removeChildRefs.length === 0 && childRelations.length === 0) {
      throw invalidError(
        'update_family',
        'update_family requires "removePartners", "removeChildren" or "childRelations"',
      );
    }
    const removePartners = new Set<string>();
    for (const entry of removePartnerRefs) {
      if (removePartners.has(entry.personId)) {
        throw duplicateError('removePartners', `Duplicate person id in removePartners: ${entry.personId}`);
      }
      const link = current.partnerLinks?.find((link) => link.personId === entry.personId);
      if (!current.partners.includes(entry.personId) || link === undefined) {
        throw invalidError('removePartners', `Person ${entry.personId} is not a partner in family ${current.id}`);
      }
      if (link.id !== entry.linkId) {
        throw staleError(
          'removePartners',
          `Partner link for ${entry.personId} in family ${current.id} changed; read get_family again`,
        );
      }
      removePartners.add(entry.personId);
    }
    const removeChildren = new Set<string>();
    for (const entry of removeChildRefs) {
      if (removeChildren.has(entry.childId)) {
        throw duplicateError('removeChildren', `Duplicate person id in removeChildren: ${entry.childId}`);
      }
      const link = current.childLinks?.find((link) => link.childId === entry.childId);
      if (!current.children.includes(entry.childId) || link === undefined) {
        throw invalidError('removeChildren', `Person ${entry.childId} is not a child in family ${current.id}`);
      }
      if (link.id !== entry.linkId) {
        throw staleError(
          'removeChildren',
          `Child link for ${entry.childId} in family ${current.id} changed; read get_family again`,
        );
      }
      removeChildren.add(entry.childId);
    }
    const partners = current.partners.filter((id) => !removePartners.has(id));
    const storedParents = partners.slice(0, 2);
    const relationByParent = new Map<string, Map<string, string | null>>();
    for (const entry of childRelations) {
      if (!current.children.includes(entry.childId)) {
        throw invalidError('removeChildren', `Person ${entry.childId} is not a child in family ${current.id}`);
      }
      if (removeChildren.has(entry.childId)) {
        throw invalidError('childRelations', `Child ${entry.childId} cannot be updated and removed in the same call`);
      }
      if (!current.partners.includes(entry.parentId)) {
        throw invalidError('childRelations', `Person ${entry.parentId} is not a partner in family ${current.id}`);
      }
      if (removePartners.has(entry.parentId)) {
        throw invalidError(
          'childRelations',
          `Child ${entry.childId} relation to removed partner ${entry.parentId} cannot be updated in the same call`,
        );
      }
      if (!storedParents.includes(entry.parentId)) {
        throw invalidError(
          'childRelations',
          `Person ${entry.parentId} does not occupy a stored parent slot in family ${current.id}`,
        );
      }
      const relation = entry.relation === null ? null : (normalizeRelation(entry.relation, 'relation') ?? null);
      const byParent = relationByParent.get(entry.childId) ?? new Map<string, string | null>();
      if (byParent.has(entry.parentId)) {
        throw duplicateError(
          'childRelations',
          `Duplicate child relation for child ${entry.childId} and parent ${entry.parentId}`,
        );
      }
      byParent.set(entry.parentId, relation);
      relationByParent.set(entry.childId, byParent);
    }
    const children = current.children.filter((id) => !removeChildren.has(id));
    if (partners.length === 0 && children.length === 0) {
      throw invalidError('update_family', 'update_family cannot leave a family with no partners or children');
    }
    const partnerLinks = current.partnerLinks?.filter((link) => !removePartners.has(link.personId));
    const beforeLinks = new Map((current.childLinks ?? []).map((link) => [link.childId, link]));
    let childLinks: FamilyChildLink[] | undefined;
    if (current.childLinks !== undefined) {
      childLinks = children.map((childId) =>
        remappedChildLink(current, beforeLinks.get(childId), childId, partners, relationByParent.get(childId)),
      );
    } else if (childRelations.length > 0) {
      childLinks = children.map((childId) =>
        remappedChildLink(current, undefined, childId, partners, relationByParent.get(childId)),
      );
    }
    const candidate: FamilyRecord = {
      ...current,
      partners,
      children,
      ...(partnerLinks !== undefined ? { partnerLinks } : {}),
      ...(childLinks !== undefined ? { childLinks } : {}),
    };
    const relationEdits = childRelations.map((entry) => ({
      childId: entry.childId,
      parentId: entry.parentId,
      relation: entry.relation === null ? null : (normalizeRelation(entry.relation, 'relation') ?? null),
    }));
    return familyEditOp(ctx, current, candidate, relationEdits);
  });
}

function remappedChildLink(
  current: FamilyRecord,
  previous: FamilyChildLink | undefined,
  childId: string,
  partners: readonly string[],
  relationUpdates: ReadonlyMap<string, string | null> | undefined,
): FamilyChildLink {
  const relationFor = (partnerId: string): string | undefined => {
    const oldSlot = current.partners.indexOf(partnerId);
    const original = oldSlot === 0 ? previous?.parent1Relation : oldSlot === 1 ? previous?.parent2Relation : undefined;
    const update = relationUpdates?.get(partnerId);
    if (update !== undefined) {
      return update === null ? undefined : update;
    }
    return original;
  };
  const parent1Relation =
    partners[0] !== undefined
      ? relationFor(partners[0])
      : current.partners[0] === undefined
        ? previous?.parent1Relation
        : undefined;
  const parent2Relation =
    partners[1] !== undefined
      ? relationFor(partners[1])
      : current.partners[1] === undefined
        ? previous?.parent2Relation
        : undefined;
  return {
    id: previous?.id ?? crypto.randomUUID(),
    childId,
    ...(parent1Relation !== undefined ? { parent1Relation } : {}),
    ...(parent2Relation !== undefined ? { parent2Relation } : {}),
  };
}

function removedFamilyLinkAttachments(
  ctx: ServiceContext,
  before: FamilyRecord,
  after: FamilyRecord,
): NestedAttachments[] {
  const removed: NestedAttachments[] = [];
  const afterPartnerLinks = new Set((after.partnerLinks ?? []).map((link) => link.id));
  for (const link of before.partnerLinks ?? []) {
    if (!afterPartnerLinks.has(link.id)) {
      removed.push({
        targetType: 'family_partner',
        targetId: link.id,
        attachments: ctx.repo.listAttachmentsFor('family_partner', link.id),
      });
    }
  }
  const afterChildLinks = new Set((after.childLinks ?? []).map((link) => link.id));
  for (const link of before.childLinks ?? []) {
    if (!afterChildLinks.has(link.id)) {
      removed.push({
        targetType: 'family_child',
        targetId: link.id,
        attachments: ctx.repo.listAttachmentsFor('family_child', link.id),
      });
    }
  }
  return removed;
}

export function familyEditOp(
  ctx: ServiceContext,
  current: FamilyRecord,
  candidateInput: FamilyRecord,
  relationEdits: ReadonlyArray<{ childId: string; parentId: string; relation: string | null }> = [],
  now: number = Date.now(),
): Op | undefined {
  const candidate = orderFamily(ctx, candidateInput);
  // Validate against the graph inside the write transaction: another
  // connection must not close a cycle between the check and the write.
  const validated = validateFamilyRecord(ctx, candidate);
  const ordered = orderFamily(ctx, {
    ...candidate,
    ...validated,
    createdAt: current.createdAt,
    updatedAt: current.updatedAt,
  });
  if (sameRecordContent(current, ordered)) {
    return undefined;
  }
  return updateFamilyOp(
    current,
    stampRecordEdit(current, ordered, now),
    removedFamilyLinkAttachments(ctx, current, ordered),
    relationEdits,
  );
}

export function deleteFamily(ctx: ServiceContext, family: NewRecord<FamilyRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getFamily(family.id);
    if (current === undefined) {
      return undefined;
    }
    return composeOps(familyDeletionOps(ctx, current));
  });
}

/**
 * Adds `relativeId` as the second parent of `targetFamily` when that pair
 * already has another union. An empty duplicate union is removed and the
 * target family is completed; otherwise the children move to the existing
 * pair union so the couple keeps one union record and one undo step
 * restores the original layout.
 */
export function linkParentIntoPairFamily(
  ctx: ServiceContext,
  targetFamily: FamilyRecord,
  pairFamily: FamilyRecord,
  relativeId: string,
  now: number,
): { familyId: string; op: Op | undefined } {
  if (familyIsDisposable(ctx, pairFamily)) {
    const targetOp = familyEditOp(ctx, targetFamily, familyWithPartner(targetFamily, relativeId, now), [], now);
    return {
      familyId: targetFamily.id,
      op: composeOps([...(targetOp === undefined ? [] : [targetOp]), ...familyDeletionOps(ctx, pairFamily)]),
    };
  }
  if (familyChildLinksHaveAttachments(ctx, targetFamily)) {
    throw invalidError(
      'familyId',
      `Cannot link parent ${relativeId}: family ${targetFamily.id} has attached child evidence; edit the families instead`,
    );
  }
  const pairChildLinks: FamilyChildLink[] = [
    ...(pairFamily.childLinks ??
      pairFamily.children.map((childId) => ({
        id: crypto.randomUUID(),
        childId,
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      }))),
  ];
  const targetChildLinks: FamilyChildLink[] =
    targetFamily.childLinks ??
    targetFamily.children.map((childId) => ({
      id: crypto.randomUUID(),
      childId,
      parent1Relation: 'birth',
      parent2Relation: 'birth',
    }));
  const targetLinks = new Map(targetChildLinks.map((link) => [link.childId, link]));
  const pairLinkIndex = new Map(pairChildLinks.map((link, index) => [link.childId, index]));
  const pairChildren = new Set(activeChildIds(pairFamily));
  const addedChildren: string[] = [];
  let pairChanged = false;
  const relationForParent = (family: FamilyRecord, link: FamilyChildLink, parentId: string): string | undefined => {
    const slot = family.partners.indexOf(parentId);
    return slot === 0 ? link.parent1Relation : slot === 1 ? link.parent2Relation : undefined;
  };
  for (const childId of activeChildIds(targetFamily)) {
    const source = targetLinks.get(childId);
    const sourceRelationForParent = (parentId: string | undefined): string | undefined => {
      if (parentId === undefined || source === undefined) {
        return undefined;
      }
      if (parentId === relativeId) {
        return targetFamily.partners.length === 1 ? source.parent2Relation : undefined;
      }
      return relationForParent(targetFamily, source, parentId);
    };
    if (pairChildren.has(childId)) {
      const pairIndex = pairLinkIndex.get(childId);
      const pairLink = pairIndex === undefined ? undefined : pairChildLinks[pairIndex];
      if (pairLink !== undefined) {
        let updatedLink = pairLink;
        for (const parentId of pairFamily.partners) {
          const slot = pairFamily.partners.indexOf(parentId);
          if (slot !== 0 && slot !== 1) {
            continue;
          }
          const sourceRelation = sourceRelationForParent(parentId);
          if (sourceRelation === undefined) {
            continue;
          }
          const pairRelation = relationForParent(pairFamily, updatedLink, parentId);
          if (pairRelation === sourceRelation) {
            continue;
          }
          if (pairRelation !== undefined) {
            throw invalidError(
              'childRelations',
              `Cannot merge families ${targetFamily.id} and ${pairFamily.id}: child ${childId} has conflicting relation to parent ${parentId} ("${sourceRelation}" vs "${pairRelation}")`,
            );
          }
          updatedLink =
            slot === 0
              ? { ...updatedLink, parent1Relation: sourceRelation }
              : { ...updatedLink, parent2Relation: sourceRelation };
          pairChanged = true;
        }
        if (pairIndex !== undefined) {
          pairChildLinks[pairIndex] = updatedLink;
        }
      }
      continue;
    }
    const parent1Relation = sourceRelationForParent(pairFamily.partners[0]);
    const parent2Relation = sourceRelationForParent(pairFamily.partners[1]);
    pairChildLinks.push({
      id: crypto.randomUUID(),
      childId,
      ...(parent1Relation === undefined ? {} : { parent1Relation }),
      ...(parent2Relation === undefined ? {} : { parent2Relation }),
    });
    pairChildren.add(childId);
    addedChildren.push(childId);
  }
  const pairOp =
    addedChildren.length === 0 && !pairChanged
      ? undefined
      : familyEditOp(
          ctx,
          pairFamily,
          {
            ...pairFamily,
            children: addedChildren.length === 0 ? pairFamily.children : [...pairFamily.children, ...addedChildren],
            childLinks: pairChildLinks,
          },
          [],
          now,
        );
  const targetAfter = orderFamily(ctx, { ...targetFamily, children: [], childLinks: [] });
  if (familyIsDisposable(ctx, targetAfter)) {
    return {
      familyId: pairFamily.id,
      op: composeOps([...(pairOp === undefined ? [] : [pairOp]), ...familyDeletionOps(ctx, targetFamily)]),
    };
  }
  const targetOp = familyEditOp(ctx, targetFamily, targetAfter, [], now);
  return {
    familyId: pairFamily.id,
    op: composeOps([...(targetOp === undefined ? [] : [targetOp]), ...(pairOp === undefined ? [] : [pairOp])]),
  };
}

export function familyWithChild(family: FamilyRecord, childId: string, now: number): FamilyRecord {
  return stampRecordEdit(
    family,
    {
      ...family,
      children: [...family.children, childId],
      childLinks: [
        ...(family.childLinks ?? []),
        {
          id: crypto.randomUUID(),
          childId,
          parent1Relation: 'birth',
          parent2Relation: 'birth',
        },
      ],
    },
    now,
  );
}

export function familyWithPartner(family: FamilyRecord, personId: string, now: number): FamilyRecord {
  if (family.partners.length >= 2) {
    throw new FamilyPartnerLimitError(family.id);
  }
  return stampRecordEdit(
    family,
    {
      ...family,
      partners: [...family.partners, personId],
      partnerLinks: [...(family.partnerLinks ?? []), { id: crypto.randomUUID(), personId }],
    },
    now,
  );
}

export function newFamily(partners: string[], children: string[]): NewRecord<FamilyRecord> {
  return {
    id: crypto.randomUUID(),
    partners,
    children,
    partnerLinks: partners.map((personId) => ({ id: crypto.randomUUID(), personId })),
    childLinks: children.map((childId) => ({
      id: crypto.randomUUID(),
      childId,
      parent1Relation: 'birth',
      parent2Relation: 'birth',
    })),
  };
}

export type { FamilyChildRelationEditInput as FamilyRelationEdit };
