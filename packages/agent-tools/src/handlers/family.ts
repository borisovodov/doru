import type { FamilyChildLink, FamilyRecord } from '@doru/domain';
import type { TreeService } from '@doru/core';
import { childSummary, factView, personSummary, type FamilyView } from '../present';
import type { Handler } from './types';

/** Builds the shared family reply used by family_get and family_update. */
export function familyView(service: TreeService, family: FamilyRecord): FamilyView {
  const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
  return {
    id: family.id,
    partners: family.partners.map((id) => personSummary(service.getPerson(id), id)),
    children: family.children.map((childId) =>
      childSummary(service.getPerson(childId), childLinks.get(childId), childId),
    ),
    facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact)),
  };
}

function uniqueIds(ids: readonly string[] | undefined, label: string): Set<string> {
  const result = new Set<string>();
  for (const id of ids ?? []) {
    if (result.has(id)) {
      throw new Error(`Duplicate person id in ${label}: ${id}`);
    }
    result.add(id);
  }
  return result;
}

export const familyUpdate: Handler<'family_update'> = (service, args) => {
  const before = service.getFamily(args.familyId);
  if (before === undefined) {
    throw new Error(`Family not found: ${args.familyId}`);
  }
  if (args.removePartnerIds === undefined && args.removeChildIds === undefined && args.childRelations === undefined) {
    throw new Error('family_update requires "removePartnerIds", "removeChildIds" or "childRelations"');
  }
  const removePartners = uniqueIds(args.removePartnerIds, 'removePartnerIds');
  for (const id of removePartners) {
    if (!before.partners.includes(id)) {
      throw new Error(`Person ${id} is not a partner in family ${before.id}`);
    }
  }
  const removeChildren = uniqueIds(args.removeChildIds, 'removeChildIds');
  for (const id of removeChildren) {
    if (!before.children.includes(id)) {
      throw new Error(`Person ${id} is not a child in family ${before.id}`);
    }
  }

  const relationUpdates = new Map<
    string,
    { parent1Relation?: string | null | undefined; parent2Relation?: string | null | undefined }
  >();
  for (const entry of args.childRelations ?? []) {
    if (relationUpdates.has(entry.childId)) {
      throw new Error(`Duplicate child id in childRelations: ${entry.childId}`);
    }
    if (!before.children.includes(entry.childId)) {
      throw new Error(`Person ${entry.childId} is not a child in family ${before.id}`);
    }
    if (removeChildren.has(entry.childId)) {
      throw new Error(`Child ${entry.childId} cannot be updated and removed in the same call`);
    }
    if (entry.parent1Relation === undefined && entry.parent2Relation === undefined) {
      throw new Error(`childRelations for ${entry.childId} must set parent1Relation or parent2Relation`);
    }
    for (const [slot, provided] of [
      [0, entry.parent1Relation !== undefined && entry.parent1Relation !== null],
      [1, entry.parent2Relation !== undefined && entry.parent2Relation !== null],
    ] as const) {
      const partner = before.partners[slot];
      if (provided && partner !== undefined && removePartners.has(partner)) {
        throw new Error(
          `Child ${entry.childId} relation to removed partner ${partner} cannot be updated in the same call`,
        );
      }
    }
    relationUpdates.set(entry.childId, entry);
  }

  const partners = before.partners.filter((id) => !removePartners.has(id));
  const children = before.children.filter((id) => !removeChildren.has(id));
  if (partners.length === 0 && children.length === 0) {
    throw new Error('family_update cannot leave a family with no partners or children');
  }

  const partnerLinks = before.partnerLinks?.filter((link) => !removePartners.has(link.personId));
  const beforeLinks = new Map((before.childLinks ?? []).map((link) => [link.childId, link]));
  let childLinks: FamilyChildLink[] | undefined;
  if (before.childLinks !== undefined) {
    childLinks = before.childLinks.filter((link) => !removeChildren.has(link.childId)).map((link) => ({ ...link }));
  } else if (relationUpdates.size > 0) {
    childLinks = children.map((childId) => ({ id: crypto.randomUUID(), childId }));
  }
  if (childLinks !== undefined) {
    for (const link of childLinks) {
      const update = relationUpdates.get(link.childId);
      const beforeLink = beforeLinks.get(link.childId);
      const mapped: [string | undefined, string | undefined] = [undefined, undefined];
      for (const slot of [0, 1] as const) {
        const partnerId = before.partners[slot];
        const requested = slot === 0 ? update?.parent1Relation : update?.parent2Relation;
        const original = slot === 0 ? beforeLink?.parent1Relation : beforeLink?.parent2Relation;
        const relation = requested === undefined ? original : requested === null ? undefined : requested;
        if (partnerId === undefined) {
          // Keep a relation attached to an unassigned slot when it is still unassigned after removal.
          if (partners.length <= slot) {
            mapped[slot] = relation;
          }
          continue;
        }
        const newSlot = partners.indexOf(partnerId);
        if (newSlot !== -1) {
          mapped[newSlot] = relation;
        }
      }
      if (mapped[0] !== undefined) {
        link.parent1Relation = mapped[0];
      } else {
        delete link.parent1Relation;
      }
      if (mapped[1] !== undefined) {
        link.parent2Relation = mapped[1];
      } else {
        delete link.parent2Relation;
      }
    }
  }

  const after: FamilyRecord = {
    ...before,
    partners,
    children,
    ...(partnerLinks !== undefined ? { partnerLinks } : {}),
    ...(childLinks !== undefined ? { childLinks } : {}),
  };
  service.updateFamily(before, after);
  const stored = service.getFamily(before.id) ?? after;
  return { ok: true, family: familyView(service, stored) };
};
