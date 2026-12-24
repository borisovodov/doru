import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MediaSection, type MediaWithPath } from '@doru/ui/domain';
import type { MediaLinkRecord, NewRecord } from '@doru/domain';
import { AttachmentsPanel, type AttachmentsPanelApi } from '../src/attachments';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function apiStub(overrides: Partial<AttachmentsPanelApi> = {}): AttachmentsPanelApi {
  return stubApi<AttachmentsPanelApi>({
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    attachSourceToTargets: async () => undefined,
    attachMediaToTargets: async () => undefined,
    ...overrides,
  });
}

function panel(targetType: string) {
  return <AttachmentsPanel targetType={targetType} targetId="X1" api={apiStub()} sources={[]} />;
}

function sectionVisible(title: string): boolean {
  return screen.queryByText(title) !== null;
}

describe('AttachmentsPanel target policy', () => {
  it('shows only notes on a task', () => {
    renderUi(panel('task'));

    expect(sectionVisible(nls.t('features.tree.notes.title'))).toBe(true);
    expect(sectionVisible(nls.t('features.tree.sources.citationsTitle'))).toBe(false);
    expect(sectionVisible(nls.t('features.tree.contacts.title'))).toBe(false);
    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(false);
  });

  it('shows no attachment sections on a media link', () => {
    renderUi(panel('media_link'));

    expect(sectionVisible(nls.t('features.tree.sources.citationsTitle'))).toBe(false);
    expect(sectionVisible(nls.t('features.tree.notes.title'))).toBe(false);
    expect(sectionVisible(nls.t('features.tree.contacts.title'))).toBe(false);
    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(false);
  });

  it('shows no attachment sections on a name', () => {
    renderUi(panel('name'));

    expect(sectionVisible(nls.t('features.tree.sources.citationsTitle'))).toBe(false);
    expect(sectionVisible(nls.t('features.tree.notes.title'))).toBe(false);
    expect(sectionVisible(nls.t('features.tree.contacts.title'))).toBe(false);
    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(false);
  });

  it('does not render a disallowed section even when the caller asks for it', () => {
    renderUi(
      <AttachmentsPanel
        targetType="task"
        targetId="T1"
        api={apiStub()}
        sources={[]}
        sections={['notes', 'sources', 'media', 'tasks']}
      />,
    );

    expect(sectionVisible(nls.t('features.tree.notes.title'))).toBe(true);
    expect(sectionVisible(nls.t('features.tree.sources.citationsTitle'))).toBe(false);
    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(false);
  });

  it('hides tasks on a citation', () => {
    renderUi(panel('citation'));

    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(false);
  });

  it('shows tasks on a source', () => {
    renderUi(panel('source'));

    expect(sectionVisible(nls.t('features.tasks.title'))).toBe(true);
  });

  it('labels the notes of a citation as citation notes', () => {
    renderUi(panel('citation'));

    expect(sectionVisible(nls.t('features.tree.citation.notes'))).toBe(true);
    expect(sectionVisible(nls.t('features.tree.notes.title'))).toBe(false);
  });
});

describe('AttachmentsPanel contacts', () => {
  it('offers contacts on a target that can carry them', () => {
    renderUi(panel('fact'));

    expect(screen.getByText(nls.t('features.tree.contacts.title'))).toBeInTheDocument();
  });

  it('hides contacts on a target without a contact slot', () => {
    renderUi(panel('place'));

    expect(screen.queryByText(nls.t('features.tree.contacts.title'))).not.toBeInTheDocument();
  });

  it('hides contacts on an address, which is not a contact owner', () => {
    renderUi(panel('address'));

    expect(screen.queryByText(nls.t('features.tree.contacts.title'))).not.toBeInTheDocument();
  });

  it('keeps attachment forms scoped to the current target', () => {
    renderUi(panel('person'));

    expect(screen.queryByRole('combobox', { name: nls.t('features.tasks.target') })).not.toBeInTheDocument();
  });

  it('keeps the citation form collapsed until Add citation is pressed', () => {
    renderUi(panel('person'));

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
    expect(within(sources).queryByLabelText(nls.t('features.tree.citation.page'))).toBeNull();

    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    expect(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeInTheDocument();
    expect(within(sources).getByLabelText(nls.t('features.tree.citation.page'))).toBeInTheDocument();

    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.fact.cancel') }));
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
    expect(
      within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }),
    ).toBeInTheDocument();
  });

  it('adds new sources only to the current target', async () => {
    const addSource = vi.fn(async () => undefined);
    renderUi(<AttachmentsPanel targetType="person" targetId="P1" api={apiStub({ addSource })} sources={[]} />);

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField')), {
      target: { value: 'Book' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.page')), {
      target: { value: 'p. 12' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(addSource).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Book' }),
        'person',
        'P1',
        expect.objectContaining({ page: 'p. 12' }),
      ),
    );
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
  });

  it('locks the citation form while the source request is pending', async () => {
    let resolveAdd!: () => void;
    const addSource = vi.fn(
      async () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        }),
    );
    renderUi(<AttachmentsPanel targetType="person" targetId="P1" api={apiStub({ addSource })} sources={[]} />);

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField')), {
      target: { value: 'Book' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));

    expect(within(sources).getByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeDisabled();
    expect(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') })).toBeDisabled();
    expect(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeDisabled();

    await act(async () => {
      resolveAdd();
    });
    await waitFor(() =>
      expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull(),
    );
    expect(addSource).toHaveBeenCalledTimes(1);
  });

  it('attaches an existing source with citation fields', async () => {
    const attachSource = vi.fn(async () => undefined);
    renderUi(
      <AttachmentsPanel
        targetType="person"
        targetId="P1"
        api={apiStub({ attachSource })}
        sources={[{ id: 'S1', title: 'Book' }]}
      />,
    );

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.sourceField')), {
      target: { value: 'S1' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.quality')), {
      target: { value: '3' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.text')), {
      target: { value: 'entry 14' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(attachSource).toHaveBeenCalledWith(
        'S1',
        'person',
        'P1',
        expect.objectContaining({ text: 'entry 14', quality: 3 }),
      ),
    );
  });

  it('allows citing an already cited source again with new citation fields', async () => {
    const attachSource = vi.fn(async () => undefined);
    renderUi(
      <AttachmentsPanel
        targetType="person"
        targetId="P1"
        api={apiStub({
          attachSource,
          getCitations: async () => [{ id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1', page: 'p. 1' }],
        })}
        sources={[{ id: 'S1', title: 'Book' }]}
      />,
    );

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    await screen.findByRole('button', { name: nls.t('features.tree.citation.edit') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    expect(within(sources).getByRole('option', { name: 'Book' })).toBeInTheDocument();
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.sourceField')), {
      target: { value: 'S1' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.page')), {
      target: { value: 'p. 2' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(attachSource).toHaveBeenCalledWith('S1', 'person', 'P1', expect.objectContaining({ page: 'p. 2' })),
    );
  });

  it('adds new media only to the current target', async () => {
    const addMediaToTarget = vi.fn(async () => undefined);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[]}
        api={{
          getMediaFor: async () => [],
          getAllMedia: async () => [],
          addMediaToTarget,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('features.tree.media.addFromComputer') }));
    await waitFor(() => expect(addMediaToTarget).toHaveBeenCalledWith('person', 'P1'));
  });

  it('adds media from a link to the current target', async () => {
    const addMediaUrlToTarget = vi.fn(async () => undefined);
    const refresh = vi.fn(async () => undefined);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[]}
        api={{
          getMediaFor: async () => [],
          getAllMedia: async () => [],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={refresh}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('features.tree.media.addFromLink') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.media.linkLabel')), {
      target: { value: 'https://example.com/photo.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.linkAdd') }));

    await waitFor(() =>
      expect(addMediaUrlToTarget).toHaveBeenCalledWith('person', 'P1', 'https://example.com/photo.jpg'),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it('does not ask to retry a URL add when only the refresh fails', async () => {
    const addMediaUrlToTarget = vi.fn(async () => undefined);
    const refresh = vi.fn(async () => {
      throw new Error('refresh failed');
    });
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[]}
        api={{
          getMediaFor: async () => [],
          getAllMedia: async () => [],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={refresh}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('features.tree.media.addFromLink') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.media.linkLabel')), {
      target: { value: 'https://example.com/photo.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.linkAdd') }));

    await waitFor(() => expect(addMediaUrlToTarget).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument());
  });

  it('attaches existing media to the current target', async () => {
    const attachMedia = vi.fn(async () => undefined);
    const candidate = {
      id: 'M2',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
    };
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[]}
        api={{
          getMediaFor: async () => [],
          getAllMedia: async () => [candidate],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    const select = await screen.findByRole('combobox', { name: nls.t('features.tree.media.attachExisting') });
    fireEvent.change(select, { target: { value: 'M2' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.attach') }));

    await waitFor(() =>
      expect(attachMedia).toHaveBeenCalledWith(
        expect.objectContaining({ mediaId: 'M2', targetType: 'person', targetId: 'P1' }),
      ),
    );
  });

  it('detaches shared media and deletes it only from an explicit action', async () => {
    const ownerLink: NewRecord<MediaLinkRecord> = { id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' };
    const otherLink: NewRecord<MediaLinkRecord> = { id: 'ML2', mediaId: 'M1', targetType: 'place', targetId: 'PL1' };
    const item: MediaWithPath = {
      id: 'M1',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
      links: [ownerLink, otherLink],
    };
    const detachMedia = vi.fn(async () => undefined);
    const deleteMedia = vi.fn(async () => undefined);
    const refresh = vi.fn(async () => undefined);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);

    try {
      renderUi(
        <MediaSection
          targetType="person"
          targetId="P1"
          media={[item]}
          api={{
            getMediaFor: async () => [item],
            getAllMedia: async () => [item],
            addMediaToTarget: async () => undefined,
            addMediaUrlToTarget: async () => undefined,
            attachMedia: async () => undefined,
            updateMediaLink: async () => undefined,
            detachMedia,
            deleteMedia,
          }}
          refresh={refresh}
        />,
      );

      fireEvent.click(await screen.findByRole('button', { name: nls.t('features.tree.media.detach') }));
      await waitFor(() => expect(detachMedia).toHaveBeenCalledWith(ownerLink));
      expect(deleteMedia).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.delete') }));
      await waitFor(() => expect(deleteMedia).toHaveBeenCalledWith(item));
      expect(confirm).toHaveBeenCalledWith(nls.t('features.tree.media.deleteConfirm'));
    } finally {
      confirm.mockRestore();
    }
  });

  it('offers detach and deletion for media linked to one record', async () => {
    const ownerLink: NewRecord<MediaLinkRecord> = { id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' };
    const item: MediaWithPath = {
      id: 'M1',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
      links: [ownerLink],
    };
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[item]}
        api={{
          getMediaFor: async () => [item],
          getAllMedia: async () => [item],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    expect(await screen.findByRole('button', { name: nls.t('features.tree.media.detach') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.media.delete') })).toBeInTheDocument();
  });

  it('marks another media as the target main photo', async () => {
    const firstLink: NewRecord<MediaLinkRecord> = {
      id: 'ML1',
      mediaId: 'M1',
      targetType: 'person',
      targetId: 'P1',
      primary: true,
    };
    const secondLink: NewRecord<MediaLinkRecord> = { id: 'ML2', mediaId: 'M2', targetType: 'person', targetId: 'P1' };
    const first: MediaWithPath = {
      id: 'M1',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
      links: [firstLink],
    };
    const second: MediaWithPath = {
      id: 'M2',
      title: 'Wedding photo',
      path: 'media/wedding.jpg',
      absolutePath: '/demo/wedding.jpg',
      links: [secondLink],
    };
    const updateMediaLink = vi.fn(async () => undefined);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[first, second]}
        api={{
          getMediaFor: async () => [first, second],
          getAllMedia: async () => [first, second],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    expect(screen.getByRole('img', { name: nls.t('features.tree.media.primary') })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.makePrimary') }));
    await waitFor(() => expect(updateMediaLink).toHaveBeenCalledWith(secondLink, { ...secondLink, primary: true }));
  });

  it('treats the first media as main when no stored link has the flag', async () => {
    const first: MediaWithPath = {
      id: 'M1',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
      links: [{ id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
    };
    const second: MediaWithPath = {
      id: 'M2',
      title: 'Wedding photo',
      path: 'media/wedding.jpg',
      absolutePath: '/demo/wedding.jpg',
      links: [{ id: 'ML2', mediaId: 'M2', targetType: 'person', targetId: 'P1' }],
    };
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[first, second]}
        api={{
          getMediaFor: async () => [first, second],
          getAllMedia: async () => [first, second],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    expect(screen.queryByRole('img', { name: nls.t('features.tree.media.primary') })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: nls.t('features.tree.media.makePrimary') })).toHaveLength(2);
  });

  it('lets a visible media replace a stored primary whose file is missing', async () => {
    const hidden: MediaWithPath = {
      id: 'M1',
      title: 'Missing portrait',
      path: 'media/missing.jpg',
      absolutePath: '',
      links: [{ id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1', primary: true }],
    };
    const visibleLink: NewRecord<MediaLinkRecord> = {
      id: 'ML2',
      mediaId: 'M2',
      targetType: 'person',
      targetId: 'P1',
    };
    const visible: MediaWithPath = {
      id: 'M2',
      title: 'Wedding photo',
      path: 'media/wedding.jpg',
      absolutePath: '/demo/wedding.jpg',
      links: [visibleLink],
    };
    const updateMediaLink = vi.fn(async () => undefined);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[hidden, visible]}
        api={{
          getMediaFor: async () => [hidden, visible],
          getAllMedia: async () => [hidden, visible],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.makePrimary') }));
    await waitFor(() => expect(updateMediaLink).toHaveBeenCalledWith(visibleLink, { ...visibleLink, primary: true }));
  });

  it('renders external media as a silent placeholder', async () => {
    const item: MediaWithPath = {
      id: 'M1',
      title: 'Remote portrait',
      path: 'https://example.com/anna.jpg',
      absolutePath: '',
    };
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[item]}
        api={{
          getMediaFor: async () => [item],
          getAllMedia: async () => [item],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
        onOpenMedia={vi.fn()}
      />,
    );

    expect(await screen.findByText('Remote portrait')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  it('labels media without a title by the untitled placeholder, never by path', async () => {
    const external: MediaWithPath = {
      id: 'M1',
      path: 'https://example.com/photos/anna.jpg?token=1',
      absolutePath: '',
    };
    const local: MediaWithPath = {
      id: 'M2',
      path: 'media/census.jpg',
      absolutePath: '/demo/census.jpg',
    };
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[external, local]}
        api={{
          getMediaFor: async () => [],
          getAllMedia: async () => [],
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia: async () => undefined,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => undefined}
        onOpenMedia={vi.fn()}
      />,
    );

    expect(
      await screen.findAllByRole('button', { name: `${nls.t('features.tree.media.open')}: Untitled media` }),
    ).toHaveLength(2);
    expect(screen.queryByText('anna.jpg')).not.toBeInTheDocument();
    expect(screen.queryByText('census.jpg')).not.toBeInTheDocument();
  });
});
