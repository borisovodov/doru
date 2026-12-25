import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { RepositoryTab } from '@doru/features/registries';
import type { AddressRecord, SourceRecord, NewRecord } from '@doru/domain';
import type { RegistriesEditorApi } from '../src/person';
import type { TaskTargetData } from '@doru/ui/domain';
import { TargetDirectoryProvider } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const targetData: TaskTargetData = {
  persons: [],
  families: [],
  sources: [{ id: 'S1', title: 'Book' }],
  places: [],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
  tasks: [],
};

function apiStub(overrides: Partial<RegistriesEditorApi> = {}): RegistriesEditorApi {
  return stubApi<RegistriesEditorApi>({
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getRepositories: async () => [],
    getAddress: async () => undefined,
    ...overrides,
  });
}

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('RepositoryTab', () => {
  it('orders contacts before notes, then Related to', () => {
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub()}
          sources={[]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    expect(sectionNames()).toEqual([
      nls.t('features.tree.details'),
      nls.t('features.tree.contacts.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tasks.target'),
    ]);
    for (const key of [
      'features.tree.media.title',
      'features.tree.sources.citationsTitle',
      'features.tasks.title',
    ] as const) {
      expect(screen.queryByRole('region', { name: nls.t(key) })).not.toBeInTheDocument();
    }
  });

  it('offers no source citations and skips the citation read', async () => {
    const getNotes = vi.fn(async () => []);
    const getCitations = vi.fn(async () => []);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ getNotes, getCitations })}
          sources={[{ id: 'S1', title: 'Book' }]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    await waitFor(() => expect(getNotes).toHaveBeenCalled());
    expect(getCitations).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('region', { name: nls.t('features.tree.sources.citationsTitle') }),
    ).not.toBeInTheDocument();
  });

  it('shows a validation error and skips the write when the required name is cleared', async () => {
    const updateRepository = vi.fn(async () => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ updateRepository })}
          sources={[]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const name = screen.getByDisplayValue('State Archive');
    fireEvent.change(name, { target: { value: '   ' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(name, { relatedTarget: document.body });

    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    await act(async () => undefined);
    expect(updateRepository).not.toHaveBeenCalled();
    expect(screen.queryByText(nls.t('features.tree.autosaveFailed'))).not.toBeInTheDocument();

    fireEvent.change(name, { target: { value: 'State Archive' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    expect(name).not.toHaveAttribute('aria-invalid');
    fireEvent.change(name, { target: { value: '   ' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(name, { relatedTarget: document.body });
    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();
  });

  it('moves a source into the repository from Related to', async () => {
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ updateSource })}
          sources={[{ id: 'S1', title: 'Book' }]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    const picker = within(related).getByRole('combobox', { name: nls.t('features.tasks.target') });
    fireEvent.focus(picker);
    fireEvent.click(screen.getByRole('option', { name: /Book/ }));

    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));
    expect(updateSource.mock.calls[0]?.[1]).toMatchObject({ id: 'S1', repositoryId: 'R1' });
  });

  it('edits the private address in place without a delete button', async () => {
    const deleteAddress = vi.fn(async () => undefined);
    const updateAddress = vi.fn(
      async (_before: NewRecord<AddressRecord>, _after: NewRecord<AddressRecord>) => undefined,
    );
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive', addressId: 'A1' }]}
          addresses={[]}
          api={apiStub({
            getAddress: async () => ({ id: 'A1', address: '12 Archive Lane' }),
            updateAddress,
            deleteAddress,
          })}
          sources={[]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const address = await screen.findByDisplayValue('12 Archive Lane');
    fireEvent.change(address, { target: { value: '14 Archive Lane' } });
    fireEvent.blur(address, { relatedTarget: document.body });
    await waitFor(() => expect(updateAddress).toHaveBeenCalledTimes(1));
    expect(updateAddress.mock.calls[0]?.[1]).toMatchObject({ id: 'A1', address: '14 Archive Lane' });
    expect(deleteAddress).not.toHaveBeenCalled();
  });

  it('deletes the private address when all its fields are cleared', async () => {
    const deleteAddress = vi.fn(async (_address: NewRecord<AddressRecord>) => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive', addressId: 'A1' }]}
          addresses={[]}
          api={apiStub({
            getAddress: async () => ({ id: 'A1', address: '12 Archive Lane' }),
            deleteAddress,
          })}
          sources={[]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const address = await screen.findByDisplayValue('12 Archive Lane');
    fireEvent.change(address, { target: { value: '' } });
    fireEvent.blur(address, { relatedTarget: document.body });
    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
    expect(deleteAddress.mock.calls[0]?.[0]).toMatchObject({ id: 'A1' });
  });

  it('rolls back a new address when creating the repository fails', async () => {
    const addAddress = vi.fn(async (_address: NewRecord<AddressRecord>) => undefined);
    const getAddress = vi.fn(async (id: string): Promise<NewRecord<AddressRecord>> => ({
      id,
      address: 'Moscow',
    }));
    const deleteAddress = vi.fn(async () => undefined);
    const addRepository = vi.fn(async () => {
      throw new Error('disk full');
    });
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="new:1"
          repositories={[]}
          addresses={[]}
          api={apiStub({ addAddress, getAddress, deleteAddress, addRepository })}
          sources={[]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.address.city')), {
      target: { value: 'Moscow' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));

    await waitFor(() => expect(addRepository).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
  });

  it('does not clear a source that was moved to another repository meanwhile', async () => {
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => undefined);
    const getSources = vi.fn(async () => [{ id: 'S1', title: 'Book', repositoryId: 'R2' }]);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ getSources, updateSource })}
          sources={[{ id: 'S1', title: 'Book', repositoryId: 'R1' }]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(getSources).toHaveBeenCalledTimes(1));
    expect(updateSource).not.toHaveBeenCalled();
  });

  it('clears the repository when the source is removed from Related to', async () => {
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ updateSource })}
          sources={[{ id: 'S1', title: 'Book', repositoryId: 'R1' }]}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));
    expect(updateSource.mock.calls[0]?.[1]).toMatchObject({ id: 'S1', repositoryId: undefined });
  });
});
