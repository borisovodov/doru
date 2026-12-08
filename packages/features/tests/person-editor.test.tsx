import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { newPersonDraft, personToDraft } from '@doru/ui/domain';
import type { PersonRecord, PlaceRecord } from '@doru/domain';
import { PersonEditor, type MediaTargetApi, type PersonEditorApi } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function renderEditor(overrides: { onSave?: () => void; onCancel?: () => void } = {}) {
  const draft = newPersonDraft(nls.t('features.tree.person.newPerson'));
  const onChange = vi.fn();
  const api = stubApi<PersonEditorApi>({
    getFamilies: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });

  renderUi(
    <PersonEditor
      draft={draft}
      persons={[]}
      onChange={onChange}
      onSave={overrides.onSave ?? vi.fn()}
      onCancel={overrides.onCancel}
      api={api}
      mediaApi={mediaApi}
    />,
  );

  return { draft, onChange };
}

const linkedPlace: PlaceRecord = {
  id: 'place-b',
  place: 'Place B',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function savedEditor(getPlaces: () => Promise<PlaceRecord[]>) {
  const person: PersonRecord = {
    id: 'person-1',
    sex: 'F',
    names: [
      {
        id: 'name-1',
        pieces: [{ id: 'name-1-GIVN0', kind: 'GIVN' as const, value: 'Ada', position: 0 }],
      },
    ],
    facts: [{ id: 'fact-1', personId: 'person-1', tag: 'BIRT', placeId: linkedPlace.id }],
  };
  const other: PersonRecord = { id: 'person-2', sex: 'U', names: [], facts: [] };
  const api = stubApi<PersonEditorApi>({
    getFamilies: async () => [],
    getPlaces,
    getFacts: async () => person.facts,
    getAddresses: async () => [],
    getNotes: async () => [],
    getCitations: async () => [],
    getSources: async () => [],
    getMedia: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getContacts: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });
  const draft = personToDraft(person);
  const element = (persons: PersonRecord[]) => (
    <PersonEditor draft={draft} persons={persons} onChange={vi.fn()} onSave={vi.fn()} api={api} mediaApi={mediaApi} />
  );
  return { person, other, element };
}

describe('PersonEditor', () => {
  it('renders a new person and wires the header actions', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    renderEditor({ onSave, onCancel });

    expect(screen.getByLabelText(nls.t('features.personEditor.title'))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: nls.t('features.tree.person.newPerson') })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: nls.t('features.tree.names.title') })).toBeInTheDocument();
    // A new person has no saved-record attachment sections yet.
    expect(screen.queryByRole('heading', { name: nls.t('features.tree.media.title') })).not.toBeInTheDocument();
    const nameInput = screen.getByDisplayValue(nls.t('features.tree.person.newPerson'));
    expect(nameInput).toHaveFocus();
    expect((nameInput as HTMLInputElement).selectionStart).toBe(0);
    expect((nameInput as HTMLInputElement).selectionEnd).toBe(nls.t('features.tree.person.newPerson').length);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.back') }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('reports a changed sex through onChange', () => {
    const { onChange } = renderEditor();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.sex')), { target: { value: 'F' } });

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sex: 'F' }));
  });

  it('ignores a superseded place-list response', async () => {
    const first = deferred<PlaceRecord[]>();
    const second = deferred<PlaceRecord[]>();
    const getPlaces = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { person, other, element } = savedEditor(getPlaces);

    const view = renderUi(element([person]));
    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(1));
    view.rerender(element([person, other]));
    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(2));

    await act(async () => {
      second.resolve([linkedPlace]);
      await second.promise;
    });
    expect(await screen.findByText(/Place B/)).toBeInTheDocument();

    await act(async () => {
      first.resolve([]);
      await first.promise;
    });
    expect(screen.getByText(/Place B/)).toBeInTheDocument();
  });

  it('offers retry after a current place-list failure', async () => {
    const getPlaces = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([linkedPlace]);
    const { person, element } = savedEditor(getPlaces);

    renderUi(element([person]));
    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(1));
    // The facts load asynchronously too; wait for the row before clicking it
    // instead of racing the fact-list render on slower CI runners.
    fireEvent.click(await screen.findByText('BIRT', { selector: 'span.event-type' }));

    expect(await screen.findByText(nls.t('features.tree.place.loadFailed'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));

    expect(await screen.findByText('Place B')).toBeInTheDocument();
  });
});
