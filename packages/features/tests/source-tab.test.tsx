import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { RepositoryRecord, SourceRecord, NewRecord } from '@doru/domain';
import { SourceTab } from '@doru/features/source';
import type { MediaTargetApi, SourceEditorApi } from '@doru/features/person';
import { TargetDirectoryProvider, type TaskTargetData } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const targetDirectory: TaskTargetData = {
  persons: [],
  families: [],
  sources: [{ id: 'S1', title: 'Book' }],
  places: [{ id: 'PL1', place: 'Moscow' }],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
  addresses: [],
  tasks: [],
};

function renderTab(overrides: { entityId?: string; onCreated?: (realId: string) => void } = {}) {
  const addSource = vi.fn(async () => {});
  const api = stubApi<SourceEditorApi>({
    addSource,
    getRepositories: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });

  renderUi(
    <SourceTab
      entityId={overrides.entityId ?? 'new:1'}
      sources={[]}
      api={api}
      citations={[]}
      media={[]}
      mediaApi={mediaApi}
      onOpenMedia={vi.fn()}
      onClose={vi.fn()}
      onCreated={overrides.onCreated ?? vi.fn()}
    />,
  );

  return { addSource };
}

describe('SourceTab', () => {
  it('renders Related to after every attachment section', () => {
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      attachSourceToTargets: async () => undefined,
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    const regions = screen.getAllByRole('region');
    expect(regions[regions.length - 1]).toHaveAccessibleName(nls.t('features.tasks.target'));
  });

  it('clears a repository id that disappeared from the repository list', async () => {
    let resolveRepositories!: (repositories: NewRecord<RepositoryRecord>[]) => void;
    const getRepositories = vi.fn(
      () =>
        new Promise<NewRecord<RepositoryRecord>[]>((resolve) => {
          resolveRepositories = resolve;
        }),
    );
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => {});
    const api = stubApi<SourceEditorApi>({
      getRepositories,
      updateSource,
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book', repositoryId: 'deleted' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    await waitFor(() => expect(getRepositories).toHaveBeenCalled());
    await act(async () => resolveRepositories([]));
    fireEvent.blur(screen.getByDisplayValue('Book'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));
    expect(updateSource.mock.calls[0]?.[1].repositoryId).toBeUndefined();
  });

  it('prefills the new-source title, focuses it and selects the text', () => {
    renderTab();
    const title = nls.t('features.tree.source.newSource');
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    const titleInput = screen.getByDisplayValue(title);
    expect(titleInput).toHaveFocus();
    expect((titleInput as HTMLInputElement).selectionStart).toBe(0);
    expect((titleInput as HTMLInputElement).selectionEnd).toBe(title.length);
  });

  it('saves a new source and reports the created id', async () => {
    const onCreated = vi.fn();
    const { addSource } = renderTab({ onCreated });

    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.create') })[0]!);

    await waitFor(() => expect(addSource).toHaveBeenCalledTimes(1));
    expect(onCreated).toHaveBeenCalledWith(expect.any(String));
  });

  it('ignores a second save while the first is pending', async () => {
    let resolveSave!: () => void;
    const addSource = vi.fn(
      async () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<SourceEditorApi>({
      addSource,
      getRepositories: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="new:1"
        sources={[]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );
    const create = screen.getAllByRole('button', { name: nls.t('features.tree.create') })[0]!;
    fireEvent.click(create);
    fireEvent.click(create);
    await waitFor(() => expect(addSource).toHaveBeenCalledTimes(1));
    resolveSave();
  });

  it('keeps post-submission edits when an unrelated refresh arrives', async () => {
    let resolveSave!: () => void;
    const updateSource = vi.fn(
      async () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<SourceEditorApi>({
      updateSource,
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    const source = { id: 'S1', title: 'Old title', author: 'Alice' };
    const renderSource = (record: typeof source) =>
      renderUi(
        <SourceTab
          entityId="S1"
          sources={[record]}
          api={api}
          citations={[]}
          media={[]}
          mediaApi={mediaApi}
          onOpenMedia={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />,
      );

    const view = renderSource(source);
    fireEvent.change(screen.getByDisplayValue('Old title'), { target: { value: 'New title' } });
    fireEvent.blur(screen.getByDisplayValue('New title'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));

    // After Save, the user restores the previous title while a concurrent
    // author change arrives from another writer.
    fireEvent.change(screen.getByDisplayValue('New title'), { target: { value: 'Old title' } });
    view.rerender(
      <SourceTab
        entityId="S1"
        sources={[{ ...source, author: 'Bob' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );
    expect(screen.getByDisplayValue('Old title')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bob')).toBeInTheDocument();
    resolveSave();
  });

  it('keeps the submitted draft when a stale refresh arrives before the save settles', async () => {
    let resolveSave!: () => void;
    const updateSource = vi.fn(
      (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<SourceEditorApi>({
      updateSource,
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    const source = { id: 'S1', title: 'Old', author: 'Alice' };
    const props = (record: typeof source) => (
      <SourceTab
        entityId="S1"
        sources={[record]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    );
    const view = renderUi(props(source));
    fireEvent.change(screen.getByDisplayValue('Old'), { target: { value: 'New' } });
    fireEvent.blur(screen.getByDisplayValue('New'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));

    view.rerender(props({ ...source }));
    expect(screen.getByDisplayValue('New')).toBeInTheDocument();
    resolveSave();
  });

  it('advances the baseline when a fresh pre-write record arrives before completion', async () => {
    let resolveSave!: () => void;
    const updateSource = vi.fn(
      (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<SourceEditorApi>({
      updateSource,
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    const source = { id: 'S1', title: 'Old', author: 'Alice' };
    const props = (record: typeof source) => (
      <SourceTab
        entityId="S1"
        sources={[record]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    );
    const view = renderUi(props(source));
    fireEvent.change(screen.getByDisplayValue('Old'), { target: { value: 'New' } });
    fireEvent.blur(screen.getByDisplayValue('New'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));

    view.rerender(props({ ...source }));
    resolveSave();
    await waitFor(() => expect(updateSource.mock.calls[0]?.[1]).toMatchObject({ title: 'New' }));

    fireEvent.change(screen.getByDisplayValue('New'), { target: { value: 'Old' } });
    fireEvent.blur(screen.getByDisplayValue('Old'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(2));
    expect(updateSource.mock.calls[1]?.[1]).toMatchObject({ title: 'Old' });
  });

  it('lets successive refreshes advance untouched fields while a save is pending', async () => {
    let resolveSave!: () => void;
    const updateSource = vi.fn(
      async () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<SourceEditorApi>({
      updateSource,
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    const renderSource = (author: string) => (
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Old', author }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    );
    const view = renderUi(renderSource('A'));
    fireEvent.change(screen.getByDisplayValue('Old'), { target: { value: 'New' } });
    fireEvent.blur(screen.getByDisplayValue('New'), { relatedTarget: document.body });
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));

    view.rerender(renderSource('B'));
    expect(screen.getByDisplayValue('B')).toBeInTheDocument();
    view.rerender(renderSource('C'));
    expect(screen.getByDisplayValue('C')).toBeInTheDocument();
    resolveSave();
  });

  it('reports a failed attach and re-enables the picker', async () => {
    const attachSourceToTargets = vi.fn(async () => {
      throw new Error('disk full');
    });
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
      attachSourceToTargets,
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <TargetDirectoryProvider data={targetDirectory}>
        <SourceTab
          entityId="S1"
          sources={[{ id: 'S1', title: 'Book' }]}
          api={api}
          citations={[]}
          media={[]}
          mediaApi={mediaApi}
          onOpenMedia={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    const picker = within(related).getByRole('combobox', { name: nls.t('features.tasks.target') });
    fireEvent.focus(picker);
    fireEvent.click(screen.getByRole('option', { name: 'MoscowPlace' }));

    await waitFor(() => expect(attachSourceToTargets).toHaveBeenCalledTimes(1));
    expect(attachSourceToTargets).toHaveBeenCalledWith('S1', [{ targetType: 'place', targetId: 'PL1' }]);
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(picker).toBeEnabled();
  });

  it('shows existing citations in Related to and detaches a removed target', async () => {
    const detachCitation = vi.fn(async () => undefined);
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
      detachCitation,
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <TargetDirectoryProvider data={targetDirectory}>
        <SourceTab
          entityId="S1"
          sources={[{ id: 'S1', title: 'Book' }]}
          api={api}
          citations={[{ id: 'C1', sourceId: 'S1', targetType: 'place', targetId: 'PL1' }]}
          media={[]}
          mediaApi={mediaApi}
          onOpenMedia={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    expect(within(related).getByText('Moscow')).toBeInTheDocument();
    fireEvent.click(within(related).getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(detachCitation).toHaveBeenCalledWith('C1'));
  });

  it('shows a legacy name citation as a removable raw target', async () => {
    const detachCitation = vi.fn(async () => undefined);
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
      detachCitation,
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <TargetDirectoryProvider data={targetDirectory}>
        <SourceTab
          entityId="S1"
          sources={[{ id: 'S1', title: 'Book' }]}
          api={api}
          citations={[{ id: 'C1', sourceId: 'S1', targetType: 'name', targetId: 'N1' }]}
          media={[]}
          mediaApi={mediaApi}
          onOpenMedia={vi.fn()}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    expect(within(related).getByText('name:N1')).toBeInTheDocument();
    fireEvent.click(within(related).getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(detachCitation).toHaveBeenCalledWith('C1'));
  });

  it('keeps a citation and reports a failed detach', async () => {
    const detachCitation = vi.fn(async () => {
      throw new Error('disk full');
    });
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
      detachCitation,
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    const citation = { id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1' };
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book' }]}
        api={api}
        citations={[citation]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(detachCitation).toHaveBeenCalledWith('C1'));
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
  });

  it('links a newly created repository to the source', async () => {
    const addRepository = vi.fn(async (_repository: NewRecord<RepositoryRecord>) => undefined);
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => undefined);
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [],
      addRepository,
      updateSource,
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(await screen.findByPlaceholderText(nls.t('features.tree.repository.newRepository')), {
      target: { value: 'Archive' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.repository.add') }));

    await waitFor(() => expect(addRepository).toHaveBeenCalledTimes(1));
    const created = addRepository.mock.calls[0]?.[0];
    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));
    expect(updateSource.mock.calls[0]?.[1]).toMatchObject({ id: 'S1', repositoryId: created?.id });
  });

  it('saves an attached existing repository without waiting for a blur', async () => {
    const updateSource = vi.fn(async (_before: NewRecord<SourceRecord>, _after: NewRecord<SourceRecord>) => undefined);
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [{ id: 'R1', name: 'Archive' }],
      updateSource,
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(
      await screen.findByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
      { target: { value: 'R1' } },
    );
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.source.repository.attach') }));

    await waitFor(() => expect(updateSource).toHaveBeenCalledTimes(1));
    expect(updateSource.mock.calls[0]?.[1]).toMatchObject({ id: 'S1', repositoryId: 'R1' });
  });

  it('opens the linked repository from the source section', async () => {
    const onOpenRepository = vi.fn();
    const api = stubApi<SourceEditorApi>({
      getRepositories: async () => [{ id: 'R1', name: 'Archive' }],
      getNotes: async () => [],
      getCitations: async () => [],
      getContacts: async () => [],
      getTasksFor: async () => [],
      getAllTasks: async () => [],
    });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [], getAllMedia: async () => [] });
    renderUi(
      <SourceTab
        entityId="S1"
        sources={[{ id: 'S1', title: 'Book', repositoryId: 'R1' }]}
        api={api}
        citations={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onOpenRepository={onOpenRepository}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: nls.t('features.tree.source.repository.open', 'Archive') }),
    );
    expect(onOpenRepository).toHaveBeenCalledWith('R1');
  });

  it('shows a missing-source message for an unknown id', () => {
    renderTab({ entityId: 'missing' });
    expect(screen.getByText(nls.t('features.sources.notFound'))).toBeInTheDocument();
  });
});
