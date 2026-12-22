import { useCallback, useEffect, useState } from 'react';
import { Trash2, Unlink } from 'lucide-react';
import type { NewRecord, TaskRecord, TaskTargetLink } from '@doru/domain';
import {
  isAttachmentTargetAllowed,
  normalizeMultilineText,
  normalizeTaskPriority,
  normalizeTaskStatus,
} from '@doru/domain';
import { Button } from '../../atoms/button/Button';
import { Chip } from '../../atoms/display/Chip';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { InlineError } from '../../atoms/feedback/InlineError';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Textarea } from '../../atoms/form/Textarea';
import { AttachExisting } from '../../patterns/attach-existing/AttachExisting';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { cx } from '../../lib/cx';
import { nls } from '../../nls';
import { formatTimestamp } from '../format/format';
import styles from './TasksSection.module.css';

/** The task operations an entity editor needs for one target. */
export interface TasksSectionApi {
  getTasksFor(targetType: string, targetId: string): Promise<NewRecord<TaskRecord>[]>;
  getAllTasks(): Promise<NewRecord<TaskRecord>[]>;
  addTask(task: NewRecord<TaskRecord>): Promise<void>;
  addTaskLink(link: TaskTargetLink): Promise<void>;
  deleteTask(task: NewRecord<TaskRecord>): Promise<void>;
  deleteTaskLink(link: TaskTargetLink): Promise<void>;
  openTask?: ((taskId: string) => void) | undefined;
}

/**
 * The tasks attached to one record, with inline creation. The row opens the
 * full task tab when the host wires `openTask`; free-standing tasks stay in
 * the global Tasks view.
 */
export function TasksSection({
  targetType,
  targetId,
  api,
  canAdd = isAttachmentTargetAllowed('taskLink', targetType),
}: {
  targetType: string;
  targetId: string;
  api: TasksSectionApi;
  /** False when the target cannot own task links (a task or media link). */
  canAdd?: boolean;
}) {
  const [tasks, setTasks] = useState<NewRecord<TaskRecord>[]>([]);
  const [allTasks, setAllTasks] = useState<NewRecord<TaskRecord>[]>([]);
  const [draft, setDraft] = useState('');
  const [actionError, setActionError] = useState(false);

  const load = useCallback(async () => {
    const [loadedTasks, loadedAllTasks] = await Promise.all([
      api.getTasksFor(targetType, targetId),
      canAdd
        ? api.getAllTasks().catch(() => [] as NewRecord<TaskRecord>[])
        : Promise.resolve([] as NewRecord<TaskRecord>[]),
    ]);
    return { tasks: loadedTasks, allTasks: loadedAllTasks };
  }, [api, canAdd, targetType, targetId]);

  useEffect(() => {
    let cancelled = false;
    void load().then((loaded) => {
      if (!cancelled) {
        setTasks(loaded.tasks);
        setAllTasks(loaded.allTasks);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const reload = useCallback(async () => {
    const loaded = await load();
    setTasks(loaded.tasks);
    setAllTasks(loaded.allTasks);
  }, [load]);

  const add = async () => {
    const text = normalizeMultilineText(draft, 'text');
    if (text === undefined) {
      return;
    }
    setActionError(false);
    const id = crypto.randomUUID();
    try {
      await api.addTask({
        id,
        text,
        targets: [{ id: crypto.randomUUID(), taskId: id, targetType, targetId }],
        status: 'open',
        priority: 'medium',
      });
      setDraft('');
      await reload();
    } catch {
      setActionError(true);
    }
  };

  const attach = async (taskId: string) => {
    setActionError(false);
    try {
      await api.addTaskLink({ id: crypto.randomUUID(), taskId, targetType, targetId });
      await reload();
    } catch (error) {
      setActionError(true);
      throw error;
    }
  };

  const remove = async (task: NewRecord<TaskRecord>) => {
    const link = task.targets.find((entry) => entry.targetType === targetType && entry.targetId === targetId);
    if (link === undefined) {
      return;
    }
    setActionError(false);
    try {
      await api.deleteTaskLink(link);
      await reload();
    } catch {
      setActionError(true);
    }
  };

  const deleteTask = async (task: NewRecord<TaskRecord>) => {
    setActionError(false);
    try {
      await api.deleteTask(task);
      await reload();
    } catch {
      setActionError(true);
    }
  };

  const sorted = [...tasks].sort(
    (a, b) => Number(normalizeTaskStatus(a.status) === 'closed') - Number(normalizeTaskStatus(b.status) === 'closed'),
  );
  const linkedIds = new Set(tasks.map((task) => task.id));
  const attachable = allTasks
    .filter((task) => !linkedIds.has(task.id))
    .sort(
      (a, b) => Number(normalizeTaskStatus(a.status) === 'closed') - Number(normalizeTaskStatus(b.status) === 'closed'),
    );
  // A target that cannot own tasks (a task or media link) hides
  // the empty section; unresolved links stay visible.
  if (!canAdd && sorted.length === 0) {
    return null;
  }

  return (
    <SectionCard title={nls.t('features.tasks.title')}>
      {sorted.length === 0 && <EmptyText>{nls.t('features.tasks.empty')}</EmptyText>}
      {actionError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      <RowList>
        {sorted.map((task) => (
          <AttachmentRow
            key={task.id}
            value={
              <div className={styles['taskBody']}>
                {api.openTask === undefined ? (
                  <span className={cx(styles['taskText'], task.status === 'closed' && styles['closed'])}>
                    {task.text}
                  </span>
                ) : (
                  <Button
                    variant="link"
                    size="sm"
                    className={cx(styles['openLink'], task.status === 'closed' && styles['closedLink'])}
                    aria-label={nls.t('features.tasks.open')}
                    onClick={() => api.openTask?.(task.id)}
                  >
                    {task.text}
                  </Button>
                )}
                <span className={styles['meta']}>
                  <Chip variant="neutral">{statusLabel(task.status)}</Chip>
                  <Chip variant="neutral">{priorityLabel(task.priority)}</Chip>
                  {task.remindAt !== undefined && <Chip variant="neutral">{formatTimestamp(task.remindAt)}</Chip>}
                </span>
              </div>
            }
            actions={
              <>
                <IconButton
                  size="sm"
                  label={nls.t('features.tasks.remove')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => void remove(task)}
                />
                <IconButton
                  size="sm"
                  label={nls.t('features.tasks.delete')}
                  icon={<Trash2 size={13} aria-hidden="true" />}
                  onClick={() => void deleteTask(task)}
                />
              </>
            }
          />
        ))}
      </RowList>
      {canAdd && (
        <div className={styles['add']}>
          <Textarea
            rows={2}
            value={draft}
            placeholder={nls.t('features.tasks.newTask')}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            variant="secondary"
            disabled={normalizeMultilineText(draft, 'text') === undefined}
            onClick={() => void add()}
          >
            {nls.t('features.tasks.add')}
          </Button>
        </div>
      )}
      {canAdd && (
        <AttachExisting
          label={nls.t('features.tasks.attachExisting')}
          actionLabel={nls.t('features.tasks.attach')}
          options={attachable.map((task) => ({
            id: task.id,
            label: task.text.length > 60 ? `${task.text.slice(0, 60)}…` : task.text,
          }))}
          onAttach={attach}
        />
      )}
    </SectionCard>
  );
}

function statusLabel(status: string | undefined): string {
  const canonical = normalizeTaskStatus(status);
  if (canonical === 'closed') {
    return nls.t('features.tasks.statusClosed');
  }
  if (canonical === 'waiting') {
    return nls.t('features.tasks.statusWaiting');
  }
  if (canonical === 'in-progress') {
    return nls.t('features.tasks.statusInProgress');
  }
  return nls.t('features.tasks.statusOpen');
}

function priorityLabel(priority: string | undefined): string {
  const canonical = normalizeTaskPriority(priority);
  if (canonical === 'low') {
    return nls.t('features.tasks.priorityLow');
  }
  if (canonical === 'high') {
    return nls.t('features.tasks.priorityHigh');
  }
  return nls.t('features.tasks.priorityMedium');
}
