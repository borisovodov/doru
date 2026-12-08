import { Paperclip, Plus, Star, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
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
import {
  NAME_PART_FIELDS,
  NAME_TYPES,
  addNamePart,
  emptyDate,
  emptyNameDraft,
  nameDraftDisplay,
  partOf,
  partsOfKind,
  removeNamePart,
  setPartValue,
  updateNamePart,
  type DateDraft,
  type NameDraft,
} from './draft';
import type { NamePart, NamePartKind } from '@doru/domain';
import styles from './NamesSection.module.css';

/** The vendor name fields kept verbatim on the name row. */
const NAME_VENDOR_FIELDS = [
  'callName',
  'middleName',
  'patronymic',
  'marriedName',
  'aka',
  'title',
  'shortName',
  'nameAsRecorded',
  'givenNameUsed',
] as const satisfies readonly (keyof NameDraft)[];

/**
 * The editable list of a person's names: each name block carries its type,
 * the name-part fields and (for imported names) the verbatim display form.
 * Every name is a top-level entry; there are no nested variants.
 */
export function NamesSection({
  names,
  onChange,
  renderAttachments,
  renderPartAttachments,
  autoFocusName = false,
  onNameRemoved,
}: {
  names: NameDraft[];
  onChange: (names: NameDraft[]) => void;
  renderAttachments?: ((name: NameDraft) => ReactNode) | undefined;
  renderPartAttachments?: ((partId: string) => ReactNode) | undefined;
  /** Focuses the first name's display form when a new person tab opens. */
  autoFocusName?: boolean;
  /** Requests a save after a focused row-remove button disappears. */
  onNameRemoved?: (() => void) | undefined;
}) {
  const displayFormRef = useAutoFocusSelect<HTMLInputElement>(autoFocusName);
  const [expandedPartId, setExpandedPartId] = useState<string | null>(null);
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
            <Select value={name.type} onChange={(event) => patch(index, { type: event.target.value })}>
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
          <DateEditor
            label={nls.t('features.tree.names.date')}
            value={name.date ?? emptyDate()}
            onChange={(date) => setDate(index, date)}
          />
          <Field label={nls.t('features.tree.names.displayForm')}>
            <Input
              ref={index === 0 ? displayFormRef : undefined}
              value={partOf(name, 'full')}
              onChange={(event) => patch(index, setPartValue(name, 'full', event.target.value))}
            />
          </Field>
          <FieldGrid columns={3}>
            {NAME_PART_FIELDS.map((field) => (
              <NamePartField
                key={field}
                field={field}
                value={partOf(name, field)}
                partId={partsOfKind(name, field)[0]?.id}
                expandedPartId={expandedPartId}
                onTogglePart={(partId) => setExpandedPartId(expandedPartId === partId ? null : partId)}
                renderPartAttachments={renderPartAttachments}
                onChange={(value) => patch(index, setPartValue(name, field, value))}
              />
            ))}
          </FieldGrid>
          <ExtraParts
            name={name}
            onChange={(next) => patch(index, next)}
            expandedPartId={expandedPartId}
            onTogglePart={(partId) => setExpandedPartId(expandedPartId === partId ? null : partId)}
            renderPartAttachments={renderPartAttachments}
            onNameRemoved={onNameRemoved}
          />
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

function NamePartField({
  field,
  value,
  partId,
  expandedPartId,
  onTogglePart,
  renderPartAttachments,
  onChange,
}: {
  field: (typeof NAME_PART_FIELDS)[number];
  value: string;
  partId: string | undefined;
  expandedPartId: string | null;
  onTogglePart: (partId: string) => void;
  renderPartAttachments: ((partId: string) => ReactNode) | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <div className={styles['partFieldRow']}>
        <Field label={nls.t(`features.tree.names.part.${field}`)}>
          <Input value={value} onChange={(event) => onChange(event.target.value)} />
        </Field>
        {partId !== undefined && renderPartAttachments !== undefined && (
          <IconButton
            size="sm"
            label={nls.t('features.tree.attachments.show')}
            icon={<Paperclip size={13} aria-hidden="true" />}
            onClick={() => onTogglePart(partId)}
          />
        )}
      </div>
      {partId !== undefined && expandedPartId === partId && renderPartAttachments?.(partId)}
    </>
  );
}

/**
 * The parts beyond the first one of each kind. The six labeled fields above
 * edit the first part; these rows keep every additional given/surname/… part
 * reachable instead of collapsing them on save.
 */
function extraPartsOf(name: { parts: NamePart[] }): NamePart[] {
  const seen = new Set<string>();
  return name.parts.filter((part) => {
    if (part.kind === 'full') {
      return false;
    }
    if (seen.has(part.kind)) {
      return true;
    }
    seen.add(part.kind);
    return false;
  });
}

function ExtraParts<T extends { parts: NamePart[] }>({
  name,
  onChange,
  expandedPartId,
  onTogglePart,
  renderPartAttachments,
  onNameRemoved,
}: {
  name: T;
  onChange: (next: T) => void;
  expandedPartId: string | null;
  onTogglePart: (partId: string) => void;
  renderPartAttachments: ((partId: string) => ReactNode) | undefined;
  onNameRemoved?: (() => void) | undefined;
}) {
  const [newKind, setNewKind] = useState<NamePartKind>('given');
  const extras = extraPartsOf(name);
  return (
    <div className={styles['extraParts']}>
      {extras.map((part) => {
        const kinds: readonly (typeof NAME_PART_FIELDS)[number][] = (NAME_PART_FIELDS as readonly string[]).includes(
          part.kind,
        )
          ? NAME_PART_FIELDS
          : [...NAME_PART_FIELDS, part.kind as (typeof NAME_PART_FIELDS)[number]];
        return (
          <div key={part.id}>
            <div className={styles['extraPartRow']}>
              <Select
                aria-label={nls.t('features.tree.names.part.kind')}
                value={part.kind}
                onChange={(event) =>
                  onChange(updateNamePart(name, part.id, { kind: event.target.value as NamePartKind }))
                }
              >
                {kinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {nls.t(`features.tree.names.part.${kind}`)}
                  </option>
                ))}
              </Select>
              <Input
                aria-label={nls.t('features.tree.names.part.value')}
                value={part.value}
                onChange={(event) => onChange(updateNamePart(name, part.id, { value: event.target.value }))}
              />
              {renderPartAttachments !== undefined && (
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.attachments.show')}
                  icon={<Paperclip size={13} aria-hidden="true" />}
                  onClick={() => onTogglePart(part.id)}
                />
              )}
              <IconButton
                size="sm"
                label={nls.t('features.tree.names.part.remove')}
                icon={<Trash2 size={14} aria-hidden="true" />}
                onClick={() => {
                  onChange(removeNamePart(name, part.id));
                  onNameRemoved?.();
                }}
              />
            </div>
            {expandedPartId === part.id && renderPartAttachments?.(part.id)}
          </div>
        );
      })}
      <div className={styles['addPartRow']}>
        <Select
          aria-label={nls.t('features.tree.names.part.kind')}
          value={newKind}
          onChange={(event) => setNewKind(event.target.value as NamePartKind)}
        >
          {NAME_PART_FIELDS.map((kind) => (
            <option key={kind} value={kind}>
              {nls.t(`features.tree.names.part.${kind}`)}
            </option>
          ))}
        </Select>
        <Button
          size="sm"
          variant="secondary"
          icon={<Plus size={13} aria-hidden="true" />}
          onClick={() => onChange(addNamePart(name, newKind))}
        >
          {nls.t('features.tree.names.part.add')}
        </Button>
      </div>
    </div>
  );
}
