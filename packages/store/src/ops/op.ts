import type { RecordRepository } from '../db/repository';
import type { AttachmentsSnapshot } from '@doru/domain';

/** Attachments of a nested entity (a fact, a citation, …) captured for undo. */
export interface NestedAttachments {
  targetType: string;
  targetId: string;
  attachments: AttachmentsSnapshot;
}

/** Attachments re-targeted when an edit folds one row into another. */
export interface AttachmentTransfer {
  fromType: string;
  fromId: string;
  toType: string;
  toId: string;
  attachments: AttachmentsSnapshot;
  /** Task links left on the source because the destination already links the same task. */
  skippedTaskLinks?: AttachmentsSnapshot['taskLinks'] | undefined;
  /** Media links removed from the source because the destination already links the same media. */
  skippedMediaLinks?: AttachmentsSnapshot['mediaLinks'] | undefined;
}

export interface MutationContext {
  repo: RecordRepository;
}

/**
 * Redo-dependency metadata: delete ops identify the target they remove, and
 * created ops identify the row they create, so dependent redo entries can be
 * pruned when an op can no longer be replayed.
 */
export interface OpChange {
  targetType: string;
  targetId: string;
  kind: 'created' | 'changed';
}

export interface Op {
  readonly id: string;
  readonly kind: string;
  readonly timestamp: string;
  readonly change?: OpChange;
  apply(ctx: MutationContext): void;
  inverse(ctx: MutationContext): void;
  /**
   * Whether redoing a destructive op is still safe: a concurrent writer may
   * have added rows that `apply` would cascade away and `inverse` cannot
   * restore. Ops leave this unset when redo always replays exactly.
   */
  redoSafe?(ctx: MutationContext): boolean;
  /** Snapshot trees that a successful apply should bind to its removal set. */
  snapshots?: AttachmentsSnapshot[];
  /**
   * Re-captures guards that can only be observed after a composed inverse has
   * restored all the rows referring to this op's target (private addresses
   * are restored before their owner).
   */
  refreshUndoBaseline?(ctx: MutationContext): void;
  /** Entity ids this op cannot replay without (dropped redo cascades to them). */
  dependsOn?: string[];
}

/** Attaches a redo-safety check to an op without repeating its shape. */
export function withRedoSafe(op: Op, redoSafe: NonNullable<Op['redoSafe']>): Op {
  return { ...op, redoSafe };
}

/**
 * Runs several ops as one undo step. The last op owns the reported change;
 * the inverse replays in reverse order so restored owners see their restored
 * child rows (used for private addresses deleted with their owner).
 */
export function composeOps(ops: readonly Op[]): Op | undefined {
  if (ops.length === 0) {
    return undefined;
  }
  if (ops.length === 1) {
    return ops[0];
  }
  const primary = ops[0];
  const snapshots = ops.flatMap((op) => op.snapshots ?? []);
  const dependsOn = [...new Set(ops.flatMap((op) => op.dependsOn ?? []))];
  return {
    id: crypto.randomUUID(),
    kind: ops.map((op) => op.kind).join('+'),
    timestamp: new Date().toISOString(),
    ...(primary?.change !== undefined ? { change: primary.change } : {}),
    apply(ctx) {
      for (const op of ops) {
        op.apply(ctx);
      }
    },
    inverse(ctx) {
      for (let index = ops.length - 1; index >= 0; index -= 1) {
        ops[index]?.inverse(ctx);
      }
      for (const op of ops) {
        op.refreshUndoBaseline?.(ctx);
      }
    },
    redoSafe(ctx) {
      return ops.every((op) => op.redoSafe === undefined || op.redoSafe(ctx));
    },
    ...(snapshots.length > 0 ? { snapshots } : {}),
    ...(dependsOn.length > 0 ? { dependsOn } : {}),
  };
}

export class OpQueue {
  private readonly undoStack: Op[] = [];
  private readonly redoStack: Op[] = [];

  constructor(private readonly onWrite?: () => void) {}

  /** Signals a committed write that bypasses the undo stack (bulk import). */
  markWritten(): void {
    this.onWrite?.();
  }

  apply(op: Op, ctx: MutationContext): void {
    op.apply(ctx);
    this.push(op);
  }

  /** Publishes an operation whose database mutation already committed. */
  push(op: Op): void {
    this.undoStack.push(op);
    this.redoStack.length = 0;
    this.onWrite?.();
  }

  undo(ctx: MutationContext): Op | undefined {
    const op = this.undoStack[this.undoStack.length - 1];
    if (!op) {
      return undefined;
    }
    op.inverse(ctx);
    this.commitUndo();
    return op;
  }

  /**
   * Replays the top redo entry. A rejected entry is dropped so it cannot
   * block the ones below it; the caller gets it back in `blocked`.
   */
  redo(ctx: MutationContext): { op?: Op; blocked?: Op } | undefined {
    const op = this.redoStack[this.redoStack.length - 1];
    if (!op) {
      return undefined;
    }
    if (op.redoSafe !== undefined && !op.redoSafe(ctx)) {
      this.discardRedo(op);
      return { blocked: op };
    }
    op.apply(ctx);
    this.commitRedo();
    return { op };
  }

  /**
   * Moves the top undo entry to the redo stack. Callers that run the inverse
   * in their own transaction invoke this only after COMMIT succeeds; a failed
   * replay or commit leaves the history untouched so the user can retry.
   */
  commitUndo(): Op | undefined {
    const op = this.undoStack.pop();
    if (op !== undefined) {
      this.redoStack.push(op);
      this.onWrite?.();
    }
    return op;
  }

  /** Moves the top redo entry back to the undo stack after a committed apply. */
  commitRedo(): Op | undefined {
    const op = this.redoStack.pop();
    if (op !== undefined) {
      this.undoStack.push(op);
      this.onWrite?.();
    }
    return op;
  }

  /**
   * Drops the top redo entry when replaying it would discard newer data,
   * together with entries that depend on the entity it would have created.
   */
  discardRedo(blocked?: Op): Op | undefined {
    const dropped = this.redoStack.pop();
    const created = blocked?.change?.targetId;
    if (created === undefined) {
      return dropped;
    }
    const unavailable = new Set([created]);
    let changed = true;
    while (changed) {
      changed = false;
      for (let index = this.redoStack.length - 1; index >= 0; index -= 1) {
        const candidate = this.redoStack[index] as Op;
        if (candidate.dependsOn?.some((id) => unavailable.has(id)) !== true) {
          continue;
        }
        this.redoStack.splice(index, 1);
        changed = true;
        if (candidate.change?.kind === 'created') {
          unavailable.add(candidate.change.targetId);
        }
      }
    }
    return dropped;
  }

  /** Drops the top undo entry when its inverse can no longer apply. */
  discardUndo(): Op | undefined {
    return this.undoStack.pop();
  }

  /** The op that `undo` would invert, without touching the stacks. */
  peekUndo(): Op | undefined {
    return this.undoStack[this.undoStack.length - 1];
  }

  /** The op that `redo` would re-apply, without touching the stacks. */
  peekRedo(): Op | undefined {
    return this.redoStack[this.redoStack.length - 1];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }
}
