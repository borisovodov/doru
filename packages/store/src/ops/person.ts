import type { AttachmentsSnapshot, FactParticipant, FamilyRecord, PersonRecord } from '@doru/domain';
import { emptyAttachments } from '@doru/domain';
import type { FamilyLinkAttachments } from './family';
import type { AttachmentTransfer, NestedAttachments, Op } from './op';
import { attachmentTargetExists, attachmentsMatch, restorePerson, sameRecord } from './restore';

export function updatePersonOp(
  before: PersonRecord,
  after: PersonRecord,
  removedAttachments: NestedAttachments[] = [],
  transfers: AttachmentTransfer[] = [],
): Op {
  return {
    id: crypto.randomUUID(),
    kind: 'person.update',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: before.id, kind: 'changed' },
    snapshots: removedAttachments.map((nested) => nested.attachments),
    apply(ctx) {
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
    },
    inverse(ctx) {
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
  participants: Array<{ factId: string; participant: FactParticipant }> = [],
): Op {
  let baselinePerson = person;
  let attachmentBaseline = attachments;
  let baselineParticipants = participants;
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
        if (!sameRecord(ctx.repo.getFamily(link.before.id), link.before)) {
          return false;
        }
      }
      const capturedParticipants = new Map(
        baselineParticipants.map((entry) => [`${entry.factId}\u0000${entry.participant.id}`, entry.participant]),
      );
      for (const fact of current.facts) {
        for (const participant of fact.participants ?? []) {
          if (participant.personId === person.id) {
            capturedParticipants.set(`${fact.id}\u0000${participant.id}`, participant);
          }
        }
      }
      for (const entry of ctx.repo.listParticipantsForPerson(person.id)) {
        const captured = capturedParticipants.get(`${entry.factId}\u0000${entry.participant.id}`);
        if (captured === undefined || !sameRecord(captured, entry.participant)) {
          return false;
        }
        capturedParticipants.delete(`${entry.factId}\u0000${entry.participant.id}`);
      }
      if (capturedParticipants.size > 0) {
        return false;
      }
      return true;
    },
    inverse(ctx) {
      restorePerson(ctx, person);
      for (const entry of [...participants].sort(
        (left, right) => left.participant.position - right.participant.position,
      )) {
        // The fact may have been deleted by another writer since the person
        // was removed; its FK would abort the rest of the inverse.
        if (ctx.repo.getFact(entry.factId) === undefined) {
          continue;
        }
        if (entry.participant.personId !== undefined && ctx.repo.getPerson(entry.participant.personId) === undefined) {
          continue;
        }
        ctx.repo.insertParticipant(entry.factId, entry.participant);
      }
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
      baselineParticipants = ctx.repo.listParticipantsForPerson(person.id);
      baselineNestedAttachments = nestedAttachments
        .filter((nested) => attachmentTargetExists(ctx, nested.targetType, nested.targetId))
        .map((nested) => ({
          ...nested,
          attachments: ctx.repo.listAttachmentsFor(nested.targetType, nested.targetId),
        }));
    },
  };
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
      ctx.repo.insertPerson(person);
      for (const link of familyLinks) {
        ctx.repo.updateFamily(link.after);
      }
      if (created) {
        ctx.repo.insertFamily(created);
      }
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
        if (current === undefined || !sameRecord(current, link.before)) {
          return false;
        }
      }
      return created === undefined || ctx.repo.getFamily(created.id) === undefined;
    },
    inverse(ctx) {
      if (created) {
        ctx.repo.deleteFamily(created.id);
      }
      for (const link of [...familyLinks].reverse()) {
        ctx.repo.updateFamily(link.before);
      }
      ctx.repo.deletePerson(person.id);
    },
  };
}
