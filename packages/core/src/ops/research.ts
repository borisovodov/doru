import type { AttachmentsSnapshot, TaskRecord, TaskTargetLink } from '../model/types';
import { emptyAttachments } from '../model/types';
import type { Op } from './op';
import { attachmentsMatch, restoreAlias, restoreTask, sameRecord } from './restore';

function op(
  id: string,
  kind: string,
  apply: Op['apply'],
  inverse: Op['inverse'],
  change?: Op['change'],
  redoSafe?: NonNullable<Op['redoSafe']>,
  snapshots?: AttachmentsSnapshot[],
): Op {
  return {
    id,
    kind,
    timestamp: new Date().toISOString(),
    ...(change ? { change } : {}),
    ...(redoSafe ? { redoSafe } : {}),
    ...(snapshots ? { snapshots } : {}),
    apply,
    inverse,
  };
}

export function addAliasOp(id: string, personId: string, aliasId: string): Op {
  return op(
    crypto.randomUUID(),
    'alias.add',
    (ctx) => {
      if (!restoreAlias(ctx, id, personId, aliasId)) {
        throw new Error(`cannot add alias ${id}: person ${personId} or ${aliasId} no longer exists`);
      }
    },
    (ctx) => ctx.repo.deleteAlias(id),
    { targetType: 'person', targetId: personId, kind: 'changed' },
    (ctx) =>
      ctx.repo.getPerson(personId) !== undefined &&
      ctx.repo.getPerson(aliasId) !== undefined &&
      !ctx.repo.listAliasRowsFor(personId).some((row) => row.personId === personId && row.aliasId === aliasId),
  );
}

export function deleteAliasOp(id: string, personId: string, aliasId: string): Op {
  return op(
    crypto.randomUUID(),
    'alias.delete',
    (ctx) => ctx.repo.deleteAlias(id),
    (ctx) => ctx.repo.insertAlias(id, personId, aliasId),
    { targetType: 'person', targetId: personId, kind: 'changed' },
    (ctx) =>
      ctx.repo.getPerson(personId) !== undefined &&
      ctx.repo.getPerson(aliasId) !== undefined &&
      ctx.repo.listAliasRowsFor(personId).some((row) => row.id === id),
  );
}

export function addTaskOp(task: TaskRecord): Op {
  return op(
    crypto.randomUUID(),
    'task.add',
    (ctx) => ctx.repo.insertTask(task),
    (ctx) => ctx.repo.deleteTask(task.id),
    { targetType: 'task', targetId: task.id, kind: 'created' },
  );
}

export function addTaskLinkOp(link: TaskTargetLink): Op {
  return op(
    crypto.randomUUID(),
    'task_link.add',
    (ctx) => ctx.repo.insertTaskLink(link),
    (ctx) => ctx.repo.deleteTaskLink(link.id),
    { targetType: link.targetType, targetId: link.targetId, kind: 'changed' },
    (ctx) =>
      ctx.repo.getTask(link.taskId) !== undefined &&
      ctx.repo.getTaskLink(link.id) === undefined &&
      ctx.repo.listTaskLinksFor(link.targetType, link.targetId).every((entry) => entry.taskId !== link.taskId),
  );
}

export function deleteTaskLinkOp(link: TaskTargetLink): Op {
  return op(
    crypto.randomUUID(),
    'task_link.delete',
    (ctx) => ctx.repo.deleteTaskLink(link.id),
    (ctx) => {
      if (ctx.repo.getTask(link.taskId) !== undefined) {
        ctx.repo.insertTaskLink(link);
      }
    },
    { targetType: link.targetType, targetId: link.targetId, kind: 'changed' },
    (ctx) => ctx.repo.getTask(link.taskId) !== undefined && ctx.repo.getTaskLink(link.id) !== undefined,
  );
}

export function updateTaskOp(before: TaskRecord, after: TaskRecord): Op {
  return op(
    crypto.randomUUID(),
    'task.update',
    (ctx) => ctx.repo.updateTask(after),
    (ctx) => ctx.repo.updateTask(before),
    { targetType: 'task', targetId: before.id, kind: 'changed' },
  );
}

export function deleteTaskOp(task: TaskRecord, attachments: AttachmentsSnapshot = emptyAttachments()): Op {
  let baseline = task;
  return op(
    crypto.randomUUID(),
    'task.delete',
    (ctx) => ctx.repo.deleteTask(task.id),
    (ctx) => {
      restoreTask(ctx, task);
      baseline = ctx.repo.getTask(task.id) ?? task;
      ctx.repo.restoreAttachments(attachments);
    },
    { targetType: 'task', targetId: task.id, kind: 'changed' },
    (ctx) =>
      ctx.repo.getTask(task.id) !== undefined &&
      sameRecord(ctx.repo.getTask(task.id), baseline) &&
      attachmentsMatch(ctx, 'task', task.id, attachments),
    [attachments],
  );
}
