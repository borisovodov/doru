import { notFoundError } from '@doru/domain';
import { familyView } from '../present';
import type { Handler } from './types';

export const updateFamily: Handler<'update_family'> = (service, args, labels) => {
  service.updateFamilyMembers(args.familyId, {
    ...(args.removePartners !== undefined ? { removePartners: args.removePartners } : {}),
    ...(args.removeChildren !== undefined ? { removeChildren: args.removeChildren } : {}),
    ...(args.childRelations !== undefined ? { childRelations: args.childRelations } : {}),
  });
  const stored = service.getFamily(args.familyId);
  if (stored === undefined) {
    throw notFoundError('familyId', `Family not found: ${args.familyId}`, { familyId: args.familyId });
  }
  return { ok: true, family: familyView(service, stored, labels) };
};
