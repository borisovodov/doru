import { Paperclip, Plus, Star, Trash2 } from 'lucide-react';
import { useState, type ReactNode, type Ref } from 'react';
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
  NAME_PIECE_FIELDS,
  NAME_TYPES,
  addNamePiece,
  emptyDate,
  emptyNameDraft,
  middleNameOf,
  nameDraftDisplay,
  pieceOf,
  piecesOfKind,
  removeNamePiece,
  setMiddleName,
  setPieceValue,
  updateNamePiece,
  type DateDraft,
  type NameDraft,
} from './draft';
import type { NamePiece, NamePieceKind } from '@doru/domain';
import styles from './NamesSection.module.css';

/** The advanced list adds every extra piece kind except GIVN. */
const EXTRA_PIECE_FIELDS = NAME_PIECE_FIELDS.filter((kind) => kind !== 'GIVN');

/** The vendor name fields kept verbatim on the name row. */
const NAME_VENDOR_FIELDS = [
  'callName',
  'patronymic',
  'title',
  'shortName',
  'nameAsRecorded',
  'givenNameUsed',
] as const satisfies readonly (keyof NameDraft)[];

/**
 * The editable list of a person's names: each name block carries its type,
 * the GEDCOM name pieces (first/middle/last, title, suffix, surname prefix,
 * nickname), the additional vendor fields and the advanced piece editor.
 * Every name is a top-level entry; there are no nested variants.
 */
export function NamesSection({
  names,
  onChange,
  renderAttachments,
  renderPieceAttachments,
  autoFocusName = false,
  onNameRemoved,
}: {
  names: NameDraft[];
  onChange: (names: NameDraft[]) => void;
  renderAttachments?: ((name: NameDraft) => ReactNode) | undefined;
  renderPieceAttachments?: ((pieceId: string) => ReactNode) | undefined;
  /** Focuses the first name field when a new person tab opens. */
  autoFocusName?: boolean;
  /** Requests a save after a focused row-remove button disappears. */
  onNameRemoved?: (() => void) | undefined;
}) {
  const firstNameRef = useAutoFocusSelect<HTMLInputElement>(autoFocusName);
  const [expandedPieceId, setExpandedPieceId] = useState<string | null>(null);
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
            <NamePieceField
              label={nls.t('features.tree.names.first')}
              inputRef={index === 0 ? firstNameRef : undefined}
              value={pieceOf(name, 'GIVN')}
              pieceId={piecesOfKind(name, 'GIVN')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'GIVN', value))}
            />
            <MiddleNameField
              value={middleNameOf(name)}
              disabled={piecesOfKind(name, 'GIVN').length === 0}
              onChange={(value) => patch(index, setMiddleName(name, value))}
            />
            <NamePieceField
              label={nls.t('features.tree.names.last')}
              value={pieceOf(name, 'SURN')}
              pieceId={piecesOfKind(name, 'SURN')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'SURN', value))}
            />
            <NamePieceField
              label={nls.t('features.tree.names.titlePiece')}
              value={pieceOf(name, 'NPFX')}
              pieceId={piecesOfKind(name, 'NPFX')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'NPFX', value))}
            />
            <NamePieceField
              label={nls.t('features.tree.names.suffix')}
              value={pieceOf(name, 'NSFX')}
              pieceId={piecesOfKind(name, 'NSFX')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'NSFX', value))}
            />
            <NamePieceField
              label={nls.t('features.tree.names.surnamePrefix')}
              value={pieceOf(name, 'SPFX')}
              pieceId={piecesOfKind(name, 'SPFX')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'SPFX', value))}
            />
            <NamePieceField
              label={nls.t('features.tree.names.nickname')}
              value={pieceOf(name, 'NICK')}
              pieceId={piecesOfKind(name, 'NICK')[0]?.id}
              expandedPieceId={expandedPieceId}
              onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
              renderPieceAttachments={renderPieceAttachments}
              onChange={(value) => patch(index, setPieceValue(name, 'NICK', value))}
            />
          </FieldGrid>
          <ExtraPieces
            name={name}
            onChange={(next) => patch(index, next)}
            expandedPieceId={expandedPieceId}
            onTogglePiece={(pieceId) => setExpandedPieceId(expandedPieceId === pieceId ? null : pieceId)}
            renderPieceAttachments={renderPieceAttachments}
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

function NamePieceField({
  label,
  value,
  pieceId,
  inputRef,
  expandedPieceId,
  onTogglePiece,
  renderPieceAttachments,
  onChange,
}: {
  label: string;
  value: string;
  pieceId: string | undefined;
  inputRef?: Ref<HTMLInputElement> | undefined;
  expandedPieceId: string | null;
  onTogglePiece: (pieceId: string) => void;
  renderPieceAttachments: ((pieceId: string) => ReactNode) | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <div className={styles['partFieldRow']}>
        <Field label={label}>
          <Input ref={inputRef} value={value} onChange={(event) => onChange(event.target.value)} />
        </Field>
        {pieceId !== undefined && renderPieceAttachments !== undefined && (
          <IconButton
            size="sm"
            label={nls.t('features.tree.attachments.show')}
            icon={<Paperclip size={13} aria-hidden="true" />}
            onClick={() => onTogglePiece(pieceId)}
          />
        )}
      </div>
      {pieceId !== undefined && expandedPieceId === pieceId && renderPieceAttachments?.(pieceId)}
    </>
  );
}

/**
 * The Middle Name field keeps the raw text while it has focus, so a trailing
 * space is not trimmed away between keystrokes. The draft receives the
 * trimmed value on every change; blurring clears the raw display state.
 */
function MiddleNameField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  // null means "not focused": render the trimmed draft value. While focused,
  // the raw text keeps trailing spaces until the field is blurred.
  const [raw, setRaw] = useState<string | null>(null);
  return (
    <Field label={nls.t('features.tree.names.middleName')}>
      <Input
        value={raw ?? value}
        disabled={disabled}
        onFocus={() => setRaw(value)}
        onBlur={() => {
          if (raw !== null) {
            setRaw(null);
            onChange(raw);
          }
        }}
        onChange={(event) => {
          setRaw(event.target.value);
          onChange(event.target.value);
        }}
      />
    </Field>
  );
}

/**
 * The pieces beyond the first one of each kind. The labeled fields above
 * edit the first piece; these rows keep every additional piece reachable
 * instead of collapsing them on save. Extra GIVN rows expose only their
 * attachments — the Middle Name field owns their text.
 */
function extraPiecesOf(name: { pieces: NamePiece[] }): NamePiece[] {
  const seen = new Set<NamePiece['kind']>();
  return name.pieces.filter((piece) => {
    if (seen.has(piece.kind)) {
      return true;
    }
    seen.add(piece.kind);
    return false;
  });
}

function ExtraPieces<T extends { pieces: NamePiece[] }>({
  name,
  onChange,
  expandedPieceId,
  onTogglePiece,
  renderPieceAttachments,
  onNameRemoved,
}: {
  name: T;
  onChange: (next: T) => void;
  expandedPieceId: string | null;
  onTogglePiece: (pieceId: string) => void;
  renderPieceAttachments: ((pieceId: string) => ReactNode) | undefined;
  onNameRemoved?: (() => void) | undefined;
}) {
  const [newKind, setNewKind] = useState<NamePieceKind>('NPFX');
  const extras = extraPiecesOf(name);
  return (
    <div className={styles['extraParts']}>
      {extras.map((piece) => (
        <div key={piece.id}>
          <div className={styles['extraPartRow']}>
            {piece.kind === 'GIVN' ? (
              <>
                <span className={styles['extraPartKind']}>{nls.t('features.tree.names.piece.GIVN')}</span>
                <span className={styles['extraPartValue']}>{piece.value}</span>
              </>
            ) : (
              <>
                <Select
                  aria-label={nls.t('features.tree.names.piece.kind')}
                  value={piece.kind}
                  onChange={(event) =>
                    onChange(updateNamePiece(name, piece.id, { kind: event.target.value as NamePieceKind }))
                  }
                >
                  {EXTRA_PIECE_FIELDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {nls.t(`features.tree.names.piece.${kind}`)}
                    </option>
                  ))}
                </Select>
                <Input
                  aria-label={nls.t('features.tree.names.piece.value')}
                  value={piece.value}
                  onChange={(event) => onChange(updateNamePiece(name, piece.id, { value: event.target.value }))}
                />
              </>
            )}
            {renderPieceAttachments !== undefined && (
              <IconButton
                size="sm"
                label={nls.t('features.tree.attachments.show')}
                icon={<Paperclip size={13} aria-hidden="true" />}
                onClick={() => onTogglePiece(piece.id)}
              />
            )}
            <IconButton
              size="sm"
              label={nls.t('features.tree.names.piece.remove')}
              icon={<Trash2 size={14} aria-hidden="true" />}
              onClick={() => {
                onChange(removeNamePiece(name, piece.id));
                onNameRemoved?.();
              }}
            />
          </div>
          {expandedPieceId === piece.id && renderPieceAttachments?.(piece.id)}
        </div>
      ))}
      <div className={styles['addPartRow']}>
        <Select
          aria-label={nls.t('features.tree.names.piece.kind')}
          value={newKind}
          onChange={(event) => setNewKind(event.target.value as NamePieceKind)}
        >
          {EXTRA_PIECE_FIELDS.map((kind) => (
            <option key={kind} value={kind}>
              {nls.t(`features.tree.names.piece.${kind}`)}
            </option>
          ))}
        </Select>
        <Button
          size="sm"
          variant="secondary"
          icon={<Plus size={13} aria-hidden="true" />}
          onClick={() => onChange(addNamePiece(name, newKind))}
        >
          {nls.t('features.tree.names.piece.add')}
        </Button>
      </div>
    </div>
  );
}
