import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { emptyFamilyDraft, emptyMarriageStatusDraft } from '@doru/ui/domain';
import type { PersonRecord, PlaceRecord } from '@doru/domain';
import { FamilyEditor } from '@doru/features';
import type { FamilyEditorApi } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const ada: PersonRecord = {
  id: 'person-ada',
  sex: 'F',
  names: [
    {
      id: 'name-ada',
      pieces: [
        { id: 'name-ada-GIVN0', kind: 'GIVN' as const, value: 'Ada', position: 0 },
        { id: 'name-ada-SURN1', kind: 'SURN' as const, value: 'Lovelace', position: 1 },
      ],
    },
  ],
  facts: [],
};

const grace: PersonRecord = {
  id: 'person-grace',
  sex: 'F',
  names: [
    {
      id: 'name-grace',
      pieces: [
        { id: 'name-grace-GIVN0', kind: 'GIVN' as const, value: 'Grace', position: 0 },
        { id: 'name-grace-SURN1', kind: 'SURN' as const, value: 'Hopper', position: 1 },
      ],
    },
  ],
  facts: [],
};

const placeB: PlaceRecord = {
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

async function renderEditor(draft = emptyFamilyDraft()) {
  const onChange = vi.fn();
  const api = stubApi<FamilyEditorApi>({
    getFacts: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
  });

  renderUi(
    <FamilyEditor
      draft={draft}
      onChange={onChange}
      persons={[ada, grace]}
      families={[]}
      sources={[]}
      api={api}
      onOpenSource={vi.fn()}
    />,
  );

  await act(async () => {});
  return { draft, onChange };
}

describe('FamilyEditor', () => {
  it('adds a partner and a child from the candidate lists', async () => {
    const { onChange } = await renderEditor();
    const selects = screen.getAllByRole('combobox');
    const addPartner = screen.getByRole('button', { name: nls.t('features.tree.families.addPartner') });
    const addChild = screen.getByRole('button', { name: nls.t('features.tree.families.addChild') });
    expect(addPartner).toBeDisabled();
    expect(addChild).toBeDisabled();

    fireEvent.change(selects[0]!, { target: { value: ada.id } });
    expect(addPartner).toBeEnabled();
    fireEvent.click(addPartner);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ partnerLinks: [expect.objectContaining({ personId: ada.id })] }),
    );

    fireEvent.change(selects[1]!, { target: { value: grace.id } });
    expect(addChild).toBeEnabled();
    fireEvent.click(addChild);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ childLinks: [expect.objectContaining({ childId: grace.id })] }),
    );
  });

  it('reports family details through onChange', async () => {
    const { onChange } = await renderEditor();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.family.unionKind')), {
      target: { value: 'civil' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ unionKind: 'civil' }));
  });

  it('removes a marriage status with its own label', async () => {
    const draft = { ...emptyFamilyDraft(), marriageStatuses: [emptyMarriageStatusDraft()] };
    const { onChange } = await renderEditor(draft);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.family.removeMarriageStatus') }));

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ marriageStatuses: [] }));
  });

  it('ignores a superseded place-list response', async () => {
    const first = deferred<PlaceRecord[]>();
    const second = deferred<PlaceRecord[]>();
    const getPlaces = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const draft = {
      ...emptyFamilyDraft(),
      marriageStatuses: [{ ...emptyMarriageStatusDraft(), status: 'married', placeId: placeB.id }],
    };
    const api = stubApi<FamilyEditorApi>({
      getFacts: async () => [],
      getPlaces,
      getAddresses: async () => [],
    });
    const element = (persons: PersonRecord[]) => (
      <FamilyEditor
        draft={draft}
        onChange={vi.fn()}
        persons={persons}
        families={[]}
        sources={[]}
        api={api}
        onOpenSource={vi.fn()}
      />
    );
    const view = renderUi(element([ada]));

    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(1));
    view.rerender(element([ada, grace]));
    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(2));

    await act(async () => {
      second.resolve([placeB]);
      await second.promise;
    });
    expect(await screen.findByText('Place B')).toBeInTheDocument();

    await act(async () => {
      first.resolve([]);
      await first.promise;
    });
    expect(screen.getByText('Place B')).toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tree.place.notFound'))).not.toBeInTheDocument();
  });

  it('offers retry after a current place-list failure', async () => {
    const getPlaces = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([placeB]);
    const api = stubApi<FamilyEditorApi>({
      getFacts: async () => [],
      getPlaces,
      getAddresses: async () => [],
    });
    const draft = {
      ...emptyFamilyDraft(),
      marriageStatuses: [{ ...emptyMarriageStatusDraft(), status: 'married', placeId: placeB.id }],
    };
    renderUi(
      <FamilyEditor
        draft={draft}
        onChange={vi.fn()}
        persons={[ada]}
        families={[]}
        sources={[]}
        api={api}
        onOpenSource={vi.fn()}
      />,
    );

    expect(await screen.findByText(nls.t('features.tree.place.loadFailed'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));

    expect(await screen.findByText('Place B')).toBeInTheDocument();
  });
});
