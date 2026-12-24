import { Button } from '../../atoms/button/Button';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Textarea } from '../../atoms/form/Textarea';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { NewRecord, NoteRecord } from '@doru/domain';
import { normalizeMultilineText } from '@doru/domain';
import { nls } from '../../nls';
import { compareNotesByLabel } from '../labels';
import styles from './NotesSection.module.css';

/**
 * The person's notes with inline editing. A note is owned by exactly one
 * record: editing changes its text, deleting removes it from that record.
 */
export function NotesSection({
  title,
  notes,
  onAdd,
  onUpdate,
  onDelete,
}: {
  /** Section title; defaults to the generic Notes label. */
  title?: string | undefined;
  notes: NewRecord<NoteRecord>[];
  onAdd: (text: string) => Promise<void>;
  onUpdate: (before: NewRecord<NoteRecord>, after: NewRecord<NoteRecord>) => Promise<void>;
  onDelete: (note: NewRecord<NoteRecord>) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const sortedNotes = [...notes].sort(compareNotesByLabel);

  const add = async () => {
    const text = normalizeMultilineText(draft, 'text');
    if (text === undefined) {
      return;
    }
    await onAdd(text);
    setDraft('');
  };

  const startEdit = (note: NewRecord<NoteRecord>) => {
    setEditingId(note.id);
    setEditText(note.text);
  };

  const saveEdit = async (note: NewRecord<NoteRecord>) => {
    const text = normalizeMultilineText(editText, 'text');
    if (text !== undefined && text !== note.text) {
      await onUpdate(note, { ...note, text });
    }
    setEditingId(null);
  };

  return (
    <SectionCard title={title ?? nls.t('features.tree.notes.title')}>
      {notes.length === 0 ? (
        <EmptyText>{nls.t('features.tree.notes.empty')}</EmptyText>
      ) : (
        <RowList>
          {sortedNotes.map((note) => (
            <AttachmentRow
              key={note.id}
              value={
                editingId === note.id ? (
                  <div className={styles['notesEdit']}>
                    <Textarea value={editText} onChange={(event) => setEditText(event.target.value)} autoFocus />
                    <div className={styles['notesEditActions']}>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={normalizeMultilineText(editText, 'text') === undefined}
                        onClick={() => void saveEdit(note)}
                      >
                        {nls.t('features.tree.save')}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                        {nls.t('features.tree.fact.cancel')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <span className={styles['notesText']}>{note.text}</span>
                )
              }
              actions={
                editingId === note.id ? undefined : (
                  <>
                    <IconButton
                      size="sm"
                      label={nls.t('features.tree.notes.edit')}
                      icon={<Pencil size={13} aria-hidden="true" />}
                      onClick={() => startEdit(note)}
                    />
                    <IconButton
                      size="sm"
                      label={nls.t('features.tree.notes.remove')}
                      icon={<Trash2 size={13} aria-hidden="true" />}
                      onClick={() => void onDelete(note)}
                    />
                  </>
                )
              }
            />
          ))}
        </RowList>
      )}
      <div className={styles['notesAdd']}>
        <Textarea
          rows={2}
          value={draft}
          placeholder={nls.t('features.tree.notes.placeholder')}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          variant="secondary"
          disabled={normalizeMultilineText(draft, 'text') === undefined}
          onClick={() => void add()}
        >
          {nls.t('features.tree.notes.add')}
        </Button>
      </div>
    </SectionCard>
  );
}
