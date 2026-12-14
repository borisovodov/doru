import { useRef, useState } from 'react';
import type { FactType } from '@doru/domain';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { InlineError } from '../../atoms/feedback/InlineError';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { Subcard } from '../../patterns/subcard/Subcard';
import { DateEditor } from '../date/DateEditor';
import { emptyDate, type DateDraft } from '../person/draft';
import { factTypeLabel } from './factTypeLabels';
import styles from './FactQuickForm.module.css';

export interface FactQuickValues {
  type: FactType;
  date: DateDraft;
  value: string;
}

/** Which create-form fields the user touched since the form was shown. */
export interface FactQuickChanges {
  type: boolean;
  date: boolean;
  value: boolean;
}

/**
 * The compact fact form used both for creating a fact and for the card's
 * quick edit: type, date and value/description only. The full editor lives in
 * the fact tab.
 */
export function FactQuickForm({
  initial,
  typeOptions,
  valueLabel,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<FactQuickValues> | undefined;
  typeOptions: readonly FactType[];
  valueLabel: string;
  submitLabel: string;
  onSubmit: (values: FactQuickValues, changes: FactQuickChanges) => Promise<void>;
  onCancel?: (() => void) | undefined;
}) {
  const initialType = initial?.type ?? '';
  const [type, setType] = useState<FactType | ''>(initialType);
  const [date, setDate] = useState<DateDraft>(() => initial?.date ?? emptyDate());
  const [value, setValue] = useState(initial?.value ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const changesRef = useRef<FactQuickChanges>({ type: false, date: false, value: false });
  // A negated family event on a person stays selectable even though the type
  // is outside the owner's positive list.
  const options =
    initialType !== '' && !typeOptions.includes(initialType) ? [initialType, ...typeOptions] : typeOptions;

  const submit = async () => {
    if (type === '' || submitting) {
      return;
    }
    setSubmitting(true);
    setFailed(false);
    try {
      await onSubmit({ type, date, value }, { ...changesRef.current });
      setType('');
      setDate(emptyDate());
      setValue('');
      changesRef.current = { type: false, date: false, value: false };
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Subcard>
      <fieldset className={styles['fields']} disabled={submitting}>
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.fact.typeField')}>
            <Select
              value={type}
              onChange={(event) => {
                setFailed(false);
                changesRef.current.type = true;
                setType(event.target.value as FactType | '');
              }}
            >
              <option value="">{nls.t('features.tree.fact.typePlaceholder')}</option>
              {options.map((factType) => (
                <option key={factType} value={factType}>
                  {factTypeLabel(factType)}
                </option>
              ))}
            </Select>
          </Field>
          <DateEditor
            label={nls.t('features.tree.fact.dateField')}
            value={date}
            onChange={(next) => {
              setFailed(false);
              changesRef.current.date = true;
              setDate(next);
            }}
          />
        </FieldGrid>
        <Field label={valueLabel}>
          <Textarea
            rows={2}
            value={value}
            onChange={(event) => {
              setFailed(false);
              changesRef.current.value = true;
              setValue(event.target.value);
            }}
          />
        </Field>
      </fieldset>
      {failed ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      <ActionBar>
        <Button variant="primary" disabled={type === '' || submitting} onClick={() => void submit()}>
          {submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button variant="secondary" disabled={submitting} onClick={onCancel}>
            {nls.t('features.tree.fact.cancel')}
          </Button>
        )}
      </ActionBar>
    </Subcard>
  );
}
