import { useState, type SubmitEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { NewRecord, PersonRecord, Sex } from '@doru/domain';
import { normalizeText } from '@doru/domain';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
import { cx } from '../../lib/cx';
import { nls } from '../../nls';
import styles from './PersonCardEditor.module.css';

export interface PersonCardEditorProps {
  onSave: (person: NewRecord<PersonRecord>) => void;
  onCancel: () => void;
  autoFocus?: boolean;
  /** Accessible name for the draft form (Add child, Add sibling, …). */
  label?: string | undefined;
  /** The save is running; block a duplicate submit. */
  saving?: boolean | undefined;
}

/** The compact name form that appears inside a draft person card. */
export function PersonCardEditor({
  onSave,
  onCancel,
  autoFocus = false,
  label,
  saving = false,
}: PersonCardEditorProps) {
  const [given, setGiven] = useState('');
  const [surname, setSurname] = useState('');
  const [sex, setSex] = useState<Sex>('U');

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const hasContent =
      normalizeText(given, 'givenName') !== undefined || normalizeText(surname, 'surname') !== undefined;
    onSave({
      id: crypto.randomUUID(),
      names: hasContent
        ? [
            {
              id: crypto.randomUUID(),
              ...(given !== '' ? { givenName: given } : {}),
              ...(surname !== '' ? { surname } : {}),
            },
          ]
        : [],
      sex,
      facts: [],
    });
  };

  return (
    <form className={styles['form']} onSubmit={save} aria-label={label ?? nls.t('tree.canvas.addFirstPerson')}>
      <div className={styles['fields']}>
        <Input
          controlSize="sm"
          value={given}
          placeholder={nls.t('features.tree.field.given')}
          aria-label={nls.t('features.tree.field.given')}
          onChange={(event) => setGiven(event.target.value)}
          autoFocus={autoFocus}
        />
        <Input
          controlSize="sm"
          value={surname}
          placeholder={nls.t('features.tree.field.surname')}
          aria-label={nls.t('features.tree.field.surname')}
          onChange={(event) => setSurname(event.target.value)}
        />
        <div className={styles['sex']} role="group" aria-label={nls.t('features.tree.field.sex')}>
          <button
            type="button"
            className={cx(styles['sexOption'], styles['sexFemale'])}
            aria-pressed={sex === 'F'}
            onClick={() => setSex((current) => (current === 'F' ? 'U' : 'F'))}
          >
            {nls.t('features.tree.sex.F')}
          </button>
          <button
            type="button"
            className={cx(styles['sexOption'], styles['sexMale'])}
            aria-pressed={sex === 'M'}
            onClick={() => setSex((current) => (current === 'M' ? 'U' : 'M'))}
          >
            {nls.t('features.tree.sex.M')}
          </button>
        </div>
      </div>
      <div className={styles['actions']}>
        <IconButton
          type="submit"
          size="sm"
          label={nls.t('features.tree.save')}
          icon={<Check size={14} aria-hidden="true" />}
          disabled={saving}
        />
        <IconButton
          type="button"
          size="sm"
          label={nls.t('tree.canvas.cancel')}
          icon={<X size={14} aria-hidden="true" />}
          onClick={onCancel}
        />
      </div>
    </form>
  );
}
