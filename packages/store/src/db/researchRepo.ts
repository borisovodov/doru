import type { DatabaseSync } from 'node:sqlite';
import {
  normalizeTaskPriority,
  normalizeTaskStatus,
  stampStoredRecord,
  type NewRecord,
  type TaskRecord,
  type TaskTargetLink,
} from '@doru/domain';
import type { TransactionScope } from './transaction';

/** The research layer: tasks. */
export class ResearchRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  // tasks -----------------------------------------------------------------------

  insertTask(task: NewRecord<TaskRecord>): void {
    const stamped = stampStoredRecord<TaskRecord>(task);
    this.transactions.run(() => {
      this.db
        .prepare(
          `INSERT INTO task (id, text, priority, status, created_at, updated_at, remind_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...taskParams(stamped));
      for (const link of task.targets) {
        if (link.taskId !== task.id) {
          throw new Error(`task link ${link.id} belongs to ${link.taskId}, not ${task.id}`);
        }
        this.insertTaskLink(link);
      }
    });
  }

  updateTask(task: NewRecord<TaskRecord>): void {
    this.transactions.run(() => {
      const current = this.db.prepare('SELECT created_at, updated_at FROM task WHERE id = ?').get(task.id) as
        | { created_at: number; updated_at: number }
        | undefined;
      if (current === undefined) {
        throw new Error(`task ${task.id} no longer exists`);
      }
      const stamped = stampStoredRecord<TaskRecord>(task, {
        createdAt: current.created_at,
        updatedAt: current.updated_at,
      });
      this.db
        .prepare(
          `UPDATE task SET text = ?, priority = ?, status = ?, created_at = ?, updated_at = ?,
             remind_at = ? WHERE id = ?`,
        )
        .run(...taskParams(stamped).slice(1), stamped.id);
    });
  }

  deleteTask(id: string): boolean {
    return this.db.prepare('DELETE FROM task WHERE id = ?').run(id).changes > 0;
  }

  getTask(id: string): TaskRecord | undefined {
    const row = this.db.prepare(`${taskSelect} WHERE id = ?`).get(id) as TaskRow | undefined;
    return row === undefined ? undefined : this.hydrateTasks([row])[0];
  }

  listTasks(): TaskRecord[] {
    const rows = this.db.prepare(taskSelect).all() as unknown as TaskRow[];
    return this.hydrateTasks(rows);
  }

  listTasksFor(targetType: string, targetId: string): TaskRecord[] {
    const rows = this.db
      .prepare(
        `${taskSelect}
         JOIN task_link ON task_link.task_id = task.id
         WHERE task_link.target_type = ? AND task_link.target_id = ?
         ORDER BY task.id`,
      )
      .all(targetType, targetId) as unknown as TaskRow[];
    return this.hydrateTasks(rows);
  }

  listTaskLinksFor(targetType: string, targetId: string): TaskTargetLink[] {
    const rows = this.db
      .prepare(
        `SELECT id, task_id, target_type, target_id FROM task_link
         WHERE target_type = ? AND target_id = ? ORDER BY id`,
      )
      .all(targetType, targetId) as unknown as TaskLinkRow[];
    return rows.map(rowToTaskLink);
  }

  insertTaskLink(link: TaskTargetLink): void {
    this.db
      .prepare('INSERT INTO task_link (id, task_id, target_type, target_id) VALUES (?, ?, ?, ?)')
      .run(link.id, link.taskId, link.targetType, link.targetId);
  }

  deleteTaskLink(id: string): boolean {
    return this.db.prepare('DELETE FROM task_link WHERE id = ?').run(id).changes > 0;
  }

  getTaskLink(id: string): TaskTargetLink | undefined {
    const row = this.db.prepare('SELECT id, task_id, target_type, target_id FROM task_link WHERE id = ?').get(id) as
      | TaskLinkRow
      | undefined;
    return row === undefined ? undefined : rowToTaskLink(row);
  }

  deleteTaskLinksFor(targetType: string, targetId: string): void {
    this.db.prepare('DELETE FROM task_link WHERE target_type = ? AND target_id = ?').run(targetType, targetId);
  }

  private hydrateTasks(rows: TaskRow[]): TaskRecord[] {
    const links = this.taskLinksFor(rows.map((row) => row.id));
    return rows.map((row) => ({
      id: row.id,
      text: row.text,
      targets: links.get(row.id) ?? [],
      priority: row.priority,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      remindAt: row.remind_at ?? undefined,
    }));
  }

  private taskLinksFor(taskIds: string[]): Map<string, TaskTargetLink[]> {
    const byTask = new Map<string, TaskTargetLink[]>();
    if (taskIds.length === 0) {
      return byTask;
    }
    const placeholders = taskIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, task_id, target_type, target_id FROM task_link
         WHERE task_id IN (${placeholders}) ORDER BY id`,
      )
      .all(...taskIds) as unknown as TaskLinkRow[];
    for (const row of rows) {
      const links = byTask.get(row.task_id) ?? [];
      links.push(rowToTaskLink(row));
      byTask.set(row.task_id, links);
    }
    return byTask;
  }
}

interface TaskRow {
  id: string;
  text: string;
  priority: string;
  status: string;
  created_at: number;
  updated_at: number;
  remind_at: number | null;
}

interface TaskLinkRow {
  id: string;
  task_id: string;
  target_type: string;
  target_id: string;
}

const taskSelect = `SELECT task.id, task.text, task.priority, task.status,
  task.created_at, task.updated_at, task.remind_at
  FROM task`;

function taskParams(task: TaskRecord): Array<string | number | null> {
  return [
    task.id,
    task.text,
    normalizeTaskPriority(task.priority),
    normalizeTaskStatus(task.status),
    task.createdAt,
    task.updatedAt,
    task.remindAt ?? null,
  ];
}

function rowToTaskLink(row: TaskLinkRow): TaskTargetLink {
  return {
    id: row.id,
    taskId: row.task_id,
    targetType: row.target_type,
    targetId: row.target_id,
  };
}
