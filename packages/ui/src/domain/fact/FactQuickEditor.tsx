import { useRef } from 'react';
import type { FactRecord, FactType } from '@doru/domain';
import { nls } from '../../nls';
import { dateDraftsEqual } from '../person/draft';
import { factDraftToRecord, factToDraft, setFactType } from './factDraft';
import { FactQuickForm, type FactQuickValues } from './FactQuickForm';
import styles from './FactQuickEditor.module.css';

/**
 * The card's quick fact editor: the same fields as the create form, prefilled
 * from the stored fact. Saving preserves every field the quick form does not
 * expose (place, address, details, attachments).
 */
export function FactQuickEditor({
  fact,
  typeOptions,
  valueLabel,
  onSave,
  onCancel,
}: {
  fact: FactRecord;
  typeOptions: readonly FactType[];
  valueLabel: string;
  onSave: (before: FactRecord, after: FactRecord) => Promise<void>;
  onCancel: () => void;
}) {
  const draft = factToDraft(fact);
  // The form snapshots these at mount. A refresh can replace the stored fact
  // while the form is still open; fields the user did not change must follow
  // the refreshed record instead of restoring the old values.
  const baselineRef = useRef<FactQuickValues>({ type: fact.type, date: draft.date, value: fact.value ?? '' });
  const baseline = baselineRef.current;
  return (
    <div className={styles['editor']}>
      <FactQuickForm
        initial={{ type: fact.type, date: draft.date, value: fact.value ?? '' }}
        typeOptions={typeOptions}
        valueLabel={valueLabel}
        submitLabel={nls.t('features.tree.save')}
        onCancel={onCancel}
        onSubmit={async (values: FactQuickValues) => {
          const refreshed = factToDraft(fact);
          const next = setFactType(refreshed, values.type === baseline.type ? fact.type : values.type);
          await onSave(
            fact,
            factDraftToRecord(
              {
                ...next,
                date: dateDraftsEqual(values.date, baseline.date) ? refreshed.date : values.date,
                value: values.value === baseline.value ? (fact.value ?? '') : values.value,
              },
              fact,
            ),
          );
        }}
      />
    </div>
  );
}
