import { Plus, Trash2 } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { NAME_TYPES } from '@doru/domain';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Subcard } from '../../patterns/subcard/Subcard';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import { emptyNameDraft, nameDraftDisplay, type NameDraft } from './draft';
import styles from './NamesSection.module.css';

/** The vendor name fields kept verbatim on the name row. */
const NAME_VENDOR_FIELDS = ['callName', 'patronymic', 'title'] as const satisfies readonly (keyof NameDraft)[];

type NameTextField =
  | 'namePrefix'
  | 'givenName'
  | 'middleName'
  | 'surnamePrefix'
  | 'surname'
  | 'nameSuffix'
  | 'nickname';

type NameFieldLabel =
  | 'features.tree.names.first'
  | 'features.tree.names.middleName'
  | 'features.tree.names.last'
  | 'features.tree.names.titlePiece'
  | 'features.tree.names.suffix'
  | 'features.tree.names.surnamePrefix'
  | 'features.tree.names.nickname';

/** The structured name fields shown in the main grid, in reading order. */
const NAME_FIELDS = [
  { field: 'givenName', label: 'features.tree.names.first' },
  { field: 'middleName', label: 'features.tree.names.middleName' },
  { field: 'surname', label: 'features.tree.names.last' },
  { field: 'namePrefix', label: 'features.tree.names.titlePiece' },
  { field: 'nameSuffix', label: 'features.tree.names.suffix' },
  { field: 'surnamePrefix', label: 'features.tree.names.surnamePrefix' },
  { field: 'nickname', label: 'features.tree.names.nickname' },
] as const satisfies ReadonlyArray<{ field: NameTextField; label: NameFieldLabel }>;

/**
 * The editable list of a person's names: each name block carries its type,
 * the structured name fields (first/middle/last, title, suffix, surname
 * prefix, nickname), the vendor fields and the name-level attachments.
 * Every name is a top-level entry; there are no nested variants.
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
  const firstNameRef = useAutoFocusSelect<HTMLInputElement>(autoFocusName);

  const patch = (index: number, values: Partial<NameDraft>) =>
    onChange(names.map((name, i) => (i === index ? { ...name, ...values } : name)));

  const addName = () => onChange([...names, emptyNameDraft('other')]);

  const removeName = (index: number) => {
    onChange(names.filter((_, i) => i !== index));
    onNameRemoved?.();
  };

  return (
    <div className={styles['namesSection']}>
      {names.map((name, index) => (
        <Subcard key={name.id}>
          <div className={styles['head']}>
            <span className={styles['label']}>{nameDraftDisplay(name) || '—'}</span>
            <IconButton
              size="sm"
              label={nls.t('features.tree.names.remove')}
              icon={<Trash2 size={14} aria-hidden="true" />}
              onClick={() => removeName(index)}
            />
          </div>
          <Field label={nls.t('features.tree.names.type')}>
            <Select
              value={name.type}
              onChange={(event) =>
                patch(index, {
                  type: event.target.value,
                  ...(event.target.value === 'other' ? {} : { typePhrase: '' }),
                })
              }
            >
              <option value="">{nls.t('features.tree.names.type.none')}</option>
              {NAME_TYPES.map((type) => (
                <option key={type} value={type}>
                  {nls.t(`features.tree.names.type.${type}`)}
                </option>
              ))}
              {!(NAME_TYPES as readonly string[]).includes(name.type) && name.type !== '' && (
                <option value={name.type}>{name.type}</option>
              )}
            </Select>
          </Field>
          {name.type === 'other' && (
            <Field label={nls.t('features.tree.names.typePhrase')}>
              <Input value={name.typePhrase} onChange={(event) => patch(index, { typePhrase: event.target.value })} />
            </Field>
          )}
          <FieldGrid columns={3}>
            {NAME_FIELDS.map(({ field, label }) => (
              <NameField
                key={field}
                field={field}
                label={nls.t(label)}
                value={name[field]}
                inputRef={field === 'givenName' && index === 0 ? firstNameRef : undefined}
                onChange={(value) => patch(index, { [field]: value })}
              />
            ))}
          </FieldGrid>
          <details className={styles['vendorFields']}>
            <summary>{nls.t('features.tree.names.additional')}</summary>
            <FieldGrid columns={2}>
              {NAME_VENDOR_FIELDS.map((field) => (
                <Field key={field} label={nls.t(`features.tree.names.${field}`)}>
                  <Input value={name[field]} onChange={(event) => patch(index, { [field]: event.target.value })} />
                </Field>
              ))}
            </FieldGrid>
          </details>
          {renderAttachments?.(name)}
        </Subcard>
      ))}
      <Button size="sm" variant="secondary" icon={<Plus size={13} aria-hidden="true" />} onClick={addName}>
        {nls.t('features.tree.names.add')}
      </Button>
    </div>
  );
}

function NameField({
  field,
  label,
  value,
  inputRef,
  onChange,
}: {
  field: NameTextField;
  label: string;
  value: string;
  inputRef?: Ref<HTMLInputElement> | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Input ref={inputRef} name={field} value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}
