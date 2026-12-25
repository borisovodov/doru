import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AutoSaveTabProvider, flushAutoSaves } from '@doru/ui';
import { MediaTab } from '@doru/features/media';
import type { AttachmentsApi, MediaAdminApi } from '../src/person/types';
import type { MediaRecord, NewRecord } from '@doru/domain';
import { TargetDirectoryProvider, type MediaWithPath } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = () => done();
  });
  return { promise, resolve };
}

const targetData = {
  persons: [],
  families: [],
  sources: [],
  places: [],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
  addresses: [],
  tasks: [],
};

function attachmentsStub(overrides: Partial<AttachmentsApi> = {}): AttachmentsApi {
  return stubApi<AttachmentsApi>({
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    ...overrides,
  });
}

const record: MediaWithPath = {
  id: 'M1',
  title: 'Old title',
  path: 'media/a.jpg',
  absolutePath: '',
  links: [{ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
};

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('MediaTab', () => {
  it('renders details, notes, sources, tasks and Related to in order', () => {
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      attachMediaToTargets: async () => undefined,
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[record]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    expect(sectionNames()).toEqual([
      nls.t('features.tree.media.details'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tasks.title'),
      nls.t('features.tasks.target'),
    ]);
    expect(screen.queryByRole('region', { name: nls.t('features.tree.contacts.title') })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tree.media.title') })).not.toBeInTheDocument();
  });

  it('shows the untitled placeholder in the card when the media has no title', () => {
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', path: 'media/family.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Untitled media' })).toBeInTheDocument();
    expect(screen.queryByText('family.jpg')).not.toBeInTheDocument();
  });

  it('shows the untitled placeholder when the draft title is cleared', () => {
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[record]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.media.titleField')), {
      target: { value: '' },
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Untitled media' })).toBeInTheDocument();
  });

  it('gives the media record Tasks and Sources but no sources panel on a media link', () => {
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[record]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('region', { name: nls.t('features.tasks.title') })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') })).toBeInTheDocument();
  });

  it('shows the citation notes when a citation is expanded on the media card', async () => {
    const citation = { id: 'C1', sourceId: 'S1', targetType: 'media', targetId: 'M1' };
    const attachmentsApi = attachmentsStub({
      getCitations: async (targetType) => (targetType === 'media' ? [citation] : []),
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[record]}
        api={stubApi<MediaAdminApi>({ getMediaFor: async () => [], getAllMedia: async () => [] })}
        attachmentsApi={attachmentsApi}
        sources={[{ id: 'S1', title: 'Book' }]}
        onClose={vi.fn()}
      />,
    );

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(await within(sources).findByRole('button', { name: nls.t('features.tree.citation.edit') }));
    expect(await within(sources).findByText(nls.t('features.tree.citation.notes'))).toBeInTheDocument();
    expect(within(sources).getByText(nls.t('features.tree.notes.empty'))).toBeInTheDocument();
  });

  it('saves the card title on the registered close flush', async () => {
    const updateMedia = vi.fn(async (_before: NewRecord<MediaRecord>, _after: NewRecord<MediaRecord>) => undefined);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <AutoSaveTabProvider tabId="media:M1">
        <MediaTab
          entityId="M1"
          media={[{ id: 'M1', title: 'Media', path: 'media/a.jpg', absolutePath: '' }]}
          api={api}
          attachmentsApi={attachmentsStub()}
          sources={[]}
          onClose={vi.fn()}
        />
      </AutoSaveTabProvider>,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.media.titleField')), {
      target: { value: 'New title' },
    });
    await act(async () => {
      expect(await flushAutoSaves('media:M1')).toBe(true);
    });
    expect(updateMedia).toHaveBeenCalledTimes(1);
    const after = updateMedia.mock.calls[0]?.[1];
    expect(after?.title).toBe('New title');

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.media.titleField')), {
      target: { value: ' New title ' },
    });
    await act(async () => {
      expect(await flushAutoSaves('media:M1')).toBe(true);
    });
    expect(updateMedia).toHaveBeenCalledTimes(1);
  });

  it('keeps a submitted draft while a pre-save refresh arrives', async () => {
    const pending = deferred();
    const updateMedia = vi.fn(async () => pending.promise);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    const view = renderUi(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', title: 'Old title', path: 'media/a.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByDisplayValue('Old title'), { target: { value: 'New title' } });
    fireEvent.blur(screen.getByDisplayValue('New title'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(1));

    // A refresh that still carries the pre-save value must not reset the
    // draft while the write is pending.
    view.rerender(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', title: 'Old title', path: 'media/a.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByDisplayValue('New title')).toBeInTheDocument();

    await act(async () => pending.resolve());
    expect(screen.getByDisplayValue('New title')).toBeInTheDocument();
  });

  it('serializes overlapping saves instead of letting them race', async () => {
    const first = deferred();
    const second = deferred();
    const updateMedia = vi
      .fn()
      .mockImplementationOnce(async () => first.promise)
      .mockImplementationOnce(async () => second.promise);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', title: 'Old title', path: 'media/a.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByDisplayValue('Old title'), { target: { value: 'First title' } });
    fireEvent.blur(screen.getByDisplayValue('First title'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByDisplayValue('First title'), { target: { value: 'Second title' } });
    fireEvent.blur(screen.getByDisplayValue('Second title'), { relatedTarget: document.body });
    expect(updateMedia).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve());
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(2));
    await act(async () => second.resolve());
    expect(screen.getByDisplayValue('Second title')).toBeInTheDocument();
  });

  it('keeps post-submission edits when the save completion refreshes', async () => {
    const pending = deferred();
    const updateMedia = vi.fn(async () => pending.promise);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    const media = (title: string) => [{ id: 'M1', title, path: 'media/a.jpg', absolutePath: '' }];
    const view = renderUi(
      <MediaTab
        entityId="M1"
        media={media('Old')}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Old'), { target: { value: 'New' } });
    fireEvent.blur(screen.getByDisplayValue('New'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByDisplayValue('New'), { target: { value: 'Newer' } });

    view.rerender(
      <MediaTab
        entityId="M1"
        media={media('New')}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    await act(async () => pending.resolve());
    expect(screen.getByDisplayValue('Newer')).toBeInTheDocument();
  });

  it('keeps a reversal after a confirming refresh during a save', async () => {
    const pending = deferred();
    const updateMedia = vi
      .fn()
      .mockImplementationOnce(async () => pending.promise)
      .mockImplementation(async () => undefined);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    const media = (title: string) => [{ id: 'M1', title, path: 'media/a.jpg', absolutePath: '' }];
    const view = renderUi(
      <MediaTab
        entityId="M1"
        media={media('A')}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('A'), { target: { value: 'B' } });
    fireEvent.blur(screen.getByDisplayValue('B'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(1));

    view.rerender(
      <MediaTab
        entityId="M1"
        media={media('B')}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    await act(async () => pending.resolve());
    expect(screen.getByDisplayValue('B')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('B'), { target: { value: 'A' } });
    fireEvent.blur(screen.getByDisplayValue('A'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(2));
    expect(updateMedia.mock.calls[1]?.[1]).toMatchObject({ title: 'A' });
  });

  it('keeps a reversal across queued saves', async () => {
    const first = deferred();
    const second = deferred();
    const updateMedia = vi
      .fn()
      .mockImplementationOnce(async () => first.promise)
      .mockImplementationOnce(async () => second.promise);
    const api = stubApi<MediaAdminApi>({
      updateMedia,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', title: 'A', path: 'media/a.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsStub()}
        sources={[]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('A'), { target: { value: 'B' } });
    fireEvent.blur(screen.getByDisplayValue('B'), { relatedTarget: document.body });
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByDisplayValue('B'), { target: { value: 'A' } });
    fireEvent.blur(screen.getByDisplayValue('A'), { relatedTarget: document.body });
    await act(async () => first.resolve());
    await waitFor(() => expect(updateMedia).toHaveBeenCalledTimes(2));
    expect(updateMedia.mock.calls[1]?.[1]).toMatchObject({ title: 'A' });
    await act(async () => second.resolve());
  });

  it('attaches a picked target immediately and blocks the picker while pending', async () => {
    const pending = deferred();
    const attachMediaToTargets = vi.fn(async () => pending.promise);
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      attachMediaToTargets,
    });
    renderUi(
      <TargetDirectoryProvider
        data={{
          ...targetData,
          places: [
            { id: 'PL1', place: 'Moscow' },
            { id: 'PL2', place: 'Kazan' },
          ],
        }}
      >
        <MediaTab
          entityId="M1"
          media={[{ id: 'M1', title: 'Photo', path: 'media/a.jpg', absolutePath: '' }]}
          api={api}
          attachmentsApi={attachmentsStub()}
          sources={[]}
          onClose={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    const picker = within(related).getByRole('combobox', { name: nls.t('features.tasks.target') });
    fireEvent.focus(picker);
    fireEvent.click(screen.getByRole('option', { name: 'MoscowPlace' }));
    await waitFor(() => expect(attachMediaToTargets).toHaveBeenCalledTimes(1));
    expect(attachMediaToTargets).toHaveBeenCalledWith('M1', [{ targetType: 'place', targetId: 'PL1' }]);
    expect(picker).toBeDisabled();

    await act(async () => pending.resolve());
    await waitFor(() => expect(picker).toBeEnabled());
    expect(within(related).getByText('Moscow')).toBeInTheDocument();
  });

  it('keeps committed links that the picker had not shown', async () => {
    const shownLink = { id: 'L1', mediaId: 'M1', targetType: 'place', targetId: 'PL1' };
    const hiddenLink = { id: 'L2', mediaId: 'M1', targetType: 'place', targetId: 'PL2' };
    const media = { id: 'M1', title: 'Photo', path: 'media/a.jpg', absolutePath: '' };
    const detachMedia = vi.fn(async () => undefined);
    const api = stubApi<MediaAdminApi>({
      getMedia: async () => ({ ...media, links: [shownLink, hiddenLink] }),
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      detachMedia,
    });
    renderUi(
      <TargetDirectoryProvider
        data={{
          ...targetData,
          places: [
            { id: 'PL1', place: 'Moscow' },
            { id: 'PL2', place: 'Kazan' },
          ],
        }}
      >
        <MediaTab
          entityId="M1"
          media={[{ ...media, links: [shownLink] }]}
          api={api}
          attachmentsApi={attachmentsStub()}
          sources={[]}
          onClose={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    expect(within(related).queryByText('Kazan')).not.toBeInTheDocument();
    fireEvent.click(within(related).getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(detachMedia).toHaveBeenCalledWith(shownLink));
    expect(detachMedia).not.toHaveBeenCalledWith(hiddenLink);
  });

  it('shows existing links and detaches a removed one', async () => {
    const link = { id: 'L1', mediaId: 'M1', targetType: 'place', targetId: 'PL1' };
    const detachMedia = vi.fn(async () => undefined);
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      detachMedia,
    });
    renderUi(
      <TargetDirectoryProvider
        data={{
          ...targetData,
          places: [{ id: 'PL1', place: 'Moscow' }],
        }}
      >
        <MediaTab
          entityId="M1"
          media={[{ id: 'M1', title: 'Photo', path: 'media/a.jpg', absolutePath: '', links: [link] }]}
          api={api}
          attachmentsApi={attachmentsStub()}
          sources={[]}
          onClose={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    expect(within(related).getByText('Moscow')).toBeInTheDocument();
    fireEvent.click(within(related).getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(detachMedia).toHaveBeenCalledWith(link));
  });

  it('opens a media-level source from the attachments panel', async () => {
    const openSource = vi.fn();
    const api = stubApi<MediaAdminApi>({
      openSource,
      getMediaFor: async () => [],
      getAllMedia: async () => [],
    });
    const attachmentsApi = attachmentsStub({
      getCitations: async (targetType: string) =>
        targetType === 'media' ? [{ id: 'C1', sourceId: 'S1', targetType: 'media', targetId: 'M1' }] : [],
    });
    renderUi(
      <MediaTab
        entityId="M1"
        media={[{ id: 'M1', title: 'Portrait', path: 'media/a.jpg', absolutePath: '' }]}
        api={api}
        attachmentsApi={attachmentsApi}
        sources={[{ id: 'S1', title: 'Register' }]}
        onClose={vi.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Register' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(openSource).toHaveBeenCalledWith('S1');
  });

  it('reports a failed attach and re-enables the picker', async () => {
    const attachMediaToTargets = vi.fn(async () => {
      throw new Error('disk full');
    });
    const api = stubApi<MediaAdminApi>({
      getMediaFor: async () => [],
      getAllMedia: async () => [],
      attachMediaToTargets,
    });
    renderUi(
      <TargetDirectoryProvider
        data={{
          ...targetData,
          places: [{ id: 'PL1', place: 'Moscow' }],
        }}
      >
        <MediaTab
          entityId="M1"
          media={[{ id: 'M1', title: 'Photo', path: 'media/a.jpg', absolutePath: '' }]}
          api={api}
          attachmentsApi={attachmentsStub()}
          sources={[]}
          onClose={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
    const picker = within(related).getByRole('combobox', { name: nls.t('features.tasks.target') });
    fireEvent.focus(picker);
    fireEvent.click(screen.getByRole('option', { name: 'MoscowPlace' }));

    await waitFor(() => expect(attachMediaToTargets).toHaveBeenCalledTimes(1));
    expect(attachMediaToTargets).toHaveBeenCalledWith('M1', [{ targetType: 'place', targetId: 'PL1' }]);
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(picker).toBeEnabled();
  });
});
