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
  TitleRecord,
  TaskRecord,
} from '@doru/core';
import { normalizeTaskPriority, normalizeTaskStatus } from '@doru/core/model';
import { formatTimestamp } from '../format/format';
import { Chip } from '../../atoms/display/Chip';
import { cx } from '../../lib/cx';
import { SideBarEmpty } from '../../patterns/side-bar-empty/SideBarEmpty';
import { SideBarList } from '../../patterns/side-bar-list/SideBarList';
import { nls } from '../../nls';
import { createTaskTargetLabeler, resolveTargetRecord, type TaskTargetData } from './taskTargets';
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
  titles,
  facts,
  citations,
  media,
  submitters,
  addresses,
  associations,
  onOpenTask,
  onOpenPerson,
  onOpenFamily,
  onOpenSource,
  onOpenPlace,
  onOpenRepository,
  onOpenSubmitter,
  onOpenAddress,
  onOpenMedia,
  onOpenTitle,
  selectedId,
}: {
  tasks: TaskRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  sources: SourceRecord[];
  places: PlaceRecord[];
  repositories: RepositoryRecord[];
  titles: TitleRecord[];
  facts: FactRecord[];
  citations: CitationRecord[];
  media: MediaRecord[];
  submitters: SubmitterRecord[];
  addresses: AddressRecord[];
  associations: AssociationRecord[];
  onOpenTask: (taskId: string) => void;
  onOpenPerson: (personId: string) => void;
  onOpenFamily: (familyId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onOpenPlace: (placeId: string) => void;
  onOpenRepository: (repositoryId: string) => void;
  onOpenSubmitter: (submitterId: string) => void;
  onOpenAddress: (addressId: string) => void;
  onOpenMedia: (mediaId: string) => void;
  onOpenTitle: (titleId: string) => void;
  /** The task whose tab is active, highlighted as the current row. */
  selectedId?: string | undefined;
}) {
  const targetData: TaskTargetData = {
    persons,
    families,
    sources,
    places,
    repositories,
    titles,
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

  const target = (targetType: string, id: string): { label: string; open: (() => void) | undefined } => {
    const resolved = resolveTargetRecord({ targetType, targetId: id }, targetData);
    if (resolved === undefined) {
      return { label: targetLabel(targetType, id), open: undefined };
    }
    const open = (): void => {
      switch (resolved.targetType) {
        case 'person':
          onOpenPerson(resolved.targetId);
          break;
        case 'family':
          onOpenFamily(resolved.targetId);
          break;
        case 'source':
          onOpenSource(resolved.targetId);
          break;
        case 'media':
          onOpenMedia(resolved.targetId);
          break;
        case 'place':
          onOpenPlace(resolved.targetId);
          break;
        case 'repository':
          onOpenRepository(resolved.targetId);
          break;
        case 'submitter':
          onOpenSubmitter(resolved.targetId);
          break;
        case 'address':
          onOpenAddress(resolved.targetId);
          break;
        case 'task':
          onOpenTask(resolved.targetId);
          break;
        case 'title':
          onOpenTitle(resolved.targetId);
          break;
        default:
          break;
      }
    };
    return { label: targetLabel(targetType, id), open };
  };

  return (
    <div className={styles['tasksView']}>
      {sorted.length === 0 ? (
        <SideBarEmpty>{nls.t('features.tasks.empty')}</SideBarEmpty>
      ) : (
        <SideBarList>
          {sorted.map((task) => {
            const related = task.targets.map((link) => ({
              key: `${link.targetType}:${link.targetId}`,
              ...target(link.targetType, link.targetId),
            }));
            return (
              <li key={task.id} className={cx(styles['taskItem'], task.id === selectedId && styles['selected'])}>
                <div className={styles['taskRow']}>
                  <button
                    type="button"
                    className={styles['taskOpen']}
                    aria-current={task.id === selectedId ? 'true' : undefined}
                    onClick={() => onOpenTask(task.id)}
                  >
                    <span className={cx(styles['taskRowText'], isClosed(task) && styles['closed'])}>{task.text}</span>
                    <span className={styles['taskRowMeta']}>
                      <Chip variant="neutral">{priorityLabel(task.priority)}</Chip>
                      {task.remindAt !== undefined && <Chip variant="neutral">{formatTimestamp(task.remindAt)}</Chip>}
                    </span>
                  </button>
                  {related.map((entry) =>
                    entry.open === undefined ? (
                      <Chip key={entry.key} variant="neutral">
                        {entry.label}
                      </Chip>
                    ) : (
                      <button
                        key={entry.key}
                        type="button"
                        className={cx(styles['taskChip'], styles['taskChipLink'])}
                        onClick={entry.open}
                      >
                        {entry.label}
                      </button>
                    ),
                  )}
                </div>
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
