import { useState, type SubmitEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { PersonRecord } from '@doru/domain';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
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
      sex: 'U',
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
