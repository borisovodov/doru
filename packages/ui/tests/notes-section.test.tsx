import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { NoteRecord, NewRecord } from '@doru/domain';
import { NotesSection } from '../src/domain/notes/NotesSection';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const note: NewRecord<NoteRecord> = {
  id: 'N1',
  text: 'Existing note',
  targetType: 'person',
  targetId: 'P1',
};

const noop = async () => undefined;

describe('NotesSection', () => {
  it('sorts notes by their text and id', () => {
    renderUi(
      <NotesSection
        notes={[
          { ...note, id: 'N2', text: 'Zeta' },
          { ...note, id: 'N1', text: 'Alpha' },
        ]}
        onAdd={noop}
        onUpdate={noop}
        onDelete={noop}
      />,
    );

    const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
    expect(rows).toEqual(['Alpha', 'Zeta']);
  });

  it('edits the note through the update callback', async () => {
    const onUpdate = vi.fn(async () => undefined);
    renderUi(<NotesSection notes={[note]} onAdd={noop} onUpdate={onUpdate} onDelete={noop} />);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.edit') }));
    fireEvent.change(screen.getByDisplayValue(note.text), { target: { value: 'Updated note' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(note, expect.objectContaining({ text: 'Updated note' })));
  });

  it('deletes the note through the delete callback', async () => {
    const onDelete = vi.fn(async () => undefined);
    renderUi(<NotesSection notes={[note]} onAdd={noop} onUpdate={noop} onDelete={onDelete} />);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.remove') }));

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(note));
  });

  it('disables adding and editing while the required text is empty', () => {
    renderUi(<NotesSection notes={[note]} onAdd={noop} onUpdate={noop} onDelete={noop} />);

    const add = screen.getByRole('button', { name: nls.t('features.tree.notes.add') });
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tree.notes.placeholder')), {
      target: { value: 'New note' },
    });
    expect(add).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.edit') }));
    const edit = screen.getByDisplayValue(note.text);
    fireEvent.change(edit, { target: { value: '   ' } });
    const save = screen.getByRole('button', { name: nls.t('features.tree.save') });
    expect(save).toBeDisabled();
    fireEvent.change(edit, { target: { value: 'Updated note' } });
    expect(save).toBeEnabled();
  });

  it('adds a note from the button, not on Enter', async () => {
    const onAdd = vi.fn(async () => undefined);
    renderUi(<NotesSection notes={[]} onAdd={onAdd} onUpdate={noop} onDelete={noop} />);

    const field = screen.getByPlaceholderText(nls.t('features.tree.notes.placeholder'));
    expect(field.tagName).toBe('TEXTAREA');
    fireEvent.change(field, { target: { value: 'First line\nSecond line' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.add') }));

    await waitFor(() => expect(onAdd).toHaveBeenCalledWith('First line\nSecond line'));
  });
});
