import { Plus, Trash2 } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { NAME_TYPES } from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { Chip } from '../../atoms/display/Chip';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Menu, type MenuEntry } from '../../patterns/menu/Menu';
import { Subcard } from '../../patterns/subcard/Subcard';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import { emptyNameDraft, type NameDraft } from './draft';
import styles from './NamesSection.module.css';

type NameTextField =
  | 'namePrefix'
  | 'givenName'
  | 'middleName'
  | 'patronymic'
  | 'surnamePrefix'
  | 'surname'
  | 'nameSuffix'
  | 'nickname';

type NameFieldLabel =
  | 'features.tree.field.given'
  | 'features.tree.names.middleName'
  | 'features.tree.names.patronymic'
  | 'features.tree.field.surname'
  | 'features.tree.names.namePrefix'
  | 'features.tree.names.nameSuffix'
  | 'features.tree.names.surnamePrefix'
  | 'features.tree.names.nickname';

/** The structured name fields shown in the main grid, in reading order. */
const NAME_FIELDS = [
  { field: 'namePrefix', label: 'features.tree.names.namePrefix' },
  { field: 'givenName', label: 'features.tree.field.given' },
  { field: 'middleName', label: 'features.tree.names.middleName' },
  { field: 'patronymic', label: 'features.tree.names.patronymic' },
  { field: 'surnamePrefix', label: 'features.tree.names.surnamePrefix' },
  { field: 'surname', label: 'features.tree.field.surname' },
  { field: 'nameSuffix', label: 'features.tree.names.nameSuffix' },
  { field: 'nickname', label: 'features.tree.names.nickname' },
] as const satisfies ReadonlyArray<{ field: NameTextField; label: NameFieldLabel }>;

/** Localized labels for the GEDCOM name-type vocabulary. */
const NAME_TYPE_LABELS: Record<(typeof NAME_TYPES)[number], MessageKey> = {
  birth: 'features.tree.names.type.birth',
  maiden: 'features.tree.names.type.maiden',
  married: 'features.tree.names.type.married',
  immigrant: 'features.tree.names.type.immigrant',
  aka: 'features.tree.names.type.aka',
  professional: 'features.tree.names.type.professional',
  religious: 'features.tree.names.type.religious',
};

/**
 * The editable list of a person's names: each name block carries the
 * structured name fields (name prefix, given, middle, patronymic, surname
 * prefix, surname, name suffix, nickname) and the name-level attachments.
 * Every name is a top-level entry; there are no nested variants.
 *
 * The untyped default name is the editor's primary row: the person draft
 * always supplies one and it cannot be removed. A typed-only list still
 * protects its first row as a fallback. The type of any other name is chosen
 * when the name is added and is not edited in place.
 *
 * The cards render in the order of the draft array. After a load or save that
 * order is the canonical one, but the list is not re-sorted while the user
 * edits, so cards do not jump under the cursor.
 */
export function NamesSection({
  names,
  onChange,
  renderAttachments,
  autoFocusName = false,
  onNameRemoved,
}: {
  names: NameDraft[];
  onChange: (names: NameDraft[]) => void;
  renderAttachments?: ((name: NameDraft) => ReactNode) | undefined;
  /** Focuses the first name field when a new person tab opens. */
  autoFocusName?: boolean | undefined;
  /** Requests a save after a focused row-remove button disappears. */
  onNameRemoved?: (() => void) | undefined;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusNameId, setFocusNameId] = useState<string | undefined>(undefined);
  const addNameTriggerId = useId();

  const defaultIndex = (() => {
    const untyped = names.findIndex((name) => name.type.trim() === '');
    return untyped === -1 ? 0 : untyped;
  })();

  const patch = (index: number, values: Partial<NameDraft>) =>
    onChange(names.map((name, i) => (i === index ? { ...name, ...values } : name)));

  const addName = (type: string) => {
    const name = emptyNameDraft(type);
    setFocusNameId(name.id);
    onChange([...names, name]);
  };

  const removeName = (index: number) => {
    if (index === defaultIndex) {
      return;
    }
    onChange(names.filter((_, i) => i !== index));
    onNameRemoved?.();
  };

  const typeLabel = (type: string): string | undefined => {
    const value = type.trim();
    if (value === '') {
      return undefined;
    }
    const label = (NAME_TYPE_LABELS as Partial<Record<string, MessageKey>>)[value];
    return label === undefined ? value : nls.t(label);
  };

  const menuEntries = NAME_TYPES.map((type): MenuEntry => ({
    kind: 'item',
    id: type,
    label: nls.t(NAME_TYPE_LABELS[type]),
    onSelect: () => addName(type),
  }));

  return (
    <div className={styles['namesSection']}>
      {names.map((name, index) => {
        const type = typeLabel(name.type);
        const removable = index !== defaultIndex;
        return (
          <Subcard key={name.id}>
            {type !== undefined || removable ? (
              <div className={styles['head']}>
                {type !== undefined ? <Chip variant="raised">{type}</Chip> : null}
                {removable ? (
                  <IconButton
                    size="sm"
                    className={styles['remove']}
                    label={nls.t('features.tree.names.remove')}
                    icon={<Trash2 size={14} aria-hidden="true" />}
                    onClick={() => removeName(index)}
                  />
                ) : null}
              </div>
            ) : null}
            <FieldGrid columns={3}>
              {NAME_FIELDS.map(({ field, label }) => (
                <NameField
                  key={field}
                  field={field}
                  label={nls.t(label)}
                  value={name[field]}
                  autoFocus={field === 'givenName' && ((index === 0 && autoFocusName) || name.id === focusNameId)}
                  onChange={(value) => patch(index, { [field]: value })}
                />
              ))}
            </FieldGrid>
            {renderAttachments?.(name)}
          </Subcard>
        );
      })}
      <div className={styles['addName']}>
        <Button
          id={addNameTriggerId}
          size="sm"
          variant="secondary"
          icon={<Plus size={13} aria-hidden="true" />}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {nls.t('features.tree.names.add')}
        </Button>
        {menuOpen ? (
          <div className={styles['addNameMenu']}>
            <Menu
              title={nls.t('features.tree.names.add')}
              entries={menuEntries}
              triggerId={addNameTriggerId}
              onClose={() => setMenuOpen(false)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function NameField({
  field,
  label,
  value,
  autoFocus = false,
  onChange,
}: {
  field: NameTextField;
  label: string;
  value: string;
  autoFocus?: boolean | undefined;
  onChange: (value: string) => void;
}) {
  const ref = useAutoFocusSelect<HTMLInputElement>(autoFocus);
  return (
    <Field label={label}>
      <Input ref={ref} name={field} value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}
