import { useEffect, useRef, useState } from 'react';
import type { NewRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { PersonEditor } from './PersonEditor';
import type { MediaTargetApi, PersonEditorApi } from './types';
import { nls } from '../nls';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { Button, DangerZone, InlineError, useAutoSaveOnBlur } from '@doru/ui';
import {
  draftToRecord,
  mergeNameDrafts,
  nameDraftEmpty,
  newPersonDraft,
  personDraftMatches,
  personToDraft,
  type FactAttachmentCounts,
  type PersonDraft,
} from '@doru/ui/domain';

const sameDraftValue = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right);

/**
 * Name rows are an unordered set; compare them by id and content. Empty rows
 * are editor-only (the untyped default slot) and are never stored, so they do
 * not participate in the comparison.
 */
const sameNameDraftSet = (left: PersonDraft['names'], right: PersonDraft['names']): boolean => {
  const leftNames = left.filter((name) => !nameDraftEmpty(name));
  const rightNames = right.filter((name) => !nameDraftEmpty(name));
  if (leftNames.length !== rightNames.length) {
    return false;
  }
  const rightById = new Map(rightNames.map((name) => [name.id, name]));
  return leftNames.every((name) => {
    const other = rightById.get(name.id);
    return other !== undefined && sameDraftValue(name, other);
  });
};

/**
 * Compares the part of a person that the identity editor owns: names and sex.
 * Facts are deliberately ignored because the editor never writes them; the
 * service merges the stored facts onto every person update.
 */
const sameIdentity = (
  left: NewRecord<PersonRecord> | undefined,
  right: NewRecord<PersonRecord> | undefined,
): boolean => {
  if (left === undefined || right === undefined) {
    return false;
  }
  const leftDraft = personToDraft(left);
  const rightDraft = personToDraft(right);
  const { names: leftNames, ...leftContent } = leftDraft;
  const { names: rightNames, ...rightContent } = rightDraft;
  return sameDraftValue(leftContent, rightContent) && sameNameDraftSet(leftNames, rightNames);
};

function mergePersonDraft(
  current: PersonDraft,
  base: PersonDraft,
  refreshed: PersonDraft,
  protectedDraft?: PersonDraft,
  protectedBase?: PersonDraft,
): PersonDraft {
  // Fields touched by an in-flight write keep the current value (including a
  // post-submission reversal) until the write is acknowledged. Compare them
  // with the submission's baseline so a value another writer changed does not
  // turn an untouched submitted field into a protected one.
  const protectedField = (key: keyof PersonDraft): boolean =>
    protectedDraft !== undefined && !sameDraftValue(protectedDraft[key], (protectedBase ?? base)[key]);
  const namesProtected =
    protectedDraft !== undefined && !sameNameDraftSet(protectedDraft.names, (protectedBase ?? base).names);
  const names =
    namesProtected || !sameNameDraftSet(current.names, base.names)
      ? current.names
      : mergeNameDrafts(current.names, refreshed.names);
  return {
    ...current,
    names,
    namesTouched: namesProtected || names !== refreshed.names ? current.namesTouched : false,
    sex: protectedField('sex') || current.sex !== base.sex ? current.sex : refreshed.sex,
    sexTouched: protectedField('sex') || current.sex !== base.sex ? current.sexTouched : false,
  };
}

export function PersonTab({
  entityId,
  persons,
  places,
  factCounts,
  photo,
  focusPersonId,
  onFocusPerson,
  api,
  mediaApi,
  onOpenMedia,
  onOpenFact,
  onClose,
  onCreated,
  onDeletePerson,
}: {
  entityId: string;
  persons: NewRecord<PersonRecord>[];
  places: PlaceRecord[];
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  /** The person's main media photo, when one is linked. */
  photo?: string | undefined;
  /** The effective focused person in the tree. */
  focusPersonId: string | null;
  /** Sets the tree focus on this person and activates the tree tab. */
  onFocusPerson: (personId: string) => void;
  api: PersonEditorApi;
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenFact?: ((factId: string) => void) | undefined;
  onClose: () => void;
  onCreated: (realId: string) => void;
  onDeletePerson: (person: NewRecord<PersonRecord>) => Promise<void>;
}) {
  const personId = entityId;
  const isNew = personId.startsWith('new:');
  const record = persons.find((person) => person.id === personId);
  if (!isNew && !record) {
    return <p className="person-missing">{nls.t('features.tree.personNotFound')}</p>;
  }
  return (
    <PersonTabBody
      personId={personId}
      isNew={isNew}
      persons={persons}
      places={places}
      factCounts={factCounts}
      photo={photo}
      focusPersonId={focusPersonId}
      onFocusPerson={onFocusPerson}
      api={api}
      mediaApi={mediaApi}
      onOpenMedia={onOpenMedia}
      onOpenFact={onOpenFact}
      onClose={onClose}
      onCreated={onCreated}
      onDeletePerson={onDeletePerson}
    />
  );
}

function PersonTabBody({
  personId,
  isNew,
  persons,
  places,
  factCounts,
  photo,
  focusPersonId,
  onFocusPerson,
  api,
  mediaApi,
  onOpenMedia,
  onOpenFact,
  onClose,
  onCreated,
  onDeletePerson,
}: {
  personId: string;
  isNew: boolean;
  persons: NewRecord<PersonRecord>[];
  places: PlaceRecord[];
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  photo?: string | undefined;
  focusPersonId: string | null;
  onFocusPerson: (personId: string) => void;
  api: PersonEditorApi;
  mediaApi: MediaTargetApi;
  onOpenMedia: (mediaId: string) => void;
  onOpenFact?: ((factId: string) => void) | undefined;
  onClose: () => void;
  onCreated: (realId: string) => void;
  onDeletePerson: (person: NewRecord<PersonRecord>) => Promise<void>;
}) {
  const record = persons.find((person) => person.id === personId);
  const [draft, setDraft] = useState<PersonDraft>(() =>
    isNew ? newPersonDraft(nls.t('features.tree.person.newPerson')) : record ? personToDraft(record) : newPersonDraft(),
  );
  const personRef = useRef(record);
  const committedRef = useRef<NewRecord<PersonRecord> | undefined>(undefined);
  const submittedRef = useRef<PersonDraft | undefined>(undefined);
  const submittedBaselineRef = useRef<PersonDraft | undefined>(undefined);
  const submittedRecordRef = useRef<NewRecord<PersonRecord> | undefined>(undefined);
  const submissionTokenRef = useRef<object | undefined>(undefined);
  // Reset the draft only when it still equals the previously stored person
  // (no unsaved edits); unrelated tree reloads (a fact added elsewhere)
  // must not clobber in-progress edits.
  useEffect(() => {
    if (isNew) {
      return;
    }
    const person = persons.find((entry) => entry.id === personId);
    if (!person) {
      return;
    }
    if (person === personRef.current) {
      return;
    }
    const previous = personRef.current;
    personRef.current = person;
    const submittedRecord = submittedRecordRef.current;
    const confirms = submittedRecord !== undefined && sameIdentity(person, submittedRecord);
    const submitted = confirms ? submittedRef.current : undefined;
    const protectedDraft = submittedRef.current !== undefined && !confirms ? submittedRef.current : undefined;
    const protectedBase = protectedDraft !== undefined ? submittedBaselineRef.current : undefined;
    if (confirms) {
      submittedRef.current = undefined;
      submittedBaselineRef.current = undefined;
      submittedRecordRef.current = undefined;
      submissionTokenRef.current = undefined;
      committedRef.current = undefined;
    } else {
      // A newer authoritative snapshot replaces the fallback: later saves
      // must use the stored value, not the last write's memory.
      committedRef.current = person;
    }
    setDraft((current) => {
      if (current.isNew || previous === undefined) {
        return personToDraft(person);
      }
      const refreshed = personToDraft(person);
      if (submitted === undefined && submittedRef.current === undefined && personDraftMatches(current, previous)) {
        return { ...refreshed, names: mergeNameDrafts(current.names, refreshed.names) };
      }
      return mergePersonDraft(current, submitted ?? personToDraft(previous), refreshed, protectedDraft, protectedBase);
    });
  }, [personId, persons, isNew]);

  const [created, setCreated] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const save = async () => {
    setSaveError(false);
    try {
      const committedAtStart = committedRef.current;
      const before = committedAtStart ?? persons.find((entry) => entry.id === draft.id);
      const next = draftToRecord(draft, before);
      if (before === undefined) {
        await api.addPerson(next);
        setCreated(true);
        onCreated(next.id);
        return;
      }
      const submission = draft;
      const personAtStart = personRef.current;
      const token = {};
      submissionTokenRef.current = token;
      submittedRef.current = submission;
      submittedBaselineRef.current = personToDraft(before);
      // A new write invalidates the previous write's acknowledgement.
      submittedRecordRef.current = undefined;
      try {
        await api.updatePerson(before, next);
        if (submissionTokenRef.current === token) {
          const current = committedRef.current;
          if (
            current === committedAtStart ||
            sameIdentity(current, personAtStart) ||
            sameIdentity(current, before) ||
            sameIdentity(current, next)
          ) {
            committedRef.current = next;
          }
          submittedRecordRef.current = next;
        }
      } catch (error) {
        if (submissionTokenRef.current === token) {
          // Keep the acknowledged baseline unless the refresh is genuinely
          // newer; a pre-write snapshot must not stand in for the write.
          const current = personRef.current;
          committedRef.current =
            current === personAtStart || sameIdentity(current, personAtStart) || sameIdentity(current, before)
              ? committedAtStart
              : current;
          if (submittedRef.current === submission) {
            submittedRef.current = undefined;
            submittedBaselineRef.current = undefined;
            submittedRecordRef.current = undefined;
          }
        }
        throw error;
      }
      const persisted = personToDraft(next);
      setDraft((current) => {
        const patch: Partial<PersonDraft> = {};
        if (current.sex === draft.sex) {
          const storedSex = personRef.current !== personAtStart ? personRef.current?.sex : persisted.sex;
          patch.sex = current.sex;
          patch.sexTouched = storedSex !== current.sex;
        }
        if (sameNameDraftSet(current.names, draft.names)) {
          patch.names = mergeNameDrafts(current.names, persisted.names);
          patch.namesTouched = false;
        }
        return Object.keys(patch).length > 0 ? { ...current, ...patch } : current;
      });
    } catch (error) {
      setSaveError(true);
      throw error;
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: !isNew,
    isDirty: () => {
      const persisted = committedRef.current ?? persons.find((entry) => entry.id === draft.id);
      return persisted !== undefined && !personDraftMatches(draft, persisted);
    },
    save,
  });

  const deletion = useEntityDelete(
    autoSave,
    async () => {
      if (record !== undefined) {
        await onDeletePerson(record);
      }
    },
    onClose,
  );

  return (
    <PersonEditor
      key={draft.isNew ? `new:${draft.id}` : draft.id}
      onBlur={autoSave.onBlur}
      draft={draft}
      persons={persons}
      places={places}
      factCounts={factCounts}
      photo={photo}
      isFocus={personId === focusPersonId}
      onFocusPerson={isNew ? undefined : () => onFocusPerson(personId)}
      onChange={(next) => {
        setSaveError(false);
        setDraft(next);
      }}
      onSave={() => void save().catch(() => undefined)}
      onNameRemoved={autoSave.saveSoon}
      onCancel={draft.isNew && !created ? () => onClose() : undefined}
      api={api}
      mediaApi={mediaApi}
      onOpenMedia={onOpenMedia}
      onOpenFact={onOpenFact}
      notice={
        <>
          <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
          {isNew && saveError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
          {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}
        </>
      }
      footer={
        !isNew && record !== undefined ? (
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
        ) : undefined
      }
    />
  );
}
