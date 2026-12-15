import { useCallback, useEffect, useRef, useState } from 'react';
import type { FactRecord } from '@doru/domain';
import { InlineError } from '../../atoms/feedback/InlineError';
import { useAutoSaveOnBlur } from '../../lib/useAutoSaveOnBlur';
import { nls } from '../../nls';
import {
  factDraftMatches,
  factDraftToRecord,
  factRecordsEqual,
  factToDraft,
  mergeFactDraft,
  type FactDraft,
} from './factDraft';
import { FactQuickFields } from './FactQuickFields';
import styles from './FactQuickEditor.module.css';

/**
 * The card's auto-saving quick fact editor: date and value/description,
 * prefilled from the stored fact. Saving preserves every field the quick form
 * does not expose (type, place, address, details, attachments). Leaving a
 * field flushes the save; there are no explicit save or cancel controls.
 */
export function FactQuickEditor({
  fact,
  valueLabel,
  onSave,
}: {
  fact: FactRecord;
  valueLabel: string;
  onSave: (before: FactRecord, after: FactRecord) => Promise<void>;
}) {
  const [draft, setDraftState] = useState<FactDraft>(() => factToDraft(fact));
  const draftRef = useRef(draft);
  const savedRef = useRef(fact);
  const previousFactRef = useRef(fact);
  const submittedRef = useRef<{ draft: FactDraft; before: FactRecord; after: FactRecord } | undefined>(undefined);

  const setDraft = useCallback((next: FactDraft | ((current: FactDraft) => FactDraft)) => {
    setDraftState((current) => {
      const value = typeof next === 'function' ? next(current) : next;
      draftRef.current = value;
      return value;
    });
  }, []);

  useEffect(() => {
    const previous = previousFactRef.current;
    if (fact === previous) {
      return;
    }
    previousFactRef.current = fact;
    savedRef.current = fact;
    const submission = submittedRef.current;
    const confirmed = submission !== undefined && factRecordsEqual(fact, submission.after);
    setDraft((current) => {
      if (submission === undefined && factDraftMatches(current, previous)) {
        return factToDraft(fact);
      }
      return mergeFactDraft(
        current,
        confirmed ? submission.draft : factToDraft(previous),
        factToDraft(fact),
        confirmed ? undefined : submission?.draft,
        confirmed ? undefined : submission !== undefined ? factToDraft(submission.before) : undefined,
      );
    });
    if (confirmed) {
      submittedRef.current = undefined;
    }
  }, [fact, setDraft]);

  const save = async () => {
    const current = draftRef.current;
    const before = savedRef.current;
    if (factDraftMatches(current, before)) {
      return;
    }
    const after = factDraftToRecord(current, before);
    const submission = { draft: current, before, after };
    submittedRef.current = submission;
    try {
      await onSave(before, after);
    } catch (error) {
      if (submittedRef.current === submission) {
        submittedRef.current = undefined;
      }
      throw error;
    }
    savedRef.current = after;
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: true,
    isDirty: () => !factDraftMatches(draftRef.current, savedRef.current),
    save,
  });

  return (
    <div className={styles['editor']} onBlur={autoSave.onBlur}>
      <FactQuickFields
        type={draft.type}
        date={draft.date}
        onDateChange={(date) => setDraft((current) => ({ ...current, date }))}
        value={draft.value}
        onValueChange={(value) => setDraft((current) => ({ ...current, value }))}
        valueLabel={valueLabel}
      />
      {autoSave.failed ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </div>
  );
}
