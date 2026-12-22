import type {
  AttachmentsSnapshot,
  FactRecord,
  FamilyRecord,
  NewRecord,
  PersonRecord,
  UndoRedoState,
} from '@doru/domain';
import {
  FamilyPartnerLimitError,
  GenealogyError,
  ParentCycleError,
  invalidError,
  isAttachmentTargetAllowed,
  notFoundError,
  sortFamilyLinks,
  type AttachmentTargetKind,
} from '@doru/domain';
import {
  deleteAddressOp,
  deleteFamilyOp,
  type FactOwnerStamp,
  type NestedAttachments,
  type Op,
  type OpQueue,
  type RecordRepository,
} from '@doru/store/internal';

/** Internal state shared by the genealogy service modules. */
export interface ServiceContext {
  readonly repo: RecordRepository;
  readonly queue: OpQueue;
}

/**
 * Maps SQLite constraint failures at the store/core boundary onto domain
 * error codes. Validation catches these first; the mapping is the last line
 * of defense (for example a concurrent writer creating a duplicate id).
 */
function mapConstraintError(error: unknown): unknown {
  if (error instanceof GenealogyError) {
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  if (/UNIQUE constraint failed|PRIMARY KEY constraint failed/.test(message)) {
    const field = /constraint failed:\s*([^\s,]+)/.exec(message)?.[1];
    return new GenealogyError(
      { code: 'duplicate', ...(field !== undefined ? { field } : {}) },
      `Duplicate record: ${message}`,
    );
  }
  if (/FOREIGN KEY constraint failed/.test(message)) {
    return new GenealogyError(
      { code: 'not-found', field: 'reference' },
      `Referenced record does not exist: ${message}`,
    );
  }
  if (/CHECK constraint failed|NOT NULL constraint failed/.test(message)) {
    return invalidError(undefined, `Invalid record: ${message}`);
  }
  return error;
}

function withConstraintMapping<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    throw mapConstraintError(error);
  }
}

/** Runs a plain write transaction (bulk import) with constraint mapping. */
export function transactionally<T>(ctx: ServiceContext, fn: () => T): T {
  return withConstraintMapping(() => ctx.repo.transaction(fn));
}

/** Runs one op in a transaction and pushes it onto the undo stack after COMMIT. */
export function apply(ctx: ServiceContext, op: Op): UndoRedoState {
  withConstraintMapping(() => {
    ctx.repo.transaction(() => {
      op.apply({ repo: ctx.repo });
    });
  });
  ctx.queue.push(op);
  return historyState(ctx);
}

/**
 * Builds and applies an op inside one transaction; a failed save leaves no
 * phantom undo entry and does not discard the redo stack.
 */
export function applyAfterCommit(ctx: ServiceContext, build: () => Op | undefined): UndoRedoState {
  let op: Op | undefined;
  withConstraintMapping(() => {
    ctx.repo.transaction(() => {
      op = build();
      if (op === undefined) {
        return;
      }
      op.apply({ repo: ctx.repo });
    });
  });
  if (op !== undefined) {
    ctx.queue.push(op);
  }
  return historyState(ctx);
}

export function historyState(ctx: ServiceContext): UndoRedoState {
  return { canUndo: ctx.queue.canUndo(), canRedo: ctx.queue.canRedo() };
}

export function targetExists(ctx: ServiceContext, targetType: string, targetId: string): boolean {
  switch (targetType) {
    case 'person':
      return ctx.repo.getPerson(targetId) !== undefined;
    case 'family':
      return ctx.repo.getFamily(targetId) !== undefined;
    case 'fact':
      return ctx.repo.getFact(targetId) !== undefined;
    case 'source':
      return ctx.repo.getSource(targetId) !== undefined;
    case 'citation':
      return ctx.repo.getCitation(targetId) !== undefined;
    case 'media':
      return ctx.repo.getMedia(targetId) !== undefined;
    case 'place':
      return ctx.repo.getPlace(targetId) !== undefined;
    case 'repository':
      return ctx.repo.getRepository(targetId) !== undefined;
    case 'task':
      return ctx.repo.getTask(targetId) !== undefined;
    default:
      return false;
  }
}

export function assertTargetAllowed(kind: AttachmentTargetKind, targetType: string): void {
  if (!isAttachmentTargetAllowed(kind, targetType)) {
    throw new GenealogyError(
      { code: 'target-not-allowed', field: 'targetType', params: { kind, targetType } },
      `A ${kind} cannot target a ${targetType}.`,
    );
  }
}

export function assertTargetExists(ctx: ServiceContext, targetType: string, targetId: string): void {
  if (!targetExists(ctx, targetType, targetId)) {
    throw notFoundError('targetId', `Target ${targetType} ${targetId} does not exist.`, { targetType, targetId });
  }
}

export function assertSourceExists(ctx: ServiceContext, sourceId: string): void {
  if (ctx.repo.getSource(sourceId) === undefined) {
    throw notFoundError('sourceId', `Source not found: ${sourceId}`, { sourceId });
  }
}

export function assertPlaceExists(ctx: ServiceContext, placeId: string): void {
  if (ctx.repo.getPlace(placeId) === undefined) {
    throw notFoundError('placeId', `Place not found: ${placeId}`, { placeId });
  }
}

export function assertMediaExists(ctx: ServiceContext, mediaId: string): void {
  if (ctx.repo.getMedia(mediaId) === undefined) {
    throw notFoundError('mediaId', `media ${mediaId} no longer exists`, { mediaId });
  }
}

export function assertTaskExists(ctx: ServiceContext, taskId: string): void {
  if (ctx.repo.getTask(taskId) === undefined) {
    throw notFoundError('taskId', `task ${taskId} no longer exists`, { taskId });
  }
}

export function assertRepositoryExists(ctx: ServiceContext, repositoryId: string): void {
  if (ctx.repo.getRepository(repositoryId) === undefined) {
    throw notFoundError('repositoryId', `Repository not found: ${repositoryId}`, { repositoryId });
  }
}

/** Compares record content while ignoring the operational timestamps. */
export function sameRecordContent<T extends object>(left: T, right: T): boolean {
  const { createdAt: _leftCreatedAt, updatedAt: _leftUpdatedAt, ...leftContent } = left as Record<string, unknown>;
  const { createdAt: _rightCreatedAt, updatedAt: _rightUpdatedAt, ...rightContent } = right as Record<string, unknown>;
  return JSON.stringify(leftContent) === JSON.stringify(rightContent);
}

/**
 * Person content comparison that ignores the order of the name rows. Names
 * are an unordered set: the repository derives their canonical order on read,
 * so a pure reorder must not create an undo step or move `updatedAt`.
 */
export function samePersonContent(left: PersonRecord, right: NewRecord<PersonRecord>): boolean {
  const { names: leftNames, createdAt: _leftCreatedAt, updatedAt: _leftUpdatedAt, ...leftContent } = left;
  const { names: rightNames, createdAt: _rightCreatedAt, updatedAt: _rightUpdatedAt, ...rightContent } = right;
  if (JSON.stringify(leftContent) !== JSON.stringify(rightContent) || leftNames.length !== rightNames.length) {
    return false;
  }
  const rightById = new Map(rightNames.map((name) => [name.id, name]));
  return leftNames.every((name) => {
    const other = rightById.get(name.id);
    return other !== undefined && JSON.stringify(name) === JSON.stringify(other);
  });
}

export function assertAddressOwnerAvailable(
  ctx: ServiceContext,
  addressId: string | undefined,
  ownerKind: 'fact' | 'repository',
  ownerId: string,
): void {
  if (addressId === undefined) {
    return;
  }
  if (ctx.repo.getAddress(addressId) === undefined) {
    throw notFoundError('addressId', `address ${addressId} no longer exists`, { addressId });
  }
  const otherFactId = ctx.repo
    .listFactIdsForAddress(addressId)
    .find((factId) => !(ownerKind === 'fact' && factId === ownerId));
  if (otherFactId !== undefined) {
    throw new GenealogyError(
      { code: 'address-in-use', field: 'addressId', params: { addressId, factId: otherFactId } },
      `address ${addressId} is already used by fact ${otherFactId}`,
    );
  }
  const otherRepository = ctx.repo
    .listRepositories()
    .find((entry) => entry.addressId === addressId && !(ownerKind === 'repository' && entry.id === ownerId));
  if (otherRepository !== undefined) {
    throw new GenealogyError(
      { code: 'address-in-use', field: 'addressId', params: { addressId, repositoryId: otherRepository.id } },
      `address ${addressId} is already used by repository ${otherRepository.id}`,
    );
  }
}

export function assertFactAddressesAvailable(ctx: ServiceContext, facts: readonly FactRecord[]): void {
  const seen = new Set<string>();
  for (const fact of facts) {
    const addressId = fact.addressId;
    if (addressId === undefined) {
      continue;
    }
    if (seen.has(addressId)) {
      throw new GenealogyError(
        { code: 'address-in-use', field: 'addressId', params: { addressId } },
        `address ${addressId} is already used by another fact`,
      );
    }
    seen.add(addressId);
    assertAddressOwnerAvailable(ctx, addressId, 'fact', fact.id);
  }
}

export function addressDeletionOps(ctx: ServiceContext, addressIds: readonly (string | undefined)[]): Op[] {
  const ops: Op[] = [];
  const seen = new Set<string>();
  for (const id of addressIds) {
    if (id === undefined || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const address = ctx.repo.getAddress(id);
    if (address === undefined) {
      continue;
    }
    const attachments = ctx.repo.listAttachmentsFor('address', address.id);
    const consumers = {
      repositories: ctx.repo.listRepositories().filter((entry) => entry.addressId === address.id),
      factIds: ctx.repo.listFactIdsForAddress(address.id),
    };
    ops.push(deleteAddressOp(address, attachments, consumers));
  }
  return ops;
}

export function factOwnerStamps(ctx: ServiceContext, facts: readonly FactRecord[], now: number): FactOwnerStamp[] {
  const stamps = new Map<string, FactOwnerStamp>();
  for (const fact of facts) {
    if (fact.personId !== undefined) {
      const key = `person\u0000${fact.personId}`;
      if (!stamps.has(key)) {
        stamps.set(key, {
          targetType: 'person',
          targetId: fact.personId,
          before: ctx.repo.getPerson(fact.personId)?.updatedAt ?? now,
          after: now,
        });
      }
    } else if (fact.familyId !== undefined) {
      const key = `family\u0000${fact.familyId}`;
      if (!stamps.has(key)) {
        stamps.set(key, {
          targetType: 'family',
          targetId: fact.familyId,
          before: ctx.repo.getFamily(fact.familyId)?.updatedAt ?? now,
          after: now,
        });
      }
    }
  }
  return [...stamps.values()];
}

export function orderFamily(ctx: ServiceContext, family: FamilyRecord): FamilyRecord {
  const personById = new Map<string, PersonRecord>();
  for (const personId of new Set([
    ...family.partners,
    ...family.children,
    ...(family.partnerLinks ?? []).map((link) => link.personId),
    ...(family.childLinks ?? []).map((link) => link.childId),
  ])) {
    const person = ctx.repo.getPerson(personId);
    if (person !== undefined) {
      personById.set(personId, person);
    }
  }
  return sortFamilyLinks(family, personById);
}

function partnerIds(family: FamilyRecord): string[] {
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

export function activeChildIds(family: FamilyRecord): string[] {
  return family.childLinks !== undefined ? family.childLinks.map((link) => link.childId) : family.children;
}

export function familyMemberIdsOf(family: NewRecord<FamilyRecord>): string[] {
  return [
    ...new Set([
      ...family.partners,
      ...family.children,
      ...(family.partnerLinks ?? []).map((link) => link.personId),
      ...(family.childLinks ?? []).map((link) => link.childId),
    ]),
  ];
}

export function assertPartnerLimit(family: Pick<FamilyRecord, 'id' | 'partners' | 'partnerLinks'>): void {
  if (family.partners.length > 2 || (family.partnerLinks?.length ?? 0) > 2) {
    throw new FamilyPartnerLimitError(family.id);
  }
}

function isAncestor(ancestorId: string, personId: string, families: readonly FamilyRecord[]): boolean {
  if (ancestorId === personId) {
    return true;
  }
  const seen = new Set<string>();
  const stack = [personId];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const family of families) {
      if (!activeChildIds(family).includes(current)) {
        continue;
      }
      for (const parent of partnerIds(family)) {
        if (parent === ancestorId) {
          return true;
        }
        if (!seen.has(parent)) {
          seen.add(parent);
          stack.push(parent);
        }
      }
    }
  }
  return false;
}

export function assertFamilyAcyclic(ctx: ServiceContext, family: FamilyRecord): void {
  const graph = [...ctx.repo.listFamiliesForGraph().filter((entry) => entry.id !== family.id), family];
  for (const childId of activeChildIds(family)) {
    for (const parentId of partnerIds(family)) {
      if (isAncestor(childId, parentId, graph)) {
        throw new ParentCycleError(childId, parentId);
      }
    }
  }
}

export function familyHasCycle(family: FamilyRecord, graph: readonly FamilyRecord[]): boolean {
  for (const childId of activeChildIds(family)) {
    for (const parentId of partnerIds(family)) {
      if (isAncestor(childId, parentId, graph)) {
        return true;
      }
    }
  }
  return false;
}

function attachmentsEmpty(snapshot: AttachmentsSnapshot): boolean {
  return (
    snapshot.notes.length === 0 &&
    snapshot.citations.length === 0 &&
    snapshot.citationAttachments.length === 0 &&
    snapshot.mediaLinks.length === 0 &&
    snapshot.mediaAttachments.length === 0 &&
    snapshot.contacts.length === 0 &&
    snapshot.taskLinks.length === 0
  );
}

/** True when deleting the family would remove only its partner/child rows. */
export function familyIsDisposable(ctx: ServiceContext, family: FamilyRecord): boolean {
  if (activeChildIds(family).length > 0) {
    return false;
  }
  if (ctx.repo.listFactsForFamily(family.id).length > 0) {
    return false;
  }
  if (ctx.repo.listFactsLinkedToFamily(family.id).length > 0) {
    return false;
  }
  if (!attachmentsEmpty(ctx.repo.listAttachmentsFor('family', family.id))) {
    return false;
  }
  for (const link of family.partnerLinks ?? []) {
    if (!attachmentsEmpty(ctx.repo.listAttachmentsFor('family_partner', link.id))) {
      return false;
    }
  }
  for (const link of family.childLinks ?? []) {
    if (!attachmentsEmpty(ctx.repo.listAttachmentsFor('family_child', link.id))) {
      return false;
    }
  }
  return true;
}

export function familyChildLinksHaveAttachments(ctx: ServiceContext, family: FamilyRecord): boolean {
  return (family.childLinks ?? []).some(
    (link) => !attachmentsEmpty(ctx.repo.listAttachmentsFor('family_child', link.id)),
  );
}

export function familyDeletionOps(ctx: ServiceContext, family: FamilyRecord): Op[] {
  const attachments = ctx.repo.listAttachmentsFor('family', family.id);
  const facts = ctx.repo.listFactsForFamily(family.id);
  const linkedFacts = ctx.repo.listFactsLinkedToFamily(family.id);
  const nested: NestedAttachments[] = facts.map((fact) => ({
    targetType: 'fact',
    targetId: fact.id,
    attachments: ctx.repo.listAttachmentsFor('fact', fact.id),
  }));
  return [
    deleteFamilyOp(family, attachments, nested, facts, linkedFacts),
    ...addressDeletionOps(
      ctx,
      facts.map((fact) => fact.addressId),
    ),
  ];
}
