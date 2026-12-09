import { Plus, Star, Trash2 } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { ReorderButtons } from '../../atoms/reorder-buttons/ReorderButtons';
import { Subcard } from '../../patterns/subcard/Subcard';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import { DateEditor } from '../date/DateEditor';
import { moveItem } from '../reorder';
import { NAME_TYPES, emptyDate, emptyNameDraft, nameDraftDisplay, type DateDraft, type NameDraft } from './draft';
import styles from './NamesSection.module.css';

/** The vendor name fields kept verbatim on the name row. */
const NAME_VENDOR_FIELDS = [
  'callName',
  'patronymic',
  'title',
  'shortName',
  'nameAsRecorded',
  'givenNameUsed',
] as const satisfies readonly (keyof NameDraft)[];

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

  const addName = () => onChange([...names, emptyNameDraft()]);

  const removeName = (index: number) => {
    onChange(names.filter((_, i) => i !== index));
    onNameRemoved?.();
  };

  /**
   * Marks the name as the primary one: the flag moves with it to the front
   * of the list, the position the display name is read from.
   */
  const markPrimary = (index: number) => {
    const current = names[index];
    if (current === undefined) {
      return;
    }
    const target: NameDraft = { ...current, primary: true };
    const others = names.map((name, i) => (i === index ? target : { ...name, primary: false }));
    onChange([target, ...others.filter((name) => name.id !== target.id)]);
  };

  /**
   * Keep the date draft even when it is empty: the type/calendar selection is
   * an editor state, and saving drops a date without components.
   */
  const setDate = (index: number, date: DateDraft) => {
    patch(index, { date });
  };

  return (
    <div className={styles['namesSection']}>
      {names.map((name, index) => (
        <Subcard key={name.id}>
          <div className={styles['head']}>
            <span className={styles['label']}>{nameDraftDisplay(name) || '—'}</span>
            <ReorderButtons
              upLabel={nls.t('features.tree.reorder.up')}
              downLabel={nls.t('features.tree.reorder.down')}
              canMoveUp={index > 0}
              canMoveDown={index < names.length - 1}
              onMoveUp={() => onChange(moveItem(names, index, index - 1))}
              onMoveDown={() => onChange(moveItem(names, index, index + 1))}
            />
            <IconButton
              size="sm"
              label={nls.t('features.tree.names.primary')}
              icon={<Star size={14} fill={name.primary ? 'currentColor' : 'none'} aria-hidden="true" />}
              onClick={() => markPrimary(index)}
            />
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
          <DateEditor
            label={nls.t('features.tree.names.date')}
            value={name.date ?? emptyDate()}
            onChange={(date) => setDate(index, date)}
          />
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
