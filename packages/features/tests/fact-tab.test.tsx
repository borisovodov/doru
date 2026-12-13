import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord, PersonRecord } from '@doru/domain';
import { AutoSaveTabProvider } from '@doru/ui';
import { FactTab } from '@doru/features/fact';
import type { PersonEditorApi } from '@doru/features/person';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const person: PersonRecord = {
  id: 'P1',
  sex: 'F',
  names: [{ id: 'N1', givenName: 'Ada', surname: 'Lovelace' }],
  facts: [],
};

const fact: FactRecord = {
  id: 'F1',
  personId: 'P1',
  type: 'BIRT',
  date: { kind: 'exact', component: { year: 1815 } },
};

function renderTab({
  facts = [fact],
  updateFact = async (_before: FactRecord, _after: FactRecord) => undefined,
  deleteFact = async (_fact: FactRecord) => undefined,
  onClose = vi.fn(),
}: {
  facts?: FactRecord[];
  updateFact?: (before: FactRecord, after: FactRecord) => Promise<void>;
  deleteFact?: (fact: FactRecord) => Promise<void>;
  onClose?: () => void;
} = {}) {
  const updateFactMock = vi.fn(updateFact);
  const deleteFactMock = vi.fn(deleteFact);
  const api = stubApi<PersonEditorApi>({
    updateFact: updateFactMock,
    deleteFact: deleteFactMock,
    addPlace: async () => undefined,
    updateFactWithPlace: async () => undefined,
    addAddress: async (address) => address,
    updateAddress: async (_before, after) => after,
    deleteAddress: async () => undefined,
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getSources: async () => [],
  });
  renderUi(
    <AutoSaveTabProvider tabId="fact:F1">
      <FactTab
        entityId="F1"
        facts={facts}
        persons={[person]}
        families={[]}
        places={[]}
        addresses={[]}
        sources={[]}
        api={api}
        onClose={onClose}
      />
    </AutoSaveTabProvider>,
  );
  return { updateFact: updateFactMock, deleteFact: deleteFactMock, onClose };
}

describe('FactTab', () => {
  it('shows all fact fields and attachment sections', () => {
    renderTab();
    expect(screen.getByRole('heading', { name: nls.t('features.tree.fact.type.BIRT') })).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace · 1815')).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.field.place'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.fact.cause'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.fact.agency'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.fact.religiousAffiliation'))).toBeInTheDocument();
    for (const title of [
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.contacts.title'),
      nls.t('features.tasks.title'),
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
  });

  it('autosaves the fact fields on blur', async () => {
    const { updateFact } = renderTab();
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'London' } });
    fireEvent.blur(value);

    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(updateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'F1', value: 'London', personId: 'P1' });
  });

  it('deletes the fact and closes the tab', async () => {
    const { deleteFact, onClose } = renderTab();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.fact.delete') }));
    await waitFor(() => expect(deleteFact).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('reports a missing fact', () => {
    renderTab({ facts: [] });
    expect(screen.getByText(nls.t('features.tree.fact.notFound'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
  });

  it('does not duplicate the fact fields in an attachment section', () => {
    renderTab();
    const details = screen.getByRole('region', { name: nls.t('features.tree.details') });
    expect(within(details).getByLabelText(nls.t('features.tree.fact.value'))).toBeInTheDocument();
  });
});
