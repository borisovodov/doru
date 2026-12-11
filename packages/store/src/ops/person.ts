import type { AttachmentsSnapshot, FamilyRecord, PersonRecord } from '@doru/domain';
import { emptyAttachments } from '@doru/domain';
import { remapAdoptionFacts, type FamilyLinkAttachments } from './family';
import type { AttachmentTransfer, MutationContext, NestedAttachments, Op } from './op';
import { attachmentTargetExists, attachmentsMatch, restorePerson, sameFamilyRecord, sameRecord } from './restore';

export function updatePersonOp(
  before: PersonRecord,
  after: PersonRecord,
  removedAttachments: NestedAttachments[] = [],
  transfers: AttachmentTransfer[] = [],
  adoptionFamilyIds: readonly string[] = [],
): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'person.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: before.id, kind: 'changed' },
    snapshots: removedAttachments.map((nested) => nested.attachments),
    apply(ctx) {
      const beforeOrders = capturePartnerOrders(ctx, adoptionFamilyIds);
      for (const transfer of transfers) {
        ctx.repo.moveAttachments(
          transfer.fromType,
          transfer.fromId,
          transfer.toType,
          transfer.toId,
          transfer.attachments,
        );
      }
      ctx.repo.updatePerson(after);
      remapPersonAdoptions(ctx, adoptionFamilyIds, beforeOrders);
    },
    inverse(ctx) {
      const afterOrders = capturePartnerOrders(ctx, adoptionFamilyIds);
      for (const transfer of transfers) {
        ctx.repo.moveAttachments(
          transfer.toType,
          transfer.toId,
          transfer.fromType,
          transfer.fromId,
          transfer.attachments,
        );
      }
      ctx.repo.updatePerson(before);
      remapPersonAdoptions(ctx, adoptionFamilyIds, afterOrders);
      for (const transfer of transfers) {
        if (transfer.skippedTaskLinks !== undefined && transfer.skippedTaskLinks.length > 0) {
          ctx.repo.restoreAttachments({
            ...emptyAttachments(),
            taskLinks: transfer.skippedTaskLinks,
          });
        }
      }
      for (const nested of removedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
    },
    redoSafe(ctx) {
      // Redo writes the saved aggregate; refuse if another writer changed the
      // person since the undo, so their facts and links are not overwritten.
      if (!sameRecord(ctx.repo.getPerson(before.id), before)) {
        return false;
      }
      // The edit moves these attachments back out of the source rows; new
      // evidence on a source that undo brought back would be moved or deleted.
      const transfersSafe = transfers.every(
        (transfer) =>
          !attachmentTargetExists(ctx, transfer.fromType, transfer.fromId) ||
          attachmentsMatch(ctx, transfer.fromType, transfer.fromId, transfer.attachments),
      );
      // The edit removes these rows; new evidence on a row that undo brought
      // back would be deleted by the replay.
      return (
        transfersSafe &&
        removedAttachments.every(
          (nested) =>
            !attachmentTargetExists(ctx, nested.targetType, nested.targetId) ||
            attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments),
        )
      );
    },
  };
}

/**
 * Deletes a person together with their family links and every attachment:
 * apply detaches the person from every family and deletes the record (its
 * names and facts cascade); inverse restores everything, attachments
 * included — one undo step, no losses.
 */
export function deletePersonOp(
  person: PersonRecord,
  familyLinks: Array<{ before: FamilyRecord; after: FamilyRecord }>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  nestedAttachments: NestedAttachments[] = [],
  linkAttachments: FamilyLinkAttachments[] = [],
): Op {
  let baselinePerson = person;
  let attachmentBaseline = attachments;
  let baselineNestedAttachments = nestedAttachments;
  return {
    id: crypto.randomUUID(),
    kind: 'person.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: person.id, kind: 'changed' },
    snapshots: [
      attachments,
      ...nestedAttachments.map((nested) => nested.attachments),
      ...linkAttachments.map((link) => link.attachments),
    ],
    apply(ctx) {
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.after);
      }
      ctx.repo.deletePerson(person.id);
    },
    redoSafe(ctx) {
      const current = ctx.repo.getPerson(person.id);
      if (current === undefined || !sameRecord(current, baselinePerson)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'person', person.id, attachmentBaseline)) {
        return false;
      }
      for (const nested of baselineNestedAttachments) {
        if (
          attachmentTargetExists(ctx, nested.targetType, nested.targetId) &&
          !attachmentsMatch(ctx, nested.targetType, nested.targetId, nested.attachments)
        ) {
          return false;
        }
      }
      for (const link of linkAttachments) {
        if (!attachmentsMatch(ctx, link.targetType, link.targetId, link.attachments)) {
          return false;
        }
      }
      // Anything attached to the person since the undo would be cascaded away
      // by the redo and could not be restored from the captured snapshot.
      const capturedFamilyIds = new Set(
        familyLinks
          .filter(
            (link) =>
              link.before.partners.includes(person.id) ||
              link.before.children.includes(person.id) ||
              (link.before.partnerLinks ?? []).some((entry) => entry.personId === person.id) ||
              (link.before.childLinks ?? []).some((entry) => entry.childId === person.id),
          )
          .map((link) => link.before.id),
      );
      for (const family of ctx.repo.listFamiliesForPerson(person.id)) {
        if (!capturedFamilyIds.has(family.id)) {
          return false;
        }
      }
      for (const link of familyLinks) {
        if (!sameFamilyRecord(ctx.repo.getFamily(link.before.id), link.before)) {
          return false;
        }
      }
      return true;
    },
    inverse(ctx) {
      restorePerson(ctx, person);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.before);
      }
      ctx.repo.restoreAttachments(attachments);
      for (const nested of nestedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
      for (const link of linkAttachments) {
        ctx.repo.restoreAttachments(link.attachments);
      }
      baselinePerson = ctx.repo.getPerson(person.id) ?? person;
      attachmentBaseline = ctx.repo.listAttachmentsFor('person', person.id);
      baselineNestedAttachments = nestedAttachments
        .filter((nested) => attachmentTargetExists(ctx, nested.targetType, nested.targetId))
        .map((nested) => ({
          ...nested,
          attachments: ctx.repo.listAttachmentsFor(nested.targetType, nested.targetId),
        }));
    },
  };
}

function partnerIdsOf(ctx: MutationContext, familyId: string): string[] | undefined {
  const family = ctx.repo.getFamily(familyId);
  if (family === undefined) {
    return undefined;
  }
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

function capturePartnerOrders(ctx: MutationContext, familyIds: readonly string[]): Map<string, string[]> {
  const orders = new Map<string, string[]>();
  for (const familyId of familyIds) {
    const order = partnerIdsOf(ctx, familyId);
    if (order !== undefined) {
      orders.set(familyId, order);
    }
  }
  return orders;
}

function remapPersonAdoptions(
  ctx: MutationContext,
  familyIds: readonly string[],
  fromOrders: ReadonlyMap<string, string[]>,
): void {
  for (const familyId of familyIds) {
    const from = fromOrders.get(familyId);
    const to = partnerIdsOf(ctx, familyId);
    if (from !== undefined && to !== undefined) {
      remapAdoptionFacts(ctx, familyId, from, to);
    }
  }
}

/**
 * Adds a person linked to an anchor (as a child, spouse or parent): creates
 * the person, updates or creates the linking family. One undo step removes
 * the person and the link.
 */
export function addRelativeOp(
  person: PersonRecord,
  familyLinks: Array<{ before: FamilyRecord; after: FamilyRecord }>,
  created: FamilyRecord | undefined,
): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'person.addRelative',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: person.id, kind: 'created' },
    apply(ctx) {
      const familyIds = familyLinks.map((link) => link.before.id);
      const beforeOrders = capturePartnerOrders(ctx, familyIds);
      ctx.repo.insertPerson(person);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.after);
      }
      if (created) {
        ctx.repo.insertFamily(created);
      }
      remapPersonAdoptions(ctx, familyIds, beforeOrders);
    },
    redoSafe(ctx) {
      // The inverse removed the person again; a person with this id means
      // another writer reused it and the redo would overwrite their record.
      if (ctx.repo.getPerson(person.id) !== undefined) {
        return false;
      }
      // Replaying the captured family snapshots would drop links another
      // writer added after the undo.
      for (const link of familyLinks) {
        const current = ctx.repo.getFamily(link.before.id);
        if (current === undefined || !sameFamilyRecord(current, link.before)) {
          return false;
        }
      }
      return created === undefined || ctx.repo.getFamily(created.id) === undefined;
    },
    inverse(ctx) {
      const familyIds = familyLinks.map((link) => link.before.id);
      const afterOrders = capturePartnerOrders(ctx, familyIds);
      if (created) {
        ctx.repo.deleteFamily(created.id);
      }
      for (const link of [...familyLinks].reverse()) {
        ctx.repo.updateFamily(link.before);
      }
      ctx.repo.deletePerson(person.id);
      remapPersonAdoptions(ctx, familyIds, afterOrders);
    },
  };
}
