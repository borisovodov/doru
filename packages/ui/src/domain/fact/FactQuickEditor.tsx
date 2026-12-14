import type { FactRecord, FactType } from '@doru/domain';
import { nls } from '../../nls';
import { factDraftToRecord, factToDraft, setFactType } from './factDraft';
import { FactQuickForm, type FactQuickChanges, type FactQuickValues } from './FactQuickForm';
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
  return (
    <div className={styles['editor']}>
      <FactQuickForm
        initial={{ type: fact.type, date: draft.date, value: fact.value ?? '' }}
        typeOptions={typeOptions}
        valueLabel={valueLabel}
        submitLabel={nls.t('features.tree.save')}
        onCancel={onCancel}
        onSubmit={async (values: FactQuickValues, changes: FactQuickChanges) => {
          // A refresh can replace the stored fact while the form is open. Use
          // the refreshed record for fields the user did not touch, but keep an
          // explicit edit even when it equals the value shown at mount.
          const refreshed = factToDraft(fact);
          const next = setFactType(refreshed, changes.type ? values.type : fact.type);
          await onSave(
            fact,
            factDraftToRecord(
              {
                ...next,
                date: changes.date ? values.date : refreshed.date,
                value: changes.value ? values.value : (fact.value ?? ''),
              },
              fact,
            ),
          );
        }}
      />
    </div>
  );
}
