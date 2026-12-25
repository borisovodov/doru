import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, DangerZone, EntityViewCard, InlineError, SectionCard, useAutoSaveOnBlur } from '@doru/ui';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { ListTodo } from 'lucide-react';
import type {
  CitationRecord,
  FactRecord,
  FamilyRecord,
  NewRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
  TaskTargetLink,
  TargetRef,
} from '@doru/domain';
import { useAttachments } from '../attachments';
import { MediaSection } from '../media/MediaSection';
import { useTargetMedia } from '../media/useTargetMedia';
import { EntityTab } from '../sidebar';
import type { TaskEditorApi } from '../person/types';
import { normalizeMultilineText } from '@doru/domain';
import {
  NotesSection,
  TASK_TARGET_TYPES,
  TargetPicker,
  TaskEditorFields,
  compareLabeledOptions,
  emptyTaskDraft,
  entityUnnamedLabel,
  taskTargetLabel,
  taskDraftHasInvalidTimestamp,
  mergeTaskDraft,
  taskDraftToRecord,
  taskToDraft,
  type MediaWithPath,
  type TaskDraft,
} from '@doru/ui/domain';
import { nls } from '../nls';

export function TaskTab({
  entityId,
  tasks,
  persons,
  families,
  sources,
  places,
  repositories,
  facts,
  citations,
  media,
  api,
  onClose,
  onOpenMedia,
  onCreated,
}: {
  entityId: string;
  tasks: NewRecord<TaskRecord>[];
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  sources: NewRecord<SourceRecord>[];
  places: NewRecord<PlaceRecord>[];
  repositories: NewRecord<RepositoryRecord>[];
  facts: FactRecord[];
  citations: NewRecord<CitationRecord>[];
  media: MediaWithPath[];
  api: TaskEditorApi;
  onClose: () => void;
  onOpenMedia: (mediaId: string) => void;
  onCreated: (realId: string) => void;
}) {
  const taskId = entityId;
  const isNew = taskId.startsWith('new:');
  const record = tasks.find((task) => task.id === taskId);
  if (!isNew && !record) {
    return <p className="person-missing">{nls.t('features.tasks.notFound')}</p>;
  }
  return (
    <TaskTabBody
      record={record}
      isNew={isNew}
      tasks={tasks}
      persons={persons}
      families={families}
      sources={sources}
      places={places}
      repositories={repositories}
      facts={facts}
      citations={citations}
      media={media}
      api={api}
      onClose={onClose}
      onOpenMedia={onOpenMedia}
      onCreated={onCreated}
    />
  );
}

function TaskTabBody({
  record,
  isNew,
  tasks,
  persons,
  families,
  sources,
  places,
  repositories,
  facts,
  citations,
  media,
  api,
  onClose,
  onOpenMedia,
  onCreated,
}: {
  record: NewRecord<TaskRecord> | undefined;
  isNew: boolean;
  tasks: NewRecord<TaskRecord>[];
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  sources: NewRecord<SourceRecord>[];
  places: NewRecord<PlaceRecord>[];
  repositories: NewRecord<RepositoryRecord>[];
  facts: FactRecord[];
  citations: NewRecord<CitationRecord>[];
  media: MediaWithPath[];
  api: TaskEditorApi;
  onClose: () => void;
  onOpenMedia: (mediaId: string) => void;
  onCreated: (realId: string) => void;
}) {
  const base: NewRecord<TaskRecord> = record ?? { id: crypto.randomUUID(), text: '', targets: [] };
  const recordRef = useRef(record);
  const savedRef = useRef<NewRecord<TaskRecord>>(record ?? base);
  const submittedRef = useRef<TaskDraft | undefined>(undefined);
  const submittedRecordRef = useRef<NewRecord<TaskRecord> | undefined>(undefined);
  const submissionTokenRef = useRef<object | undefined>(undefined);
  const creatingRef = useRef(false);
  const [lastSaved, setLastSaved] = useState<NewRecord<TaskRecord> | undefined>(record);
  const [saveError, setSaveError] = useState(false);
  const [targetError, setTargetError] = useState(false);
  const [draft, setDraft] = useState<TaskDraft>(() =>
    isNew ? { ...emptyTaskDraft(), text: nls.t('features.tasks.newTask') } : taskToDraft(base),
  );
  const [newTargets, setNewTargets] = useState<TaskTargetLink[]>([]);

  // Adopt external task changes for fields that are not locally edited.
  useEffect(() => {
    if (record === undefined || record === recordRef.current) {
      return;
    }
    const previous = recordRef.current;
    recordRef.current = record;
    savedRef.current = record;
    setLastSaved(record);
    const submittedRecord = submittedRecordRef.current;
    const confirms =
      submittedRecord !== undefined &&
      JSON.stringify(taskToDraft(record)) === JSON.stringify(taskToDraft(submittedRecord));
    const submitted = confirms ? submittedRef.current : undefined;
    if (confirms) {
      submittedRef.current = undefined;
      submittedRecordRef.current = undefined;
      submissionTokenRef.current = undefined;
    }
    // A confirming refresh may carry the value the user changed after the
    // write started; merge against the submitted draft, not the old record.
    const baseDraft = submitted ?? (previous !== undefined ? taskToDraft(previous) : taskToDraft(record));
    setDraft((current) => mergeTaskDraft(current, baseDraft, taskToDraft(record)));
  }, [record]);
  const invalidTimestamp = taskDraftHasInvalidTimestamp(draft);
  const normalizedText = normalizeMultilineText(draft.text, 'text');
  const textMissing = normalizedText === undefined;
  const taskId = lastSaved?.id ?? record?.id;
  const { notes: taskNotes, refresh: refreshAttachments } = useAttachments('task', taskId, api);
  const { media: taskMedia, refresh: refreshTaskMedia } = useTargetMedia('task', taskId, media, api);
  const targets = isNew ? newTargets : ((lastSaved ?? record)?.targets ?? []);
  const displayTitle = normalizedText ?? (isNew ? nls.t('features.tasks.newTask') : entityUnnamedLabel('task'));

  const patch = (update: Partial<TaskDraft>) => {
    setSaveError(false);
    setDraft((current) => ({ ...current, ...update }));
  };

  const addTarget = async (target: TargetRef) => {
    if (isNew) {
      setNewTargets((current) => {
        if (current.some((entry) => entry.targetType === target.targetType && entry.targetId === target.targetId)) {
          return current;
        }
        return [...current, { id: crypto.randomUUID(), taskId: savedRef.current.id, ...target }];
      });
      return;
    }
    const task = lastSaved ?? record;
    if (task === undefined) {
      return;
    }
    await api.addTaskLink({ id: crypto.randomUUID(), taskId: task.id, ...target });
  };

  const removeTarget = async (target: TargetRef) => {
    if (isNew) {
      setNewTargets((current) =>
        current.filter((entry) => entry.targetType !== target.targetType || entry.targetId !== target.targetId),
      );
      return;
    }
    const task = lastSaved ?? record;
    if (task === undefined) {
      return;
    }
    const link = task.targets.find(
      (entry) => entry.targetType === target.targetType && entry.targetId === target.targetId,
    );
    if (link !== undefined) {
      await api.deleteTaskLink(link);
    }
  };

  const updateTargets = (next: TargetRef[]) => {
    const removed = targets.filter(
      (target) => !next.some((entry) => entry.targetType === target.targetType && entry.targetId === target.targetId),
    );
    const added = next.filter(
      (target) =>
        !targets.some((entry) => entry.targetType === target.targetType && entry.targetId === target.targetId),
    );
    if (removed.length === 0 && added.length === 0) {
      return;
    }
    setTargetError(false);
    void Promise.all([
      ...removed.map((target) => removeTarget(target)),
      ...added.map((target) => addTarget(target)),
    ]).catch(() => setTargetError(true));
  };

  const targetData = useMemo(
    () => ({
      persons,
      families,
      sources,
      places,
      repositories,
      facts,
      citations,
      media,
      tasks,
    }),
    [persons, families, sources, places, repositories, facts, citations, media, tasks],
  );

  const subtitleParts = [...targets]
    .map((target) => ({
      id: `${target.targetType}:${target.targetId}`,
      label: taskTargetLabel(target.targetType, target.targetId, targetData),
    }))
    .sort(compareLabeledOptions)
    .map((entry) => entry.label);

  const save = async () => {
    setSaveError(false);
    const before = savedRef.current;
    const after = taskDraftToRecord(before, draft);
    if (isNew) {
      after.targets = newTargets.map((link) => ({ ...link, taskId: after.id }));
    }
    try {
      if (isNew && lastSaved === undefined) {
        if (creatingRef.current) {
          return;
        }
        creatingRef.current = true;
        try {
          await api.addTask(after);
          onCreated(after.id);
          savedRef.current = after;
          setLastSaved(after);
        } finally {
          creatingRef.current = false;
        }
      } else {
        const submission = draft;
        const token = {};
        submissionTokenRef.current = token;
        submittedRef.current = submission;
        submittedRecordRef.current = undefined;
        try {
          await api.updateTask(before, after);
          if (submissionTokenRef.current === token) {
            submittedRecordRef.current = after;
            const currentBaseline = savedRef.current;
            const baselineDraft = taskToDraft(currentBaseline);
            if (
              currentBaseline === before ||
              JSON.stringify(baselineDraft) === JSON.stringify(taskToDraft(before)) ||
              JSON.stringify(baselineDraft) === JSON.stringify(taskToDraft(after))
            ) {
              const acknowledged: NewRecord<TaskRecord> = { ...after, targets: currentBaseline.targets };
              savedRef.current = acknowledged;
              setLastSaved(acknowledged);
            }
          }
        } catch (error) {
          if (submissionTokenRef.current === token && submittedRef.current === submission) {
            submittedRef.current = undefined;
            submittedRecordRef.current = undefined;
          }
          throw error;
        }
      }
    } catch (error) {
      setSaveError(true);
      throw error;
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: !isNew,
    isDirty: () => {
      if (taskDraftHasInvalidTimestamp(draft)) {
        return true;
      }
      const persisted = savedRef.current;
      return JSON.stringify(taskDraftToRecord(persisted, draft)) !== JSON.stringify(persisted);
    },
    isValid: () => !textMissing && !invalidTimestamp,
    save,
  });

  const remove = async () => {
    const target = lastSaved ?? base;
    await api.deleteTask(target);
  };

  const deletion = useEntityDelete(autoSave, remove, onClose);

  return (
    <EntityTab onBlur={autoSave.onBlur}>
      <EntityViewCard
        media={<ListTodo size={20} aria-hidden="true" />}
        title={displayTitle}
        subtitle={subtitleParts.length > 0 ? subtitleParts.join(' · ') : null}
        actions={
          isNew ? (
            <Button
              variant="primary"
              size="sm"
              data-autosave-skip="true"
              disabled={textMissing || invalidTimestamp}
              onClick={() => void save().catch(() => undefined)}
            >
              {nls.t('features.tree.create')}
            </Button>
          ) : undefined
        }
      />
      <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
      {isNew && saveError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      {targetError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}

      <SectionCard title={nls.t('features.tree.details')}>
        <TaskEditorFields edit={draft} onChange={patch} autoFocusText={isNew} />
      </SectionCard>
      {taskId !== undefined && (
        <>
          <MediaSection
            targetType="task"
            targetId={taskId}
            media={taskMedia}
            api={api}
            refresh={refreshTaskMedia}
            onOpenMedia={onOpenMedia}
          />
          <NotesSection
            notes={taskNotes}
            onAdd={async (text) => {
              await api.addNote({ id: crypto.randomUUID(), text, targetType: 'task', targetId: taskId });
              await refreshAttachments();
            }}
            onUpdate={async (before, after) => {
              await api.updateNote(before, after);
              await refreshAttachments();
            }}
            onDelete={async (note) => {
              await api.deleteNote(note);
              await refreshAttachments();
            }}
          />
        </>
      )}
      <SectionCard title={nls.t('features.tasks.target')}>
        <TargetPicker
          allowedTypes={TASK_TARGET_TYPES}
          value={targets}
          onChange={updateTargets}
          data={targetData}
          ariaLabel={nls.t('features.tasks.target')}
        />
      </SectionCard>
      {(!isNew || lastSaved !== undefined) && (
        <DangerZone>
          <Button
            variant="danger"
            size="sm"
            data-autosave-skip="true"
            disabled={deletion.deleting}
            onClick={deletion.deleteEntity}
          >
            {nls.t('features.tree.fact.delete')}
          </Button>
        </DangerZone>
      )}
    </EntityTab>
  );
}
