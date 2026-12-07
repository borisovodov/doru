import type { FamilyRecord, PersonRecord } from '@doru/domain';
import { Button, EmptyText } from '@doru/ui';
import { displayName, familyLabel } from '@doru/ui/domain';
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

const LABEL_SEPARATOR = ' · ';
const ID_SUFFIX_LENGTH = 8;

/**
 * Families with the same partners produce the same `familyLabel`, so the
 * picker appends a visible, accessible distinguisher: the children when they
 * exist, otherwise a stable fragment of the family id. A second pass adds the
 * id fragment if the child names still collide (for example two families with
 * identical children).
 */
function familyLabels(families: FamilyRecord[], personById: Map<string, PersonRecord>): string[] {
  const baseLabels = families.map((family) => familyLabel(family, personById));
  const baseCounts = new Map<string, number>();
  for (const label of baseLabels) {
    baseCounts.set(label, (baseCounts.get(label) ?? 0) + 1);
  }

  const labels = families.map((family, index) => {
    const base = baseLabels[index] ?? family.id;
    if ((baseCounts.get(base) ?? 0) < 2) {
      return base;
    }
    const childNames = family.children
      .map((childId) => displayName(personById.get(childId)))
      .filter((name) => name !== '?');
    const suffix = childNames.length > 0 ? childNames.join(', ') : family.id.slice(0, ID_SUFFIX_LENGTH);
    return `${base}${LABEL_SEPARATOR}${suffix}`;
  });

  const labelCounts = new Map<string, number>();
  for (const label of labels) {
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  return labels.map((label, index) => {
    const family = families[index];
    if (family === undefined || (labelCounts.get(label) ?? 0) < 2) {
      return label;
    }
    return `${label}${LABEL_SEPARATOR}${family.id.slice(0, ID_SUFFIX_LENGTH)}`;
  });
}

/**
 * A tiny chooser shown only when a quick-add action has more than one possible
 * union/parent family. It is not a union toolbar: clicking a line opens the
 * family tab instead.
 */
export function FamilyTargetPicker({ title, families, persons, onPick, allowNew = false }: FamilyTargetPickerProps) {
  const personById = new Map(persons.map((person) => [person.id, person]));
  const labels = familyLabels(families, personById);
  return (
    <div className={styles['picker']} role="group" aria-label={title}>
      <span className={styles['title']}>{title}</span>
      {families.length === 0 ? <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText> : null}
      <div className={styles['list']} data-canvas-no-wheel>
        {families.map((family, index) => (
          <Button
            key={family.id}
            className={styles['familyButton']}
            size="sm"
            variant="secondary"
            onClick={() => onPick(family.id)}
          >
            {labels[index]}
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
