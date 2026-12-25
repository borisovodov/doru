import { useEffect, useRef, useState } from 'react';
import { FileImage } from 'lucide-react';
import {
  isExternalMediaPath,
  isImagePath,
  normalizeText,
  type NewRecord,
  type SourceRecord,
  type TargetRef,
  MEDIA_LINK_TARGET_TYPES,
} from '@doru/domain';
import {
  Button,
  DangerZone,
  EntityViewCard,
  Field,
  InlineError,
  Input,
  SectionCard,
  useAutoSaveOnBlur,
} from '@doru/ui';
import {
  DateEditor,
  NotesSection,
  SourcesSection,
  TargetPicker,
  TasksSection,
  dateDraftsEqual,
  fromDateDraft,
  mediaLabel,
  toDateDraft,
} from '@doru/ui/domain';
import { CitationAttachments, useAttachments } from '../attachments';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { EntityTab } from '../sidebar';
import type { AttachmentsApi, MediaAdminApi } from '../person/types';
import { nls } from '../nls';
import { type MediaWithPath } from '@doru/ui/domain';
import './MediaTab.css';

type MediaDraftSnapshot = {
  title: string;
  date: ReturnType<typeof toDateDraft>;
};

type MediaDirtyFields = {
  title: boolean;
  date: boolean;
};

function normalizedMediaTitle(value: string): string {
  return normalizeText(value, 'title') ?? '';
}

export function MediaTab({
  entityId,
  media,
  api,
  attachmentsApi,
  sources,
  onClose,
}: {
  entityId: string;
  media: MediaWithPath[];
  api: MediaAdminApi;
  attachmentsApi: AttachmentsApi;
  sources: NewRecord<SourceRecord>[];
  onClose: () => void;
}) {
  const mediaId = entityId;
  const record = media.find((entry) => entry.id === mediaId);
  if (!record) {
    return <p className="person-missing">{nls.t('features.tree.media.notFound')}</p>;
  }
  return (
    <MediaTabBody
      key={record.id}
      record={record}
      api={api}
      attachmentsApi={attachmentsApi}
      sources={sources}
      onClose={onClose}
    />
  );
}

function MediaTabBody({
  record,
  api,
  attachmentsApi,
  sources,
  onClose,
}: {
  record: MediaWithPath;
  api: MediaAdminApi;
  attachmentsApi: AttachmentsApi;
  sources: NewRecord<SourceRecord>[];
  onClose: () => void;
}) {
  const {
    notes: mediaNotes,
    citations: mediaCitations,
    refresh: refreshAttachments,
  } = useAttachments('media', record.id, attachmentsApi);
  const [title, setTitle] = useState(record.title ?? '');
  const [date, setDate] = useState(() => toDateDraft(record.date));
  const [linkError, setLinkError] = useState(false);
  const [linkPending, setLinkPending] = useState(false);
  const [committedTargets, setCommittedTargets] = useState<{
    targets: TargetRef[];
    record: MediaWithPath;
  } | null>(null);
  const attachMediaToTargets = api.attachMediaToTargets;
  const recordTargets: TargetRef[] = (record.links ?? []).map((link) => ({
    targetType: link.targetType,
    targetId: link.targetId,
  }));
  const relatedTargets =
    committedTargets !== null && committedTargets.record === record ? committedTargets.targets : recordTargets;
  const recordRef = useRef(record);
  const baselineRef = useRef<MediaWithPath>(record);
  const savedRef = useRef<MediaWithPath>(record);
  const savedMetadataRef = useRef<MediaWithPath>(record);
  const submittedRef = useRef<MediaDraftSnapshot | undefined>(undefined);
  const submissionTokenRef = useRef<object | undefined>(undefined);
  const submittedDirtyRef = useRef<MediaDirtyFields | undefined>(undefined);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const queuedRecordRef = useRef<MediaWithPath>(record);
  const pendingSavesRef = useRef(0);
  const metadataRef = useRef({ title, date });

  useEffect(() => {
    metadataRef.current = { title, date };
  }, [title, date]);

  useEffect(() => {
    if (record === recordRef.current) {
      return;
    }
    const previous = recordRef.current;
    recordRef.current = record;
    const submitted = submittedRef.current;
    const dirty = submittedDirtyRef.current;
    // A refresh that still carries pre-write values (or any unrelated
    // snapshot) must not replace a draft whose write is still pending; wait
    // until the incoming record reflects the submitted fields.
    if (submitted !== undefined && dirty !== undefined && !mediaRecordHasSubmission(record, submitted, dirty)) {
      return;
    }
    submittedRef.current = undefined;
    submittedDirtyRef.current = undefined;
    savedRef.current = record;
    savedMetadataRef.current = record;
    if (submitted === undefined && mediaMetadataMatches(metadataRef.current, previous)) {
      baselineRef.current = record;
      setTitle(record.title ?? '');
      setDate(toDateDraft(record.date));
      return;
    }
    // Keep the user's edits, but advance the baseline for every field they
    // did not touch so a later save reads those values from the current row.
    const draft = metadataRef.current;
    const base =
      submitted ??
      ({
        title: baselineRef.current.title ?? '',
        date: toDateDraft(baselineRef.current.date),
      } as const);
    const refreshed: MediaWithPath = { ...record };
    if (normalizedMediaTitle(draft.title) === normalizedMediaTitle(base.title)) {
      refreshed.title = record.title;
      setTitle(record.title ?? '');
    }
    if (mediaDateDraftPairEqual(draft.date, base.date, baselineRef.current.date)) {
      refreshed.date = record.date;
      setDate(toDateDraft(record.date));
    }
    baselineRef.current = refreshed;
  }, [record]);

  /**
   * Merges a refresh that arrived while a write was pending. Fields this
   * submission did not touch adopt the refreshed values; edited fields keep
   * the draft (or the just-written value after a successful save) so a retry
   * still sends the user's change.
   */
  const reconcileAfterRefresh = (
    latest: MediaWithPath,
    base: MediaWithPath,
    dirty: MediaDirtyFields,
    submitted: MediaDraftSnapshot,
  ): MediaWithPath => {
    const refreshed: MediaWithPath = { ...latest };
    const draft = metadataRef.current;
    if (!dirty.title) {
      if (draft.title === submitted.title) {
        setTitle(latest.title ?? '');
      }
    } else {
      refreshed.title = base.title;
    }
    if (!dirty.date) {
      if (JSON.stringify(draft.date) === JSON.stringify(submitted.date)) {
        setDate(toDateDraft(latest.date));
      }
    } else {
      refreshed.date = base.date;
    }
    baselineRef.current = refreshed;
    return refreshed;
  };

  const performSave = async (
    submission: MediaDraftSnapshot,
    base: MediaWithPath,
    baseDraft: MediaDraftSnapshot,
  ): Promise<void> => {
    const token = {};
    submissionTokenRef.current = token;
    submittedRef.current = submission;
    const submittedTitle = normalizedMediaTitle(submission.title);
    const dirty: MediaDirtyFields = {
      title: submittedTitle !== normalizedMediaTitle(baseDraft.title),
      date: !mediaDateDraftEqual(submission.date, base.date),
    };
    submittedDirtyRef.current = dirty;
    // Use the latest saved state even while the refreshed prop is pending.
    const current = savedRef.current;
    const next: MediaWithPath = { ...current };
    if (dirty.title) {
      next.title = submittedTitle || undefined;
    }
    if (!mediaDateDraftEqual(submission.date, base.date)) {
      next.date = fromDateDraft(submission.date, current.date);
    }
    const recordBeforeSave = recordRef.current;
    try {
      await api.updateMedia(current, next);
    } catch (error) {
      if (submissionTokenRef.current === token) {
        if (recordRef.current !== recordBeforeSave) {
          // A refresh arrived while the write was pending; retry from the
          // latest stored record so files added meanwhile are not dropped.
          savedRef.current = recordRef.current;
          savedMetadataRef.current = recordRef.current;
          reconcileAfterRefresh(recordRef.current, base, dirty, submission);
        }
        if (submittedRef.current === submission) {
          submittedRef.current = undefined;
          submittedDirtyRef.current = undefined;
          queuedRecordRef.current = savedRef.current;
        }
      }
      throw error;
    }
    // The write settled: retire only this save's submission gate, so an
    // older completion cannot clear a newer overlapping save.
    if (submissionTokenRef.current === token) {
      submittedRef.current = undefined;
      submittedDirtyRef.current = undefined;
      if (recordRef.current === recordBeforeSave) {
        baselineRef.current = next;
        savedRef.current = next;
        savedMetadataRef.current = next;
      } else {
        const refreshed = reconcileAfterRefresh(recordRef.current, next, dirty, submission);
        savedRef.current = refreshed;
        savedMetadataRef.current = refreshed;
      }
    }
  };

  const save = (): Promise<void> => {
    // Capture the click-time draft. Queued saves compare against the previous
    // submission, so a reversal (B then A) is not compared with stale A.
    const submission: MediaDraftSnapshot = {
      title,
      date,
    };
    if (pendingSavesRef.current === 0) {
      queuedRecordRef.current = savedRef.current;
    }
    const base = queuedRecordRef.current;
    const baseDraft: MediaDraftSnapshot = {
      title: base.title ?? '',
      date: toDateDraft(base.date),
    };
    const desired: MediaWithPath = { ...base };
    const submittedTitle = normalizedMediaTitle(submission.title);
    if (submittedTitle !== normalizedMediaTitle(baseDraft.title)) {
      desired.title = submittedTitle || undefined;
    }
    if (!mediaDateDraftEqual(submission.date, base.date)) {
      desired.date = fromDateDraft(submission.date, base.date);
    }
    queuedRecordRef.current = desired;
    pendingSavesRef.current += 1;
    const task: Promise<void> = saveChainRef.current
      .then(() => performSave(submission, base, baseDraft))
      .finally(() => {
        pendingSavesRef.current -= 1;
      });
    saveChainRef.current = task.catch(() => undefined);
    return task;
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: true,
    isDirty: () => !mediaMetadataMatches(metadataRef.current, savedMetadataRef.current),
    save,
  });

  const deleteMedia = async () => {
    await api.deleteMedia(record);
  };

  const deletion = useEntityDelete(autoSave, deleteMedia, onClose);

  const remove = () => {
    if (deletion.deleting || !window.confirm(nls.t('features.tree.media.deleteConfirm'))) {
      return;
    }
    deletion.deleteEntity();
  };

  const updateRelatedTargets = async (previous: TargetRef[], next: TargetRef[]): Promise<void> => {
    if (linkPending) {
      return;
    }
    setLinkError(false);
    setLinkPending(true);
    try {
      // The renderer may hold an optimistic projection after a failed tree
      // refresh. Read the committed rows so removing an optimistic target can
      // still detach the link that was actually persisted.
      const current = await api.getMedia(record.id);
      const currentLinks = current?.links ?? record.links ?? [];
      const key = (target: TargetRef) => `${target.targetType}\u0000${target.targetId}`;
      const currentKeys = new Set(currentLinks.map((link) => key(link)));
      const previousKeys = new Set(previous.map(key));
      const nextKeys = new Set(next.map(key));
      const added = next.filter((target) => !previousKeys.has(key(target)) && !currentKeys.has(key(target)));
      // Detach only links that were visible before this edit; committed links
      // not shown by the picker must stay attached.
      const removed = currentLinks.filter((link) => previousKeys.has(key(link)) && !nextKeys.has(key(link)));
      const addedKeys = new Set(added.map(key));
      const committed = next.filter((target) => currentKeys.has(key(target)) || addedKeys.has(key(target)));
      if (added.length === 0 && removed.length === 0) {
        // Another editor may already have detached a displayed target; keep
        // the picker aligned with the links that still exist.
        setCommittedTargets({ targets: committed, record });
        return;
      }
      if (added.length > 0) {
        if (attachMediaToTargets !== undefined) {
          await attachMediaToTargets(record.id, added);
        } else {
          await Promise.all(
            added.map((target) =>
              api.attachMedia({
                id: crypto.randomUUID(),
                mediaId: record.id,
                targetType: target.targetType,
                targetId: target.targetId,
              }),
            ),
          );
        }
      }
      await Promise.all(removed.map((link) => api.detachMedia(link)));
      setCommittedTargets({ targets: committed, record });
    } catch {
      setLinkError(true);
    } finally {
      setLinkPending(false);
    }
  };

  const external = isExternalMediaPath(record.path);
  const hasPreview = !external && record.absolutePath !== '' && isImagePath(record.path);
  const displayTitle = mediaLabel({ title: normalizedMediaTitle(title) || undefined });
  return (
    <EntityTab onBlur={autoSave.onBlur}>
      <EntityViewCard
        media={
          hasPreview ? (
            <img
              className="media-tab-preview"
              src={`doru-media://local/?path=${encodeURIComponent(record.absolutePath)}`}
              alt={displayTitle}
            />
          ) : (
            <FileImage size={20} aria-hidden="true" />
          )
        }
        title={displayTitle}
        subtitle={null}
      />
      <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
      {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}

      <SectionCard title={nls.t('features.tree.media.details')}>
        <Field label={nls.t('features.tree.media.titleField')}>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <DateEditor label={nls.t('features.tree.media.date')} value={date} onChange={setDate} />
      </SectionCard>

      <NotesSection
        notes={mediaNotes}
        onAdd={async (text) => {
          await attachmentsApi.addNote({ id: crypto.randomUUID(), text, targetType: 'media', targetId: record.id });
          await refreshAttachments();
        }}
        onUpdate={async (before, after) => {
          await attachmentsApi.updateNote(before, after);
          await refreshAttachments();
        }}
        onDelete={async (note) => {
          await attachmentsApi.deleteNote(note);
          await refreshAttachments();
        }}
      />
      <SourcesSection
        targetType="media"
        targetId={record.id}
        sources={sources}
        citations={mediaCitations}
        refresh={refreshAttachments}
        onAddSource={attachmentsApi.addSource}
        onAttachSource={attachmentsApi.attachSource}
        onDetachCitation={attachmentsApi.detachCitation}
        onUpdateCitation={attachmentsApi.updateCitation}
        onOpenSource={(sourceId) => api.openSource?.(sourceId)}
        renderCitationAttachments={(citation) => <CitationAttachments citation={citation} api={attachmentsApi} />}
      />
      <TasksSection targetType="media" targetId={record.id} api={attachmentsApi} />
      <SectionCard title={nls.t('features.tasks.target')}>
        <TargetPicker
          allowedTypes={MEDIA_LINK_TARGET_TYPES}
          value={relatedTargets}
          onChange={(next) => void updateRelatedTargets(relatedTargets, next)}
          disabled={linkPending}
          ariaLabel={nls.t('features.tasks.target')}
        />
        {linkError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      </SectionCard>
      <DangerZone>
        <Button variant="danger" size="sm" data-autosave-skip="true" disabled={deletion.deleting} onClick={remove}>
          {nls.t('features.tree.fact.delete')}
        </Button>
      </DangerZone>
    </EntityTab>
  );
}

/** True when the stored record already contains every submitted (dirty) field. */
function mediaRecordHasSubmission(
  record: MediaWithPath,
  values: {
    title: string;
    date: ReturnType<typeof toDateDraft>;
  },
  dirty: {
    title: boolean;
    date: boolean;
  },
): boolean {
  return (
    (!dirty.title || normalizedMediaTitle(values.title) === (record.title ?? '')) &&
    (!dirty.date || dateDraftsEqual(toDateDraft(fromDateDraft(values.date, record.date)), toDateDraft(record.date)))
  );
}

/** Compares drafts by the date they save, not by their raw typed text. */
function mediaDateDraftEqual(
  draft: ReturnType<typeof toDateDraft>,
  base?: Parameters<typeof fromDateDraft>[1],
): boolean {
  return dateDraftsEqual(toDateDraft(fromDateDraft(draft, base)), toDateDraft(base));
}

function mediaDateDraftPairEqual(
  draft: ReturnType<typeof toDateDraft>,
  baseDraft: ReturnType<typeof toDateDraft>,
  base?: Parameters<typeof fromDateDraft>[1],
): boolean {
  return dateDraftsEqual(toDateDraft(fromDateDraft(draft, base)), toDateDraft(fromDateDraft(baseDraft, base)));
}

/** True when the metadata draft still equals the stored media record. */
function mediaMetadataMatches(
  values: {
    title: string;
    date: ReturnType<typeof toDateDraft>;
  },
  record: MediaWithPath,
): boolean {
  return normalizedMediaTitle(values.title) === (record.title ?? '') && mediaDateDraftEqual(values.date, record.date);
}
