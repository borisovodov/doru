import { useEffect, useMemo, useRef, useState } from 'react';
import type { CitationRecord, NewRecord, RepositoryRecord, SourceRecord, TargetRef } from '@doru/domain';
import { CITATION_TARGET_TYPES } from '@doru/domain';
import { useAttachments } from '../attachments';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { Button, DangerZone, InlineError, SectionCard, useAutoSaveOnBlur } from '@doru/ui';
import { MediaSection } from '../media/MediaSection';
import { useTargetMedia } from '../media/useTargetMedia';
import { EntityTab } from '../sidebar';
import type { MediaTargetApi, SourceEditorApi } from '../person/types';
import { SourceEditor } from './SourceEditor';
import type { MediaWithPath } from '@doru/ui/domain';
import {
  NotesSection,
  TargetPicker,
  TasksSection,
  emptySourceDraft,
  mergeSourceDraft,
  sourceDraftMatches,
  sourceDraftToRecord,
  sourceToDraft,
  type SourceDraft,
} from '@doru/ui/domain';
import { nls } from '../nls';

/** A new source starts with the placeholder text as its editable default title. */
function newSourceDraft(): SourceDraft {
  return { ...emptySourceDraft(), title: nls.t('features.tree.source.newSource') };
}

export function SourceTab({
  entityId,
  sources,
  api,
  citations,
  media,
  mediaApi,
  onOpenMedia,
  onOpenRepository,
  onClose,
  onCreated,
}: {
  entityId: string;
  sources: NewRecord<SourceRecord>[];
  api: SourceEditorApi;
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenRepository?: ((repositoryId: string) => void) | undefined;
  citations: NewRecord<CitationRecord>[];
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const sourceId = entityId;
  const isNew = sourceId.startsWith('new:');
  const record = sources.find((source) => source.id === sourceId);
  if (!isNew && !record) {
    return <p className="person-missing">{nls.t('features.sources.notFound')}</p>;
  }
  return (
    <SourceTabBody
      record={record}
      isNew={isNew}
      api={api}
      citations={citations}
      media={media}
      mediaApi={mediaApi}
      onOpenMedia={onOpenMedia}
      onOpenRepository={onOpenRepository}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

function SourceTabBody({
  record,
  isNew,
  api,
  media,
  mediaApi,
  onOpenMedia,
  onOpenRepository,
  citations,
  onClose,
  onCreated,
}: {
  record: NewRecord<SourceRecord> | undefined;
  isNew: boolean;
  api: SourceEditorApi;
  citations: NewRecord<CitationRecord>[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenRepository?: ((repositoryId: string) => void) | undefined;
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const [draft, setDraftState] = useState<SourceDraft>(() =>
    isNew ? newSourceDraft() : record ? sourceToDraft(record) : newSourceDraft(),
  );
  const [lastSaved, setLastSaved] = useState<NewRecord<SourceRecord> | undefined>(record);
  const [saveError, setSaveError] = useState(false);
  const [repositories, setRepositories] = useState<NewRecord<RepositoryRecord>[]>([]);
  const [repositoriesLoaded, setRepositoriesLoaded] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [linkPending, setLinkPending] = useState(false);
  const recordRef = useRef(record);
  const draftRef = useRef(draft);
  const baselineRef = useRef<NewRecord<SourceRecord> | undefined>(record);
  const submittedRef = useRef<SourceDraft | undefined>(undefined);
  const refreshBaselineRef = useRef<SourceDraft | undefined>(undefined);
  const submissionOriginRef = useRef<SourceDraft | undefined>(undefined);
  const savingRef = useRef(false);
  const setDraft = (next: SourceDraft) => {
    draftRef.current = next;
    setDraftState(next);
  };

  const currentSource = lastSaved ?? record;
  const targetId = currentSource?.id;
  const attachSourceToTargets = api.attachSourceToTargets;
  const [committedTargets, setCommittedTargets] = useState<{
    targets: TargetRef[];
    citations: readonly NewRecord<CitationRecord>[];
  } | null>(null);
  const citationTargets = useMemo(() => {
    if (targetId === undefined) {
      return [];
    }
    const seen = new Set<string>();
    const targets: TargetRef[] = [];
    for (const citation of citations) {
      if (citation.sourceId !== targetId) {
        continue;
      }
      const key = `${citation.targetType}\u0000${citation.targetId}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      targets.push({ targetType: citation.targetType, targetId: citation.targetId });
    }
    return targets;
  }, [citations, targetId]);
  const relatedTargets =
    committedTargets !== null && committedTargets.citations === citations ? committedTargets.targets : citationTargets;
  const { notes: sourceNotes, refresh: refreshAttachments } = useAttachments('source', targetId, api);
  const { media: sourceMedia, refresh: refreshSourceMedia } = useTargetMedia('source', targetId, media, mediaApi);

  // Reset the draft only when it still equals the previous stored source —
  // i.e. the user has no unsaved edits. Unrelated tree reloads must not
  // clobber in-progress edits.
  useEffect(() => {
    if (isNew || record === undefined || record === recordRef.current) {
      return;
    }
    const previous = recordRef.current;
    recordRef.current = record;
    baselineRef.current = record;
    setLastSaved(record);
    const submitted = submittedRef.current;
    if (submitted !== undefined && sourceDraftMatches(submitted, record)) {
      // This is the acknowledgement of our own save. If the user edited the
      // draft after Save started, merge against the submitted values so the
      // newer edit survives even when it restores the old value.
      submittedRef.current = undefined;
      refreshBaselineRef.current = undefined;
      submissionOriginRef.current = undefined;
      setDraft(
        JSON.stringify(draftRef.current) === JSON.stringify(submitted)
          ? sourceToDraft(record)
          : mergeSourceDraft(draftRef.current, submitted, sourceToDraft(record)),
      );
      return;
    }
    if (submitted !== undefined) {
      // A save is still in flight. Keep every field the submitted draft
      // changed, plus every post-submission edit, and take refreshed values
      // only for fields that stayed exactly as submitted.
      const draft = draftRef.current;
      const refreshed = sourceToDraft(record);
      if (previous === undefined) {
        setDraft(draft);
      } else {
        const previousDraft = submissionOriginRef.current ?? sourceToDraft(previous);
        const baseline = refreshBaselineRef.current ?? submitted;
        const nextBaseline: SourceDraft = { ...baseline };
        const merged: SourceDraft = { ...draft };
        const changedInSubmission = (key: keyof SourceDraft): boolean =>
          JSON.stringify(submitted[key]) !== JSON.stringify(previousDraft[key]);
        const editedSinceBaseline = (key: keyof SourceDraft): boolean =>
          JSON.stringify(draft[key]) !== JSON.stringify(baseline[key]);
        for (const key of Object.keys(refreshed) as Array<keyof SourceDraft>) {
          if (key === 'id') {
            continue;
          }
          if (!changedInSubmission(key) && !editedSinceBaseline(key)) {
            (merged as unknown as Record<string, unknown>)[key] = refreshed[key];
            (nextBaseline as unknown as Record<string, unknown>)[key] = refreshed[key];
          }
        }
        refreshBaselineRef.current = nextBaseline;
        setDraft(merged);
      }
    } else if (previous !== undefined) {
      if (sourceDraftMatches(draftRef.current, previous)) {
        setDraft(sourceToDraft(record));
      } else {
        setDraft(mergeSourceDraft(draftRef.current, sourceToDraft(previous), sourceToDraft(record)));
      }
    }
  }, [record, isNew]);

  useEffect(() => {
    let cancelled = false;
    void api
      .getRepositories()
      .then((loaded) => {
        if (!cancelled) {
          setRepositories(loaded);
          const current = draftRef.current;
          if (current.repositoryId !== '' && !loaded.some((repository) => repository.id === current.repositoryId)) {
            setDraft({ ...current, repositoryId: '' });
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setRepositoriesLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, record]);

  const save = async () => {
    if (savingRef.current) {
      return;
    }
    setSaveError(false);
    savingRef.current = true;
    try {
      const target = lastSaved ?? record;
      const recordAtStart = recordRef.current;
      const next = sourceDraftToRecord(draftRef.current, lastSaved ?? record ?? baselineRef.current);
      const submission = sourceToDraft(next);
      submittedRef.current = submission;
      refreshBaselineRef.current = submission;
      submissionOriginRef.current =
        baselineRef.current !== undefined ? sourceToDraft(baselineRef.current) : newSourceDraft();
      try {
        if (isNew && lastSaved === undefined) {
          await api.addSource(next);
          onCreated(next.id);
        } else {
          if (target === undefined) {
            return;
          }
          await api.updateSource(target, next);
        }
      } catch (error) {
        setSaveError(true);
        if (submittedRef.current === submission) {
          submittedRef.current = undefined;
          refreshBaselineRef.current = undefined;
          submissionOriginRef.current = undefined;
        }
        throw error;
      }
      const current = recordRef.current;
      const currentMatchesStart =
        current !== undefined &&
        recordAtStart !== undefined &&
        sourceDraftMatches(sourceToDraft(current), recordAtStart);
      const currentMatchesWritten = current !== undefined && sourceDraftMatches(sourceToDraft(current), next);
      if (current === recordAtStart || currentMatchesStart || currentMatchesWritten) {
        baselineRef.current = next;
        setLastSaved(next);
      }
    } finally {
      savingRef.current = false;
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: !isNew,
    isDirty: () => {
      const persisted = lastSaved ?? record;
      if (persisted === undefined) {
        return false;
      }
      // Compare stored values, not raw input: trailing spaces must not trigger
      // an autosave when the saved record would be unchanged. Read the ref so
      // a repository link set right before a flush is part of the comparison.
      const normalized = sourceToDraft(sourceDraftToRecord(draftRef.current, persisted));
      return !sourceDraftMatches(normalized, persisted);
    },
    save,
  });

  const remove = async () => {
    const target = lastSaved ?? record;
    if (target) {
      await api.deleteSource(target);
    }
  };

  const deletion = useEntityDelete(autoSave, remove, onClose);

  const updateRelatedTargets = (next: TargetRef[]) => {
    if (linkPending || currentSource === undefined || attachSourceToTargets === undefined) {
      return;
    }
    const key = (target: TargetRef) => `${target.targetType}\u0000${target.targetId}`;
    const currentKeys = new Set(relatedTargets.map(key));
    const nextKeys = new Set(next.map(key));
    const added = next.filter((target) => !currentKeys.has(key(target)));
    const removed = relatedTargets.filter((target) => !nextKeys.has(key(target)));
    if (added.length === 0 && removed.length === 0) {
      return;
    }
    setLinkError(false);
    setLinkPending(true);
    // Related to chips are per target; removing one detaches every citation
    // of this source on that target. Individual citations (with their own
    // page/text) are managed from the target's Sources section.
    const detach = removed.flatMap((target) =>
      citations
        .filter(
          (citation) =>
            citation.sourceId === currentSource.id &&
            citation.targetType === target.targetType &&
            citation.targetId === target.targetId,
        )
        .map((citation) => api.detachCitation(citation.id)),
    );
    void (added.length > 0 ? attachSourceToTargets(currentSource.id, added) : Promise.resolve())
      .then(() => Promise.all(detach))
      .then(() => setCommittedTargets({ targets: next, citations }))
      .catch(() => setLinkError(true))
      .finally(() => setLinkPending(false));
  };

  return (
    <EntityTab label={nls.t('features.tree.sources.title')} onBlur={autoSave.onBlur}>
      <SourceEditor
        draft={draft}
        isNew={isNew}
        notice={
          <>
            <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
            {isNew && saveError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
            {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}
          </>
        }
        onChange={(next) => {
          setSaveError(false);
          const repositoryChanged = next.repositoryId !== draftRef.current.repositoryId;
          setDraft(next);
          if (repositoryChanged) {
            // Attach and unlink replace the focused control with the linked
            // row (or back), so there is no blur to save the link.
            autoSave.saveSoon();
          }
        }}
        repositories={repositories}
        repositoriesLoaded={repositoriesLoaded}
        onAddRepository={async (repository) => {
          await api.addRepository(repository);
          setRepositories(await api.getRepositories());
          setDraft({ ...draftRef.current, repositoryId: repository.id });
          autoSave.saveSoon();
        }}
        onOpenRepository={onOpenRepository}
        onSave={() => void save().catch(() => undefined)}
      />
      {currentSource !== undefined && (
        <>
          {targetId !== undefined && (
            <>
              <MediaSection
                targetType="source"
                targetId={targetId}
                media={sourceMedia}
                api={mediaApi}
                refresh={refreshSourceMedia}
                onOpenMedia={onOpenMedia}
              />
              <NotesSection
                notes={sourceNotes}
                onAdd={async (text) => {
                  await api.addNote({ id: crypto.randomUUID(), text, targetType: 'source', targetId });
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
              <TasksSection targetType="source" targetId={targetId} api={api} />
            </>
          )}
          {attachSourceToTargets !== undefined && (
            <SectionCard title={nls.t('features.tasks.target')}>
              <TargetPicker
                allowedTypes={CITATION_TARGET_TYPES}
                value={relatedTargets}
                onChange={updateRelatedTargets}
                disabled={linkPending}
                ariaLabel={nls.t('features.tasks.target')}
              />
              {linkError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
            </SectionCard>
          )}
        </>
      )}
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
