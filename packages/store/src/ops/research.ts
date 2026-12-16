import type { AttachmentsSnapshot, TaskRecord, TaskTargetLink, NewRecord } from '@doru/domain';
import { emptyAttachments, stampStoredRecord } from '@doru/domain';
import type { Op } from './op';
import { attachmentsMatch, restoreTask, sameRecord } from './restore';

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

export function addTaskOp(task: NewRecord<TaskRecord>): Op {
  const stored = stampStoredRecord<TaskRecord>(task);
  return op(
    crypto.randomUUID(),
    'task.add',
    (ctx) => ctx.repo.insertTask(stored),
    (ctx) => ctx.repo.deleteTask(stored.id),
    { targetType: 'task', targetId: stored.id, kind: 'created' },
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

export function updateTaskOp(before: NewRecord<TaskRecord>, after: NewRecord<TaskRecord>): Op {
  return op(
    crypto.randomUUID(),
    'task.update',
    (ctx) => ctx.repo.updateTask(after),
    (ctx) => ctx.repo.updateTask(before),
    { targetType: 'task', targetId: before.id, kind: 'changed' },
  );
}

export function deleteTaskOp(task: NewRecord<TaskRecord>, attachments: AttachmentsSnapshot = emptyAttachments()): Op {
  const stored = stampStoredRecord<TaskRecord>(task);
  let baseline = stored;
  return op(
    crypto.randomUUID(),
    'task.delete',
    (ctx) => ctx.repo.deleteTask(stored.id),
    (ctx) => {
      restoreTask(ctx, stored);
      baseline = ctx.repo.getTask(stored.id) ?? stored;
      ctx.repo.restoreAttachments(attachments);
    },
    { targetType: 'task', targetId: stored.id, kind: 'changed' },
    (ctx) =>
      ctx.repo.getTask(stored.id) !== undefined &&
      sameRecord(ctx.repo.getTask(stored.id), baseline) &&
      attachmentsMatch(ctx, 'task', stored.id, attachments),
    [attachments],
  );
}
