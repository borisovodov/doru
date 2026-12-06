import type { FamilyRecord, PersonRecord } from '@doru/core';
import { Button, EmptyText } from '@doru/ui';
import { familyLabel } from '@doru/ui/domain';
import { nls } from '../nls';
import styles from './FamilyTargetPicker.module.css';

export interface FamilyTargetPickerProps {
  title: string;
  families: FamilyRecord[];
  persons: PersonRecord[];
  onPick(familyId: string | null): void;
  /** Offer a "new family" option after the existing families. */
  allowNew?: boolean;
}

/**
 * A tiny chooser shown only when a quick-add action has more than one possible
 * union/parent family. It is not a union toolbar: clicking a line opens the
 * family tab instead.
 */
export function FamilyTargetPicker({ title, families, persons, onPick, allowNew = false }: FamilyTargetPickerProps) {
  const personById = new Map(persons.map((person) => [person.id, person]));
  return (
    <div className={styles['picker']} role="group" aria-label={title}>
      <span className={styles['title']}>{title}</span>
      {families.length === 0 ? <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText> : null}
      <div className={styles['list']}>
        {families.map((family) => (
          <Button key={family.id} size="sm" variant="secondary" onClick={() => onPick(family.id)}>
            {familyLabel(family, personById)}
          </Button>
        ))}
        {allowNew ? (
          <Button size="sm" variant="ghost" onClick={() => onPick(null)}>
            {nls.t('tree.canvas.newFamily')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
