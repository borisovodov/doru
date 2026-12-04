import type {
  AddressRecord,
  AssociationRecord,
  CitationRecord,
  FactRecord,
  FamilyRecord,
  MediaRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  SubmitterRecord,
  TaskRecord,
} from '@doru/core';
import { ListTodo } from 'lucide-react';
import { normalizeTaskPriority, normalizeTaskStatus } from '@doru/core/model';
import { formatTimestamp } from '../format/format';
import { Chip } from '../../atoms/display/Chip';
import { cx } from '../../lib/cx';
import { EntityRow } from '../../patterns/entity-row/EntityRow';
import { SideBarEmpty } from '../../patterns/side-bar-empty/SideBarEmpty';
import { SideBarList } from '../../patterns/side-bar-list/SideBarList';
import { nls } from '../../nls';
import { createTaskTargetLabeler, type TaskTargetData } from './taskTargets';
import styles from './TasksView.module.css';

/**
 * The Tasks sidebar view: the read-only task list. A click opens the task
 * tab; the plus button opens the new-task tab.
 */
export function TasksView({
  tasks,
  persons,
  families,
  sources,
  places,
  repositories,
  facts,
  citations,
  media,
  submitters,
  addresses,
  associations,
  photos,
  onOpenTask,
  selectedId,
}: {
  tasks: TaskRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  sources: SourceRecord[];
  places: PlaceRecord[];
  repositories: RepositoryRecord[];
  facts: FactRecord[];
  citations: CitationRecord[];
  media: MediaRecord[];
  submitters: SubmitterRecord[];
  addresses: AddressRecord[];
  associations: AssociationRecord[];
  /** Task id → primary media URL, when the task has attached media. */
  photos?: ReadonlyMap<string, string> | undefined;
  onOpenTask: (taskId: string) => void;
  /** The task whose tab is active, highlighted as the current row. */
  selectedId?: string | undefined;
}) {
  const targetData: TaskTargetData = {
    persons,
    families,
    sources,
    places,
    repositories,
    facts,
    citations,
    media,
    submitters,
    addresses,
    associations,
    tasks,
  };
  const targetLabel = createTaskTargetLabeler(targetData);
  const isClosed = (task: TaskRecord) => normalizeTaskStatus(task.status) === 'closed';
  const sorted = [...tasks].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));

  return (
    <div className={styles['tasksView']}>
      {sorted.length === 0 ? (
        <SideBarEmpty>{nls.t('features.tasks.empty')}</SideBarEmpty>
      ) : (
        <SideBarList>
          {sorted.map((task) => {
            const related = task.targets.map((link) => targetLabel(link.targetType, link.targetId));
            const photo = photos?.get(task.id);
            return (
              <li key={task.id}>
                <EntityRow
                  selected={task.id === selectedId}
                  icon={<ListTodo size={15} aria-hidden="true" />}
                  {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
                  title={
                    <span className={cx(styles['taskRowText'], isClosed(task) && styles['closed'])}>{task.text}</span>
                  }
                  subtitle={related.length > 0 ? related.join(' · ') : null}
                  meta={
                    <span className={styles['taskRowMeta']}>
                      <Chip variant="neutral">{priorityLabel(task.priority)}</Chip>
                      {task.remindAt !== undefined && <Chip variant="neutral">{formatTimestamp(task.remindAt)}</Chip>}
                    </span>
                  }
                  onClick={() => onOpenTask(task.id)}
                />
              </li>
            );
          })}
        </SideBarList>
      )}
    </div>
  );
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
