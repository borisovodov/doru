import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { RepositoryTab } from '@doru/features/registries';
import type { AddressRecord, SourceRecord } from '@doru/core';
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
  addresses: [],
  associations: [],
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

describe('RepositoryTab', () => {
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
          onOpenSource={vi.fn()}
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

  it('moves a source into the repository from Related to', async () => {
    const updateSource = vi.fn(async (_before: SourceRecord, _after: SourceRecord) => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ updateSource })}
          sources={[{ id: 'S1', title: 'Book' }]}
          onOpenSource={vi.fn()}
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

  it('edits and deletes the private address in place', async () => {
    const deleteAddress = vi.fn(async () => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive', addressId: 'A1' }]}
          addresses={[]}
          api={apiStub({
            getAddress: async () => ({ id: 'A1', lines: [{ id: 'AL1', value: '12 Archive Lane' }] }),
            deleteAddress,
          })}
          sources={[]}
          onOpenSource={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    expect(await screen.findByDisplayValue('12 Archive Lane')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.delete') }));
    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
  });

  it('rolls back a new address when creating the repository fails', async () => {
    const addAddress = vi.fn(async (_address: AddressRecord) => undefined);
    const getAddress = vi.fn(async (id: string): Promise<AddressRecord> => ({
      id,
      lines: [{ id: 'AL1', value: 'Moscow' }],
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
          onOpenSource={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tree.address.city')), {
      target: { value: 'Moscow' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));

    await waitFor(() => expect(addRepository).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(deleteAddress).toHaveBeenCalledTimes(1));
  });

  it('does not clear a source that was moved to another repository meanwhile', async () => {
    const updateSource = vi.fn(async (_before: SourceRecord, _after: SourceRecord) => undefined);
    const getSources = vi.fn(async () => [{ id: 'S1', title: 'Book', repositoryId: 'R2' }]);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ getSources, updateSource })}
          sources={[{ id: 'S1', title: 'Book', repositoryId: 'R1' }]}
          onOpenSource={vi.fn()}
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
    const updateSource = vi.fn(async (_before: SourceRecord, _after: SourceRecord) => undefined);
    renderUi(
      <TargetDirectoryProvider data={targetData}>
        <RepositoryTab
          entityId="R1"
          repositories={[{ id: 'R1', name: 'State Archive' }]}
          addresses={[]}
          api={apiStub({ updateSource })}
          sources={[{ id: 'S1', title: 'Book', repositoryId: 'R1' }]}
          onOpenSource={vi.fn()}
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
