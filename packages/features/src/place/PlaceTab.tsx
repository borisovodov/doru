import { useEffect, useRef, useState } from 'react';
import type { FactRecord, FamilyRecord, PlaceRecord, SourceRecord, TargetRef } from '@doru/core';
import { CitationAttachments, useAttachments } from '../attachments';
import { MediaSection } from '../media/MediaSection';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { EntityTab } from '../sidebar';
import { Button, DangerZone, InlineError, SectionCard, useAutoSaveOnBlur } from '@doru/ui';
import type { MediaTargetApi, PlaceEditorApi } from '../person/types';
import { PlaceEditor } from './PlaceEditor';
import {
  emptyPlaceDraft,
  mergePlaceDraft,
  placeDraftMatches,
  placeDraftToRecord,
  placeToDraft,
  type PlaceDraft,
} from './placeDraft';
import type { MediaWithPath } from '@doru/ui/domain';
import { NotesSection, SourcesSection, TargetPicker, TasksSection } from '@doru/ui/domain';
import { nls } from '../nls';

/** The records that can name this place: events and marriage statuses. */
const PLACE_RELATED_TARGET_TYPES = ['fact', 'family_marriage_status'] as const;

/** A new place starts with the placeholder text in the full place field. */
function newPlaceDraft(): PlaceDraft {
  return { ...emptyPlaceDraft(), place: nls.t('features.tree.place.newPlace') };
}

export function PlaceTab({
  entityId,
  places,
  api,
  families,
  facts,
  sources,
  media,
  mediaApi,
  onOpenMedia,
  onOpenSource,
  onClose,
  onCreated,
}: {
  entityId: string;
  places: PlaceRecord[];
  api: PlaceEditorApi;
  families: FamilyRecord[];
  facts: FactRecord[];
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const placeId = entityId;
  const isNew = placeId.startsWith('new:');
  const record = places.find((place) => place.id === placeId);
  if (!isNew && !record) {
    return <p className="person-missing">{nls.t('features.tree.place.notFound')}</p>;
  }
  return (
    <PlaceTabBody
      record={record}
      isNew={isNew}
      api={api}
      families={families}
      facts={facts}
      sources={sources}
      media={media}
      mediaApi={mediaApi}
      onOpenMedia={onOpenMedia}
      onOpenSource={onOpenSource}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

function PlaceTabBody({
  record,
  isNew,
  api,
  families,
  facts,
  sources,
  media,
  mediaApi,
  onOpenMedia,
  onOpenSource,
  onClose,
  onCreated,
}: {
  record: PlaceRecord | undefined;
  isNew: boolean;
  api: PlaceEditorApi;
  families: FamilyRecord[];
  facts: FactRecord[];
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const [draft, setDraftState] = useState<PlaceDraft>(() =>
    isNew ? newPlaceDraft() : record ? placeToDraft(record) : newPlaceDraft(),
  );
  const [lastSaved, setLastSaved] = useState<PlaceRecord | undefined>(record);
  const [saveError, setSaveError] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [linkPending, setLinkPending] = useState(false);
  const recordRef = useRef(record);
  const draftRef = useRef(draft);
  const baselineRef = useRef(record);
  const submittedRef = useRef<PlaceDraft | undefined>(undefined);
  const submittedBaselineRef = useRef<PlaceDraft | undefined>(undefined);
  const submittedRecordRef = useRef<PlaceRecord | undefined>(undefined);
  const submissionTokenRef = useRef<object | undefined>(undefined);
  const writePendingRef = useRef(false);
  const saveStartRef = useRef<PlaceRecord | undefined>(undefined);
  const setDraft = (next: PlaceDraft) => {
    draftRef.current = next;
    setDraftState(next);
  };

  const targetId = (lastSaved ?? record)?.id;
  const {
    notes: placeNotes,
    citations: placeCitations,
    refresh: refreshAttachments,
  } = useAttachments('place', targetId, api);

  // Reset the draft only when it still equals the previous stored place —
  // i.e. the user has no unsaved edits. Unrelated tree reloads must not
  // clobber in-progress edits.
  useEffect(() => {
    if (isNew || record === undefined || record === recordRef.current) {
      return;
    }
    const previous = recordRef.current;
    recordRef.current = record;
    if (previous !== undefined) {
      const submittedRecord = submittedRecordRef.current;
      const confirms =
        submittedRecord !== undefined &&
        JSON.stringify(placeToDraft(record)) === JSON.stringify(placeToDraft(submittedRecord));
      const pending = submittedRef.current;
      const inFlight = writePendingRef.current;
      const submitted = confirms ? pending : undefined;
      const protectedDraft = pending !== undefined && inFlight && !confirms ? pending : undefined;
      const stalePreWrite =
        !inFlight &&
        !confirms &&
        submittedRecordRef.current !== undefined &&
        saveStartRef.current !== undefined &&
        JSON.stringify(placeToDraft(record)) === JSON.stringify(placeToDraft(saveStartRef.current));
      if (confirms) {
        submittedRef.current = undefined;
        submittedRecordRef.current = undefined;
      }
      if ((!inFlight || confirms) && !stalePreWrite) {
        baselineRef.current = record;
        setLastSaved(record);
      }
      if (confirms) {
        submittedBaselineRef.current = undefined;
      }
      setDraft(
        mergePlaceDraft(
          draftRef.current,
          previous,
          record,
          submitted,
          protectedDraft,
          inFlight ? submittedBaselineRef.current : undefined,
        ),
      );
    }
  }, [record, isNew]);

  const save = async () => {
    setSaveError(false);
    try {
      const target = lastSaved ?? record;
      const base = lastSaved ?? record ?? baselineRef.current;
      const next = placeDraftToRecord(draftRef.current);
      if (isNew && lastSaved === undefined) {
        await api.addPlace(next);
        onCreated(next.id);
      } else {
        if (target === undefined) {
          return;
        }
        const recordAtStart = recordRef.current;
        const submission = draftRef.current;
        const token = {};
        submissionTokenRef.current = token;
        submittedRef.current = submission;
        submittedBaselineRef.current = base !== undefined ? placeToDraft(base) : undefined;
        saveStartRef.current = base;
        writePendingRef.current = true;
        // A new write invalidates the previous write's acknowledgement.
        submittedRecordRef.current = undefined;
        try {
          await api.updatePlace(target, next);
          writePendingRef.current = false;
          if (submissionTokenRef.current === token) {
            submittedRecordRef.current = next;
          }
        } catch (error) {
          writePendingRef.current = false;
          if (submissionTokenRef.current === token && submittedRef.current === submission) {
            submittedRef.current = undefined;
            submittedBaselineRef.current = undefined;
            submittedRecordRef.current = undefined;
            if (recordRef.current !== recordAtStart) {
              baselineRef.current = recordRef.current;
              setLastSaved(recordRef.current);
            }
          }
          throw error;
        }
        if (submissionTokenRef.current !== token) {
          return;
        }
      }
      baselineRef.current = next;
      setLastSaved(next);
    } catch (error) {
      setSaveError(true);
      throw error;
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: !isNew,
    isDirty: () => {
      const persisted = lastSaved ?? record;
      if (persisted === undefined) {
        return false;
      }
      const normalized = placeToDraft(placeDraftToRecord(draft));
      return !placeDraftMatches(normalized, persisted);
    },
    save,
  });

  const remove = async () => {
    const target = lastSaved ?? record;
    if (target) {
      await api.deletePlace(target);
    }
  };

  const deletion = useEntityDelete(autoSave, remove, onClose);

  const relatedFacts = targetId !== undefined ? facts.filter((fact) => fact.placeId === targetId) : [];
  const relatedStatuses =
    targetId !== undefined
      ? families.flatMap((family) =>
          (family.marriageStatuses ?? []).filter((status) => status.placeId === targetId).map((status) => status.id),
        )
      : [];
  const relatedTargets: TargetRef[] = [
    ...relatedFacts.map((fact) => ({ targetType: 'fact', targetId: fact.id })),
    ...relatedStatuses.map((statusId) => ({ targetType: 'family_marriage_status', targetId: statusId })),
  ];

  const updateRelatedTargets = (next: TargetRef[]) => {
    if (targetId === undefined || linkPending) {
      return;
    }
    const currentKeys = new Set(relatedTargets.map(targetKey));
    const nextKeys = new Set(next.map(targetKey));
    const changes: RelatedTargetChange[] = [
      ...next.filter((target) => !currentKeys.has(targetKey(target))).map((target) => ({ ...target, linked: true })),
      ...relatedTargets
        .filter((target) => !nextKeys.has(targetKey(target)))
        .map((target) => ({ ...target, linked: false })),
    ];
    if (changes.length === 0) {
      return;
    }
    setLinkError(false);
    setLinkPending(true);
    void applyRelatedChanges(targetId, api, changes, facts, families)
      .catch(() => setLinkError(true))
      .finally(() => setLinkPending(false));
  };

  return (
    <EntityTab label={nls.t('workbench.activityBar.places')} onBlur={autoSave.onBlur}>
      <PlaceEditor
        draft={draft}
        saved={lastSaved !== undefined || record !== undefined}
        notice={
          <>
            <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
            {isNew && saveError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
            {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}
          </>
        }
        onChange={(next) => {
          setSaveError(false);
          setDraft(next);
        }}
        onSave={() => void save().catch(() => undefined)}
      />
      {(lastSaved !== undefined || record !== undefined) && targetId !== undefined && (
        <>
          <SourcesSection
            targetType="place"
            targetId={targetId}
            sources={sources}
            citations={placeCitations}
            refresh={refreshAttachments}
            onAddSource={api.addSource}
            onAttachSource={api.attachSource}
            onDetachCitation={api.detachCitation}
            onUpdateCitation={api.updateCitation}
            onOpenSource={onOpenSource}
            renderCitationAttachments={(citation) => (
              <CitationAttachments citation={citation} api={api} sources={sources} onOpenSource={onOpenSource} />
            )}
          />
          <NotesSection
            notes={placeNotes}
            onAdd={async (text) => {
              await api.addNote({ id: crypto.randomUUID(), text, targetType: 'place', targetId });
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
          <MediaSection
            targetType="place"
            targetId={targetId}
            media={media.filter((item) =>
              item.links?.some((link) => link.targetType === 'place' && link.targetId === targetId),
            )}
            api={mediaApi}
            refresh={async () => undefined}
            onOpenMedia={onOpenMedia}
          />
          <TasksSection targetType="place" targetId={targetId} api={api} />
          <SectionCard title={nls.t('features.tasks.target')}>
            <TargetPicker
              allowedTypes={PLACE_RELATED_TARGET_TYPES}
              value={relatedTargets}
              onChange={updateRelatedTargets}
              disabled={linkPending}
              ariaLabel={nls.t('features.tasks.target')}
            />
            {linkError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
          </SectionCard>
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

type RelatedTargetChange = TargetRef & { linked: boolean };

function targetKey(target: TargetRef): string {
  return `${target.targetType}:${target.targetId}`;
}

async function applyRelatedChanges(
  placeId: string,
  api: PlaceEditorApi,
  changes: RelatedTargetChange[],
  facts: readonly FactRecord[],
  families: readonly FamilyRecord[],
): Promise<void> {
  await applyFactChanges(placeId, api, changes, facts);
  await applyStatusChanges(placeId, api, changes, families);
}

/** Moves facts in or out of the place, re-reading the owner first so a
 *  concurrent edit is not overwritten by a relation-only change. */
async function applyFactChanges(
  placeId: string,
  api: PlaceEditorApi,
  changes: RelatedTargetChange[],
  facts: readonly FactRecord[],
): Promise<void> {
  const factChanges = changes.filter((change) => change.targetType === 'fact');
  if (factChanges.length === 0) {
    return;
  }
  const snapshot = new Map(facts.map((fact) => [fact.id, fact]));
  for (const change of factChanges) {
    const original = snapshot.get(change.targetId);
    if (original === undefined) {
      continue;
    }
    const latest = await api.getFacts(original.personId, original.familyId);
    const current = latest.find((fact) => fact.id === change.targetId);
    if (current === undefined) {
      continue;
    }
    const nextPlaceId = change.linked ? placeId : undefined;
    if (current.placeId === nextPlaceId) {
      continue;
    }
    // A fact moved to another place meanwhile keeps that reference.
    if (!change.linked && current.placeId !== placeId) {
      continue;
    }
    await api.updateFact(current, { ...current, placeId: nextPlaceId });
  }
}

/** Moves marriage statuses in or out of the place, re-reading the family
 *  before each write so a concurrent edit is not overwritten. */
async function applyStatusChanges(
  placeId: string,
  api: PlaceEditorApi,
  changes: RelatedTargetChange[],
  families: readonly FamilyRecord[],
): Promise<void> {
  const statusChanges = changes.filter((change) => change.targetType === 'family_marriage_status');
  if (statusChanges.length === 0) {
    return;
  }
  const familyByStatus = new Map<string, string>();
  for (const family of families) {
    for (const status of family.marriageStatuses ?? []) {
      familyByStatus.set(status.id, family.id);
    }
  }
  for (const change of statusChanges) {
    const familyId = familyByStatus.get(change.targetId);
    if (familyId === undefined) {
      continue;
    }
    const latest = await api.getFamilies();
    const family = latest.find((entry) => entry.id === familyId);
    const status = family?.marriageStatuses?.find((entry) => entry.id === change.targetId);
    if (family === undefined || status === undefined) {
      continue;
    }
    const nextPlaceId = change.linked ? placeId : undefined;
    if (status.placeId === nextPlaceId) {
      continue;
    }
    // A status moved to another place meanwhile keeps that reference.
    if (!change.linked && status.placeId !== placeId) {
      continue;
    }
    const nextStatuses = (family.marriageStatuses ?? []).map((entry) =>
      entry.id === change.targetId ? { ...entry, placeId: nextPlaceId } : entry,
    );
    await api.updateFamily(family, { ...family, marriageStatuses: nextStatuses });
  }
}
