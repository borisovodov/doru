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
    relationUpdates.set(entry.childId, entry);
  }

  const partners = before.partners.filter((id) => !removePartners.has(id));
  const children = before.children.filter((id) => !removeChildren.has(id));
  if (partners.length === 0 && children.length === 0) {
    throw new Error('family_update cannot leave a family with no partners or children');
  }

  const partnerLinks = before.partnerLinks?.filter((link) => !removePartners.has(link.personId));
  let childLinks: FamilyChildLink[] | undefined;
  if (before.childLinks !== undefined) {
    childLinks = before.childLinks.filter((link) => !removeChildren.has(link.childId)).map((link) => ({ ...link }));
  } else if (relationUpdates.size > 0) {
    childLinks = before.children.map((childId) => ({ id: crypto.randomUUID(), childId }));
  }
  if (childLinks !== undefined) {
    for (const link of childLinks) {
      const update = relationUpdates.get(link.childId);
      if (update === undefined) {
        continue;
      }
      if (update.parent1Relation !== undefined) {
        if (update.parent1Relation === null) {
          delete link.parent1Relation;
        } else {
          link.parent1Relation = update.parent1Relation;
        }
      }
      if (update.parent2Relation !== undefined) {
        if (update.parent2Relation === null) {
          delete link.parent2Relation;
        } else {
          link.parent2Relation = update.parent2Relation;
        }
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
