import { useEffect, useRef, useState } from 'react';
import type { FamilyRecord, PersonRecord, SourceRecord } from '@doru/domain';
import { AttachmentsPanel, CitationAttachments, useAttachments } from '../attachments';
import { MediaSection } from '../media/MediaSection';
import { EntityTab } from '../sidebar';
import type { FamilyEditorApi, MediaTargetApi } from '../person/types';
import { FamilyEditor } from './FamilyEditor';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { Button, DangerZone, InlineError, useAutoSaveOnBlur } from '@doru/ui';
import type { FactAttachmentCounts, MediaWithPath } from '@doru/ui/domain';
import {
  NotesSection,
  SourcesSection,
  TasksSection,
  familyDraftMatches,
  familyDraftToRecord,
  familyToDraft,
  type FamilyDraft,
} from '@doru/ui/domain';
import { nls } from '../nls';

/**
 * Keeps fields edited after submission, accepts refreshed values for the rest.
 * `protectedDraft` marks fields touched by an in-flight write: those always
 * keep the current (possibly reverted) value until the write is confirmed.
 * Protection compares against the submission's own baseline, not the latest
 * previous record, so an unchanged submitted value does not become a change
 * merely because another writer refreshed it.
 */
function sameFamilyRecord(left: FamilyRecord, right: FamilyRecord): boolean {
  return JSON.stringify(familyToDraft(left)) === JSON.stringify(familyToDraft(right));
}

function familyRowTouched<T>(row: T | undefined, base: T | undefined): boolean {
  if (row === undefined || row === null || base === undefined || base === null) {
    return false;
  }
  return (Object.keys(row) as Array<keyof T>).some((key) => JSON.stringify(row[key]) !== JSON.stringify(base[key]));
}

function mergeFamilyRow<T extends { id: string }>(
  draft: T,
  base: T,
  refreshed: T,
  protectedRow?: T,
  protectedBaseRow?: T,
): T {
  const merged: T = { ...refreshed };
  for (const key of Object.keys(draft) as Array<keyof T>) {
    const touchedBySubmission =
      protectedRow !== undefined &&
      protectedBaseRow !== undefined &&
      JSON.stringify(protectedRow[key]) !== JSON.stringify(protectedBaseRow[key]);
    if (touchedBySubmission || JSON.stringify(draft[key]) !== JSON.stringify(base[key])) {
      merged[key] = draft[key];
    }
  }
  return merged;
}

function mergeFamilyRows<T extends { id: string }>(
  draftRows: T[],
  baseRows: T[],
  refreshedRows: T[],
  protectedRows?: T[],
  protectedBaseRows?: T[],
  matchKey?: (row: T) => string,
): T[] {
  const keyOf = matchKey ?? ((row: T) => row.id);
  const baseById = new Map(baseRows.map((row) => [keyOf(row), row]));
  const refreshedById = new Map(refreshedRows.map((row) => [keyOf(row), row]));
  const draftById = new Map(draftRows.map((row) => [keyOf(row), row]));
  const protectedById = new Map((protectedRows ?? []).map((row) => [keyOf(row), row]));
  const protectedBaseById = new Map((protectedBaseRows ?? []).map((row) => [keyOf(row), row]));
  const merged: T[] = [];
  for (const refreshed of refreshedRows) {
    const key = keyOf(refreshed);
    const draft = draftById.get(key);
    const base = baseById.get(key);
    if (draft === undefined) {
      // A row the draft removed intentionally stays removed; a row added by
      // another writer since the last refresh is new and appears.
      if (base === undefined && protectedById.get(key) === undefined) {
        merged.push(refreshed);
      }
      continue;
    }
    const protectedRow = protectedById.get(key);
    const protectedBaseRow = protectedBaseById.get(key);
    if (base === undefined) {
      merged.push(draft);
      continue;
    }
    if (!familyRowTouched(protectedRow, protectedBaseRow) && JSON.stringify(draft) === JSON.stringify(base)) {
      merged.push(refreshed);
      continue;
    }
    merged.push(mergeFamilyRow(draft, base, refreshed, protectedRow, protectedBaseRow));
  }
  // A row the user added locally is not in the refreshed set yet; keep it
  // until the save publishes. Rows that disappeared from the store are
  // dropped unless the user edited them after the last refresh.
  for (const draft of draftRows) {
    const key = keyOf(draft);
    if (refreshedById.has(key)) {
      continue;
    }
    const base = baseById.get(key);
    if (base === undefined) {
      merged.push(draft);
      continue;
    }
    const protectedRow = protectedById.get(key);
    const protectedBaseRow = protectedBaseById.get(key);
    if (protectedRow !== undefined && protectedBaseRow !== undefined) {
      if (
        JSON.stringify(protectedRow) !== JSON.stringify(protectedBaseRow) ||
        JSON.stringify(draft) !== JSON.stringify(base)
      ) {
        merged.push(draft);
      }
      continue;
    }
    if (JSON.stringify(draft) !== JSON.stringify(base)) {
      merged.push(draft);
    }
  }
  return merged;
}

export function mergeFamilyDraft(
  current: FamilyDraft,
  base: FamilyDraft,
  refreshed: FamilyDraft,
  protectedDraft?: FamilyDraft,
  protectedBase?: FamilyDraft,
): FamilyDraft {
  return {
    id: current.id,
    partnerLinks: mergeFamilyRows(
      current.partnerLinks,
      base.partnerLinks,
      refreshed.partnerLinks,
      protectedDraft?.partnerLinks,
      protectedBase?.partnerLinks,
      (row) => row.personId,
    ),
    childLinks: mergeFamilyRows(
      current.childLinks,
      base.childLinks,
      refreshed.childLinks,
      protectedDraft?.childLinks,
      protectedBase?.childLinks,
      (row) => row.childId,
    ),
  };
}

export function FamilyTab({
  entityId,
  families,
  api,
  persons,
  factCounts,
  sources,
  media,
  mediaApi,
  onOpenMedia,
  onOpenSource,
  onOpenFact,
  onClose,
}: {
  entityId: string;
  families: FamilyRecord[];
  api: FamilyEditorApi;
  persons: PersonRecord[];
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onOpenFact?: ((factId: string) => void) | undefined;
  onClose: () => void;
}) {
  const familyId = entityId;
  const record = families.find((family) => family.id === familyId);
  if (!record) {
    return <p className="person-missing">{nls.t('features.tree.familyNotFound')}</p>;
  }
  return (
    <FamilyTabBody
      record={record}
      api={api}
      persons={persons}
      factCounts={factCounts}
      sources={sources}
      media={media}
      mediaApi={mediaApi}
      onOpenMedia={onOpenMedia}
      onOpenSource={onOpenSource}
      onOpenFact={onOpenFact}
      onClose={onClose}
    />
  );
}

function FamilyTabBody({
  record,
  api,
  persons,
  factCounts,
  sources,
  media,
  mediaApi,
  onOpenMedia,
  onOpenSource,
  onOpenFact,
  onClose,
}: {
  record: FamilyRecord;
  api: FamilyEditorApi;
  persons: PersonRecord[];
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenSource: (sourceId: string) => void;
  onOpenFact?: ((factId: string) => void) | undefined;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<FamilyDraft>(() => familyToDraft(record));
  const {
    notes: familyNotes,
    citations: familyCitations,
    refresh: refreshAttachments,
  } = useAttachments('family', record.id, api);
  const recordRef = useRef(record);
  const savedRef = useRef(record);
  const submittedRef = useRef<FamilyDraft | undefined>(undefined);
  const submittedBaselineRef = useRef<FamilyDraft | undefined>(undefined);

  // Reset the draft only when it still equals the previous stored family —
  // i.e. the user has no unsaved edits. A refresh that arrives while a write
  // is pending is merged against the submitted draft so edits made after the
  // submission survive.
  useEffect(() => {
    if (record === recordRef.current) {
      return;
    }
    const previous = recordRef.current;
    recordRef.current = record;
    savedRef.current = record;
    const submitted = submittedRef.current;
    const normalizedSubmitted = submitted !== undefined ? familyToDraft(familyDraftToRecord(submitted)) : undefined;
    const confirmed = normalizedSubmitted !== undefined && familyDraftMatches(normalizedSubmitted, record);
    if (confirmed) {
      submittedRef.current = undefined;
      submittedBaselineRef.current = undefined;
    }
    // Only a record that confirms the pending write may use the submitted
    // draft as its base; an unrelated refresh must compare against the
    // previous stored snapshot.
    const base = normalizedSubmitted !== undefined && confirmed ? normalizedSubmitted : familyToDraft(previous);
    const protectedDraft = normalizedSubmitted !== undefined && !confirmed ? normalizedSubmitted : undefined;
    const protectedBase = protectedDraft !== undefined ? submittedBaselineRef.current : undefined;
    setDraft((current) => {
      if (submitted === undefined && familyDraftMatches(current, previous)) {
        return familyToDraft(record);
      }
      return mergeFamilyDraft(current, base, familyToDraft(record), protectedDraft, protectedBase);
    });
  }, [record]);

  const save = async () => {
    const base = savedRef.current;
    const submission = draft;
    const next = familyDraftToRecord(submission);
    submittedRef.current = submission;
    submittedBaselineRef.current = familyToDraft(base);
    try {
      await api.updateFamily(base, next);
      const current = savedRef.current;
      // A stale refresh can replace the saved record with the pre-write value;
      // advance to the acknowledged write unless a genuinely newer one arrived.
      if (current === base || sameFamilyRecord(current, base) || sameFamilyRecord(current, next)) {
        savedRef.current = next;
      }
    } catch (error) {
      if (submittedRef.current === submission) {
        submittedRef.current = undefined;
        submittedBaselineRef.current = undefined;
      }
      throw error;
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: true,
    isDirty: () => !familyDraftMatches(familyToDraft(familyDraftToRecord(draft)), savedRef.current),
    save,
  });

  const remove = async () => {
    await api.deleteFamily(savedRef.current);
  };

  const deletion = useEntityDelete(autoSave, remove, onClose);

  return (
    <EntityTab label={nls.t('features.tree.families.title')} onBlur={autoSave.onBlur}>
      <FamilyEditor
        draft={draft}
        notice={
          <>
            <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
            {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}
          </>
        }
        onChange={setDraft}
        onRowsChanged={autoSave.saveSoon}
        persons={persons}
        factCounts={factCounts}
        api={api}
        onOpenFact={onOpenFact}
        savedLinkIds={
          new Set([
            ...(record.partnerLinks ?? []).map((link) => link.id),
            ...(record.childLinks ?? []).map((link) => link.id),
          ])
        }
        renderLinkAttachments={(kind, linkId) => (
          <AttachmentsPanel
            targetType={kind === 'partner' ? 'family_partner' : 'family_child'}
            targetId={linkId}
            api={api}
            sources={sources}
            onOpenSource={onOpenSource}
          />
        )}
      />
      <SourcesSection
        targetType="family"
        targetId={record.id}
        sources={sources}
        citations={familyCitations}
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
        notes={familyNotes}
        onAdd={async (text) => {
          await api.addNote({ id: crypto.randomUUID(), text, targetType: 'family', targetId: record.id });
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
        targetType="family"
        targetId={record.id}
        media={media.filter((item) =>
          item.links?.some((link) => link.targetType === 'family' && link.targetId === record.id),
        )}
        api={mediaApi}
        refresh={async () => undefined}
        onOpenMedia={onOpenMedia}
      />
      <TasksSection targetType="family" targetId={record.id} api={api} />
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
    </EntityTab>
  );
}
