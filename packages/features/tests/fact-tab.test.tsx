import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { AddressRecord, FactRecord, PersonRecord, NewRecord } from '@doru/domain';
import { AutoSaveTabProvider } from '@doru/ui';
import { factTypeLabel, type MediaWithPath } from '@doru/ui/domain';
import { FactTab } from '@doru/features/fact';
import type { PersonEditorApi } from '@doru/features/person';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const person: NewRecord<PersonRecord> = {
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

function renderTab({
  facts = [fact],
  addresses = [],
  media = [],
  updateFact = async (_before: FactRecord, _after: FactRecord) => undefined,
  deleteFact = async (_fact: FactRecord) => undefined,
  onClose = vi.fn(),
  getAddress = async (_id: string): Promise<NewRecord<AddressRecord> | undefined> => undefined,
  addAddress = async (address: NewRecord<AddressRecord>): Promise<NewRecord<AddressRecord>> => address,
  updateAddress = async (
    _before: NewRecord<AddressRecord>,
    after: NewRecord<AddressRecord>,
  ): Promise<NewRecord<AddressRecord>> => after,
  deleteAddress = async (_address: NewRecord<AddressRecord>) => undefined,
  getMediaFor = async () => [],
}: {
  facts?: FactRecord[];
  addresses?: NewRecord<AddressRecord>[];
  media?: MediaWithPath[];
  updateFact?: (before: FactRecord, after: FactRecord) => Promise<void>;
  deleteFact?: (fact: FactRecord) => Promise<void>;
  onClose?: () => void;
  getAddress?: (id: string) => Promise<NewRecord<AddressRecord> | undefined>;
  addAddress?: (address: NewRecord<AddressRecord>) => Promise<NewRecord<AddressRecord>>;
  updateAddress?: (
    before: NewRecord<AddressRecord>,
    after: NewRecord<AddressRecord>,
  ) => Promise<NewRecord<AddressRecord>>;
  deleteAddress?: (address: NewRecord<AddressRecord>) => Promise<void>;
  getMediaFor?: (targetType: string, targetId: string) => Promise<MediaWithPath[]>;
} = {}) {
  const updateFactMock = vi.fn(updateFact);
  const deleteFactMock = vi.fn(deleteFact);
  const addAddressMock = vi.fn(addAddress);
  const updateAddressMock = vi.fn(updateAddress);
  const deleteAddressMock = vi.fn(deleteAddress);
  const api = stubApi<PersonEditorApi>({
    updateFact: updateFactMock,
    deleteFact: deleteFactMock,
    addPlace: async () => undefined,
    updateFactWithPlace: async () => undefined,
    getAddress,
    addAddress: addAddressMock,
    updateAddress: updateAddressMock,
    deleteAddress: deleteAddressMock,
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor,
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getSources: async () => [],
  });
  const renderTree = (nextFacts: FactRecord[], nextAddresses: NewRecord<AddressRecord>[] = addresses) => (
    <AutoSaveTabProvider tabId="fact:F1">
      <FactTab
        entityId="F1"
        facts={nextFacts}
        persons={[person]}
        families={[]}
        places={[]}
        addresses={nextAddresses}
        sources={[]}
        media={media}
        api={api}
        onClose={onClose}
      />
    </AutoSaveTabProvider>
  );
  const view = renderUi(renderTree(facts));
  return {
    updateFact: updateFactMock,
    deleteFact: deleteFactMock,
    addAddress: addAddressMock,
    updateAddress: updateAddressMock,
    deleteAddress: deleteAddressMock,
    onClose,
    rerender: (next: FactRecord[], nextAddresses?: NewRecord<AddressRecord>[]) =>
      view.rerender(renderTree(next, nextAddresses)),
  };
}

describe('FactTab', () => {
  it('shows all fact fields, the expanded address and attachment sections', () => {
    renderTab();
    expect(screen.getByRole('heading', { name: factTypeLabel('BIRT') })).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace · 1815')).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    expect(screen.getAllByText(factTypeLabel('BIRT')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.field.place'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.address.title'))).toBeInTheDocument();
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

  it('orders sections as details, contacts, media, notes, sources, tasks', () => {
    renderTab();

    expect(sectionNames()).toEqual([
      factTypeLabel('BIRT'),
      nls.t('features.tree.details'),
      nls.t('features.tree.contacts.title'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tasks.title'),
    ]);
  });

  it('shows only media linked to the fact', async () => {
    const factPhoto: MediaWithPath = {
      id: 'M1',
      title: 'Fact photo',
      path: 'https://example.com/fact.jpg',
      absolutePath: '',
      links: [{ id: 'L1', mediaId: 'M1', targetType: 'fact', targetId: 'F1' }],
    };
    const personPhoto: MediaWithPath = {
      id: 'M2',
      title: 'Person photo',
      path: 'https://example.com/person.jpg',
      absolutePath: '',
      links: [{ id: 'L2', mediaId: 'M2', targetType: 'person', targetId: 'P1' }],
    };
    renderTab({ media: [factPhoto, personPhoto], getMediaFor: async () => [factPhoto] });

    expect(await screen.findByText('Fact photo')).toBeInTheDocument();
    expect(screen.queryByText('Person photo')).not.toBeInTheDocument();
  });

  it('autosaves the fact fields on blur', async () => {
    const { updateFact, addAddress } = renderTab();
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'London' } });
    fireEvent.blur(value);

    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(updateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'F1', value: 'London', personId: 'P1' });
    expect(updateFact.mock.calls[0]?.[1].addressId).toBeUndefined();
    expect(addAddress).not.toHaveBeenCalled();
  });

  it('does not create an address when empty address fields lose focus', async () => {
    const { updateFact, addAddress } = renderTab();
    const address = screen.getByLabelText(nls.t('features.tree.address.title'));
    fireEvent.focus(address);
    fireEvent.blur(address, { relatedTarget: document.body });
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateFact).not.toHaveBeenCalled();
    expect(addAddress).not.toHaveBeenCalled();
  });

  it('creates a filled address and links it to the fact', async () => {
    const { addAddress, updateFact } = renderTab();
    const address = screen.getByLabelText(nls.t('features.tree.address.title'));
    fireEvent.change(address, { target: { value: '1 Main Street' } });
    fireEvent.blur(address, { relatedTarget: document.body });

    await waitFor(() => expect(addAddress).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(addAddress.mock.calls[0]?.[0]).toMatchObject({ address: '1 Main Street' });
    expect(updateFact.mock.calls[0]?.[1].addressId).toBe(addAddress.mock.calls[0]?.[0].id);
  });

  it('updates an existing address in place without creating another', async () => {
    const stored: NewRecord<AddressRecord> = { id: 'A1', address: 'Old Street' };
    const getAddress = vi.fn(async (id: string) => (id === stored.id ? stored : undefined));
    const { addAddress, updateAddress, updateFact } = renderTab({
      facts: [{ ...fact, addressId: stored.id }],
      addresses: [stored],
      getAddress,
    });

    const address = await screen.findByDisplayValue('Old Street');
    fireEvent.change(address, { target: { value: 'New Street' } });
    fireEvent.blur(address, { relatedTarget: document.body });

    await waitFor(() => expect(updateAddress).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(updateAddress.mock.calls[0]?.[1]).toMatchObject({ id: 'A1', address: 'New Street' });
    expect(addAddress).not.toHaveBeenCalled();
    expect(updateFact.mock.calls[0]?.[1].addressId).toBe('A1');
  });

  it('deletes the address when all its fields are cleared', async () => {
    const stored: NewRecord<AddressRecord> = { id: 'A1', address: 'Old Street' };
    const getAddress = vi.fn(async (id: string) => (id === stored.id ? stored : undefined));
    const { addAddress, deleteAddress, updateFact } = renderTab({
      facts: [{ ...fact, addressId: stored.id }],
      addresses: [stored],
      getAddress,
    });

    const address = await screen.findByDisplayValue('Old Street');
    fireEvent.change(address, { target: { value: '' } });
    fireEvent.blur(address, { relatedTarget: document.body });

    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(deleteAddress.mock.calls[0]?.[0]).toMatchObject({ id: 'A1' });
    expect(updateFact.mock.calls[0]?.[1].addressId).toBeUndefined();
    expect(addAddress).not.toHaveBeenCalled();
  });

  it('rolls back a new address when saving the fact fails', async () => {
    let stored: NewRecord<AddressRecord> | undefined;
    const addAddress = vi.fn(async (address: NewRecord<AddressRecord>) => {
      stored = address;
      return address;
    });
    const getAddress = vi.fn(async (id: string) => (stored?.id === id ? stored : undefined));
    const deleteAddress = vi.fn(async () => undefined);
    const updateFact = vi.fn(async () => {
      throw new Error('disk full');
    });
    renderTab({ updateFact, addAddress, getAddress, deleteAddress });

    const address = screen.getByLabelText(nls.t('features.tree.address.title'));
    fireEvent.change(address, { target: { value: '1 Main Street' } });
    fireEvent.blur(address, { relatedTarget: document.body });

    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
    expect(addAddress).toHaveBeenCalledTimes(1);
  });

  it('keeps an edit made while a save is in flight', async () => {
    const pending = deferred<undefined>();
    const updateFact = vi.fn((_before: FactRecord, _after: FactRecord) => pending.promise);
    const { rerender } = renderTab({ updateFact });
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));

    fireEvent.change(value, { target: { value: 'London' } });
    fireEvent.blur(value);
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));

    fireEvent.change(value, { target: { value: '' } });
    await act(async () => {
      pending.resolve(undefined);
      await pending.promise;
    });

    const submitted: FactRecord = { ...fact, value: 'London' };
    rerender([submitted]);
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('');

    fireEvent.blur(screen.getByLabelText(nls.t('features.tree.fact.value')));
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(2));
    expect(updateFact.mock.calls[1]?.[0]).toEqual(submitted);
    expect(updateFact.mock.calls[1]?.[1]).toMatchObject({ id: 'F1', value: undefined });
  });

  it('acknowledges a saved date returned with a row id and another key order', async () => {
    const updateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    const { rerender } = renderTab({ updateFact });
    const date = screen.getByLabelText(nls.t('features.tree.fact.dateField'));

    fireEvent.change(date, { target: { value: '1816' } });
    fireEvent.blur(date);
    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));

    const stored: FactRecord = {
      ...fact,
      date: { id: 'D1', component: { year: 1816 }, kind: 'exact' },
    };
    rerender([stored]);
    await waitFor(() => expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toHaveValue('1816'));

    // Undo restores the previous date; a confirmed submission must not keep
    // protecting the reverted draft.
    rerender([fact]);
    await waitFor(() => expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toHaveValue('1815'));
    expect(updateFact).toHaveBeenCalledTimes(1);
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
