import { useState, type SubmitEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { PersonRecord, Sex } from '@doru/domain';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
import { cx } from '../../lib/cx';
import { nls } from '../../nls';
import styles from './PersonCardEditor.module.css';

export interface PersonCardEditorProps {
  onSave: (person: PersonRecord) => void;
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
    const trimmedGiven = given.trim();
    const trimmedSurname = surname.trim();
    if (!trimmedGiven && !trimmedSurname) {
      return;
    }
    onSave({
      id: crypto.randomUUID(),
      names: [
        {
          id: crypto.randomUUID(),
          pieces: [
            ...(trimmedGiven !== ''
              ? [{ id: crypto.randomUUID(), kind: 'GIVN' as const, value: trimmedGiven, position: 0 }]
              : []),
            ...(trimmedSurname !== ''
              ? [
                  {
                    id: crypto.randomUUID(),
                    kind: 'SURN' as const,
                    value: trimmedSurname,
                    position: trimmedGiven !== '' ? 1 : 0,
                  },
                ]
              : []),
          ],
        },
      ],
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
          disabled={saving || (!given.trim() && !surname.trim())}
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
