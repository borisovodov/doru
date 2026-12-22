import type { FamilyRecord } from '@doru/domain';
import type { GenealogyService } from '@doru/core';
import { childSummary, factView, personSummary, type FamilyView } from '../present';
import type { Handler } from './types';

/** Builds the shared family reply used by get_family and update_family. */
export function familyView(service: GenealogyService, family: FamilyRecord): FamilyView {
  const partnerLinks = new Map((family.partnerLinks ?? []).map((link) => [link.personId, link]));
  const childLinks = new Map((family.childLinks ?? []).map((link) => [link.childId, link]));
  return {
    id: family.id,
    partners: family.partners.map((id) => {
      const summary = personSummary(service.getPerson(id), id);
      const link = partnerLinks.get(id);
      return link !== undefined ? { ...summary, linkId: link.id } : summary;
    }),
    children: family.children.map((childId) =>
      childSummary(service.getPerson(childId), childLinks.get(childId), childId),
    ),
    facts: service.listFactsFor(undefined, family.id).map((fact) => factView(fact)),
  };
}

export const updateFamily: Handler<'update_family'> = (service, args) => {
  service.updateFamilyMembers(args.familyId, {
    ...(args.removePartners !== undefined ? { removePartners: args.removePartners } : {}),
    ...(args.removeChildren !== undefined ? { removeChildren: args.removeChildren } : {}),
    ...(args.childRelations !== undefined ? { childRelations: args.childRelations } : {}),
  });
  const stored = service.getFamily(args.familyId);
  if (stored === undefined) {
    throw new Error(`Family not found: ${args.familyId}`);
  }
  return { ok: true, family: familyView(service, stored) };
};
