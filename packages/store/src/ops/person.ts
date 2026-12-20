import type { AttachmentsSnapshot, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { emptyAttachments, stampStoredRecord } from '@doru/domain';
import {
  adoptionIdentitiesForFamilies,
  adoptionIdentityForFact,
  capturePartnerOrders,
  partnerFamilyIdsForPerson,
  remapAdoptionsForFamilies,
  recordAdoptionExpectations,
  remapChildRelationsForFamilies,
  restoreAdoptionIdentities,
  unguardAdoptionFact,
  type AdoptionIdentity,
} from './adoption';
import type { AttachmentTransfer, MutationContext, NestedAttachments, Op } from './op';
import { attachmentTargetExists, attachmentsMatch, restorePerson, sameFamilyRecord, sameRecord } from './restore';

export function updatePersonOp(
  before: NewRecord<PersonRecord>,
  after: NewRecord<PersonRecord>,
  removedAttachments: NestedAttachments[] = [],
  transfers: AttachmentTransfer[] = [],
): Op {
  const addedIdentities = new Map<string, AdoptionIdentity>();
  return {
    id: crypto.randomUUID(),
    kind: 'person.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: before.id, kind: 'changed' },
    snapshots: removedAttachments.map((nested) => nested.attachments),
    apply(ctx) {
      const familyIds = personIdentityFamilyIds(ctx, before, after);
      const beforeOrders = capturePartnerOrders(ctx, familyIds);
      for (const transfer of transfers) {
        const skipped = ctx.repo.moveAttachments(
          transfer.fromType,
          transfer.fromId,
          transfer.toType,
          transfer.toId,
          transfer.attachments,
        );
        if (skipped.length > 0) {
          transfer.skippedMediaLinks = skipped;
        }
      }
      ctx.repo.updatePerson(after);
      remapAdoptionsForFamilies(ctx, familyIds, beforeOrders);
      for (const fact of after.facts) {
        if (fact.adoptedBy === undefined || fact.eventFamilyId === undefined || addedIdentities.has(fact.id)) {
          continue;
        }
        const identity = adoptionIdentityForFact(ctx, fact);
        if (identity !== undefined) {
          addedIdentities.set(fact.id, identity);
        }
      }
      restoreAdoptionIdentities(ctx, [...addedIdentities.values()]);
    },
    inverse(ctx) {
      const familyIds = personIdentityFamilyIds(ctx, before, after);
      const currentIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
      const afterOrders = capturePartnerOrders(ctx, familyIds);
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
      restoreAdoptionIdentities(ctx, currentIdentities);
      remapChildRelationsForFamilies(ctx, familyIds, afterOrders);
      for (const transfer of transfers) {
        if (transfer.skippedTaskLinks !== undefined && transfer.skippedTaskLinks.length > 0) {
          ctx.repo.restoreAttachments({
            ...emptyAttachments(),
            taskLinks: transfer.skippedTaskLinks,
          });
        }
        if (transfer.skippedMediaLinks !== undefined && transfer.skippedMediaLinks.length > 0) {
          ctx.repo.restoreAttachments({
            ...emptyAttachments(),
            mediaLinks: transfer.skippedMediaLinks,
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
 * Deletes a person together with their family links and every attachment on
 * the person and its facts: apply detaches the person from every family and
 * deletes the record (its names and facts cascade); inverse restores the
 * captured attachments. Names are not attachment targets, so no name-level
 * rows are captured.
 */
export function deletePersonOp(
  person: NewRecord<PersonRecord>,
  familyLinks: Array<{ before: NewRecord<FamilyRecord>; after: NewRecord<FamilyRecord> }>,
  attachments: AttachmentsSnapshot = emptyAttachments(),
  nestedAttachments: NestedAttachments[] = [],
  deletedFamilyIds: readonly string[] = [],
): Op {
  const stored = stampStoredRecord<PersonRecord>(person);
  let baselinePerson = stored;
  let attachmentBaseline = attachments;
  let baselineNestedAttachments = nestedAttachments;
  let adoptionIdentities: AdoptionIdentity[] = [];
  const snapshotBaselines = (ctx: MutationContext): void => {
    baselinePerson = ctx.repo.getPerson(stored.id) ?? stored;
    attachmentBaseline = ctx.repo.listAttachmentsFor('person', stored.id);
    baselineNestedAttachments = nestedAttachments
      .filter((nested) => attachmentTargetExists(ctx, nested.targetType, nested.targetId))
      .map((nested) => ({
        ...nested,
        attachments: ctx.repo.listAttachmentsFor(nested.targetType, nested.targetId),
      }));
  };
  return {
    id: crypto.randomUUID(),
    kind: 'person.delete',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: stored.id, kind: 'changed' },
    snapshots: [attachments, ...nestedAttachments.map((nested) => nested.attachments)],
    apply(ctx) {
      const familyIds = familyLinks.map((link) => link.before.id);
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
      const beforeOrders = capturePartnerOrders(ctx, familyIds);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.after);
      }
      ctx.repo.deletePerson(stored.id);
      remapAdoptionsForFamilies(ctx, familyIds, beforeOrders);
      recordAdoptionExpectations(ctx, adoptionIdentities);
      for (const fact of stored.facts) {
        if (fact.adoptedBy !== undefined && fact.eventFamilyId !== undefined) {
          unguardAdoptionFact(adoptionIdentities, fact.id);
        }
      }
    },
    redoSafe(ctx) {
      const current = ctx.repo.getPerson(stored.id);
      if (current === undefined || !sameRecord(current, baselinePerson)) {
        return false;
      }
      if (!attachmentsMatch(ctx, 'person', stored.id, attachmentBaseline)) {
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
      // Anything attached to the person since the undo would be cascaded away
      // by the redo and could not be restored from the captured snapshot.
      // Families deleted alongside the person are restored by their own
      // composed ops and are allowed to reference the restored person.
      const capturedFamilyIds = new Set([
        ...deletedFamilyIds,
        ...familyLinks
          .filter(
            (link) =>
              link.before.partners.includes(stored.id) ||
              link.before.children.includes(stored.id) ||
              (link.before.partnerLinks ?? []).some((entry) => entry.personId === stored.id) ||
              (link.before.childLinks ?? []).some((entry) => entry.childId === stored.id),
          )
          .map((link) => link.before.id),
      ]);
      for (const family of ctx.repo.listFamiliesForPerson(stored.id)) {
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
      const snapshotOrders = new Map(
        familyLinks.map((link) => [
          link.before.id,
          link.before.partnerLinks?.map((entry) => entry.personId) ?? link.before.partners,
        ]),
      );
      restorePerson(ctx, stored);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.before);
      }
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(
        ctx,
        familyLinks.map((link) => link.before.id),
        snapshotOrders,
      );
      ctx.repo.restoreAttachments(attachments);
      for (const nested of nestedAttachments) {
        ctx.repo.restoreAttachments(nested.attachments);
      }
      snapshotBaselines(ctx);
    },
    refreshUndoBaseline: snapshotBaselines,
  };
}

function personIdentityFamilyIds(ctx: MutationContext, ...persons: NewRecord<PersonRecord>[]): string[] {
  const ids = new Set<string>();
  for (const person of persons) {
    for (const familyId of partnerFamilyIdsForPerson(ctx, person.id)) {
      ids.add(familyId);
    }
    for (const fact of person.facts) {
      if (fact.adoptedBy !== undefined && fact.eventFamilyId !== undefined) {
        ids.add(fact.eventFamilyId);
      }
    }
  }
  return [...ids];
}

/**
 * Adds a person linked to an anchor (as a child, spouse or parent): creates
 * the person, updates or creates the linking family. One undo step removes
 * the person and the link.
 */
export function addRelativeOp(
  person: NewRecord<PersonRecord>,
  familyLinks: Array<{ before: NewRecord<FamilyRecord>; after: NewRecord<FamilyRecord> }>,
  created: NewRecord<FamilyRecord> | undefined,
): Op {
  const storedPerson = stampStoredRecord<PersonRecord>(person);
  const storedFamily = created === undefined ? undefined : stampStoredRecord<FamilyRecord>(created);
  let adoptionIdentities: AdoptionIdentity[] = [];
  return {
    id: crypto.randomUUID(),
    kind: 'person.addRelative',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: storedPerson.id, kind: 'created' },
    apply(ctx) {
      const familyIds = familyLinks.map((link) => link.before.id);
      adoptionIdentities = adoptionIdentitiesForFamilies(ctx, familyIds);
      const beforeOrders = capturePartnerOrders(ctx, familyIds);
      ctx.repo.insertPerson(storedPerson);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.after);
      }
      if (storedFamily) {
        ctx.repo.insertFamily(storedFamily);
      }
      remapAdoptionsForFamilies(ctx, familyIds, beforeOrders);
      recordAdoptionExpectations(ctx, adoptionIdentities);
    },
    redoSafe(ctx) {
      // The inverse removed the person again; a person with this id means
      // another writer reused it and the redo would overwrite their record.
      if (ctx.repo.getPerson(storedPerson.id) !== undefined) {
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
      return storedFamily === undefined || ctx.repo.getFamily(storedFamily.id) === undefined;
    },
    inverse(ctx) {
      const snapshotOrders = new Map(
        familyLinks.map((link) => [
          link.before.id,
          link.before.partnerLinks?.map((entry) => entry.personId) ?? link.before.partners,
        ]),
      );
      if (storedFamily) {
        ctx.repo.deleteFamily(storedFamily.id);
      }
      for (const link of [...familyLinks].reverse()) {
        ctx.repo.updateFamily(link.before);
      }
      ctx.repo.deletePerson(storedPerson.id);
      restoreAdoptionIdentities(ctx, adoptionIdentities);
      remapChildRelationsForFamilies(
        ctx,
        familyLinks.map((link) => link.before.id),
        snapshotOrders,
      );
    },
  };
}
