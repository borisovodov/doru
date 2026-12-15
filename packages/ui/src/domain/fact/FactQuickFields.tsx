import type { FactType } from '@doru/domain';
import { nls } from '../../nls';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Textarea } from '../../atoms/form/Textarea';
import { DateEditor } from '../date/DateEditor';
import type { DateDraft } from '../person/draft';
import { factTypeLabel } from './factTypeLabels';
import styles from './FactQuickFields.module.css';

/** The compact quick-edit fields: fixed type label, date and value/description. */
export function FactQuickFields({
  type,
  date,
  onDateChange,
  value,
  onValueChange,
  valueLabel,
}: {
  type: FactType | '';
  date: DateDraft;
  onDateChange: (date: DateDraft) => void;
  value: string;
  onValueChange: (value: string) => void;
  valueLabel: string;
}) {
  return (
    <fieldset className={styles['fields']}>
      <FieldGrid columns={1}>
        <Field label={nls.t('features.tree.fact.typeField')}>
          <span>{type === '' ? '' : factTypeLabel(type)}</span>
        </Field>
        <DateEditor label={nls.t('features.tree.fact.dateField')} value={date} onChange={onDateChange} />
        <Field label={valueLabel}>
          <Textarea rows={2} value={value} onChange={(event) => onValueChange(event.target.value)} />
        </Field>
      </FieldGrid>
    </fieldset>
  );
}
