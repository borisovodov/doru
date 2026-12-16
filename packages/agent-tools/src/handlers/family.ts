import type { FamilyRecord } from '@doru/domain';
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

export const familyUpdate: Handler<'family_update'> = (service, args) => {
  service.updateFamilyMembers(args.familyId, {
    ...(args.removePartnerIds !== undefined ? { removePartnerIds: args.removePartnerIds } : {}),
    ...(args.removeChildIds !== undefined ? { removeChildIds: args.removeChildIds } : {}),
    ...(args.childRelations !== undefined ? { childRelations: args.childRelations } : {}),
  });
  const stored = service.getFamily(args.familyId);
  if (stored === undefined) {
    throw new Error(`Family not found: ${args.familyId}`);
  }
  return { ok: true, family: familyView(service, stored) };
};
