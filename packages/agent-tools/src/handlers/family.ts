import { familyView } from '../present';
import type { Handler } from './types';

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
