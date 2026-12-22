import type { AddressRecord, NewRecord, RepositoryRecord, TaskRecord, TaskTargetLink } from '@doru/domain';
import {
  normalizeAddressInput,
  normalizeRepositoryInput,
  normalizeTaskInput,
  normalizeTaskLinkInput,
  stampRecordEdit,
  stampStoredRecord,
} from '@doru/domain';
import {
  addAddressOp,
  addRepositoryOp,
  addTaskLinkOp,
  addTaskOp,
  composeOps,
  deleteAddressOp,
  deleteRepositoryOp,
  deleteTaskLinkOp,
  deleteTaskOp,
  updateAddressOp,
  updateRepositoryOp,
  updateTaskOp,
} from '@doru/store/internal';
import {
  addressDeletionOps,
  apply,
  applyAfterCommit,
  assertAddressOwnerAvailable,
  assertTargetAllowed,
  assertTargetExists,
  assertTaskExists,
  historyState,
  sameRecordContent,
  type ServiceContext,
} from './context';

// --- repositories ------------------------------------------------------------

export function addRepository(ctx: ServiceContext, repositoryInput: NewRecord<RepositoryRecord>) {
  const repository = normalizeRepositoryInput(repositoryInput);
  return applyAfterCommit(ctx, () => {
    assertAddressOwnerAvailable(ctx, repository.addressId, 'repository', repository.id);
    const now = Date.now();
    return addRepositoryOp({ ...repository, createdAt: now, updatedAt: now });
  });
}

export function updateRepository(
  ctx: ServiceContext,
  before: NewRecord<RepositoryRecord>,
  afterInput: NewRecord<RepositoryRecord>,
) {
  return applyAfterCommit(ctx, () => {
    const after = normalizeRepositoryInput(afterInput);
    const current = ctx.repo.getRepository(before.id) ?? stampStoredRecord<RepositoryRecord>(before);
    const normalized: RepositoryRecord = {
      ...after,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    assertAddressOwnerAvailable(ctx, normalized.addressId, 'repository', current.id);
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return composeOps([
      updateRepositoryOp(current, stampRecordEdit(current, normalized, Date.now())),
      ...addressDeletionOps(ctx, current.addressId === normalized.addressId ? [] : [current.addressId]),
    ]);
  });
}

export function deleteRepository(ctx: ServiceContext, repository: NewRecord<RepositoryRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getRepository(repository.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('repository', current.id);
    const consumers = {
      sources: ctx.repo.listSourcesForRepository(current.id),
    };
    return composeOps([
      deleteRepositoryOp(current, attachments, consumers),
      ...addressDeletionOps(ctx, [current.addressId]),
    ]);
  });
}

// --- addresses ---------------------------------------------------------------

export function addAddress(ctx: ServiceContext, addressInput: NewRecord<AddressRecord>) {
  const address = normalizeAddressInput(addressInput);
  const now = Date.now();
  return apply(ctx, addAddressOp({ ...address, createdAt: now, updatedAt: now }));
}

export function updateAddress(
  ctx: ServiceContext,
  before: NewRecord<AddressRecord>,
  afterInput: NewRecord<AddressRecord>,
) {
  return applyAfterCommit(ctx, () => {
    const after = normalizeAddressInput(afterInput);
    const current = ctx.repo.getAddress(before.id) ?? stampStoredRecord<AddressRecord>(before);
    const normalized: AddressRecord = {
      ...after,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updateAddressOp(current, stampRecordEdit(current, normalized, Date.now()));
  });
}

export function deleteAddress(ctx: ServiceContext, address: NewRecord<AddressRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getAddress(address.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('address', current.id);
    const consumers = {
      repositories: ctx.repo.listRepositories().filter((entry) => entry.addressId === current.id),
      factIds: ctx.repo.listFactIdsForAddress(current.id),
    };
    return deleteAddressOp(current, attachments, consumers);
  });
}

// --- tasks -------------------------------------------------------------------

export function addTask(ctx: ServiceContext, taskInput: NewRecord<TaskRecord>) {
  const task = normalizeTaskInput(taskInput);
  return applyAfterCommit(ctx, () => {
    for (const link of task.targets) {
      assertTargetAllowed('taskLink', link.targetType);
      assertTargetExists(ctx, link.targetType, link.targetId);
    }
    const now = Date.now();
    return addTaskOp({
      ...task,
      targets: task.targets,
      createdAt: now,
      updatedAt: now,
    });
  });
}

export function addTaskLink(ctx: ServiceContext, linkInput: TaskTargetLink) {
  const link = normalizeTaskLinkInput(linkInput);
  return applyAfterCommit(ctx, () => {
    assertTargetAllowed('taskLink', link.targetType);
    assertTargetExists(ctx, link.targetType, link.targetId);
    assertTaskExists(ctx, link.taskId);
    if (ctx.repo.listTaskLinksFor(link.targetType, link.targetId).some((entry) => entry.taskId === link.taskId)) {
      return undefined;
    }
    return addTaskLinkOp(link);
  });
}

export function deleteTaskLink(ctx: ServiceContext, link: TaskTargetLink) {
  const current = ctx.repo.getTaskLink(link.id);
  if (current === undefined) {
    return historyState(ctx);
  }
  return apply(ctx, deleteTaskLinkOp(current));
}

export function updateTask(ctx: ServiceContext, before: NewRecord<TaskRecord>, afterInput: NewRecord<TaskRecord>) {
  return applyAfterCommit(ctx, () => {
    const after = normalizeTaskInput(afterInput);
    for (const link of after.targets) {
      assertTargetAllowed('taskLink', link.targetType);
      assertTargetExists(ctx, link.targetType, link.targetId);
    }
    const current = ctx.repo.getTask(before.id);
    if (current === undefined) {
      return undefined;
    }
    const normalized: TaskRecord = {
      ...after,
      targets: after.targets,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
    if (sameRecordContent(current, normalized)) {
      return undefined;
    }
    return updateTaskOp(current, {
      ...normalized,
      createdAt: current.createdAt,
      updatedAt: Date.now(),
    });
  });
}

export function deleteTask(ctx: ServiceContext, task: NewRecord<TaskRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getTask(task.id);
    if (current === undefined) {
      return undefined;
    }
    const attachments = ctx.repo.listAttachmentsFor('task', current.id);
    return deleteTaskOp(current, attachments);
  });
}
