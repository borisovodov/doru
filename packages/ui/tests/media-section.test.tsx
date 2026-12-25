import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MediaSection } from '../src/domain/person/MediaSection';
import type { MediaWithPath } from '../src/domain/person/types';
import type { MediaLinkRecord, NewRecord } from '@doru/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function deferredVoid() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = () => done();
  });
  return { promise, resolve };
}

describe('MediaSection', () => {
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

  it('refreshes the attach picker when the target refresh fails after detach', async () => {
    const linked: MediaWithPath = {
      id: 'M1',
      title: 'Portrait of Anna',
      path: 'media/anna.jpg',
      absolutePath: '/demo/anna.jpg',
      links: [{ id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
    };
    const detached: MediaWithPath = { ...linked, links: [] };
    let written = false;
    const detachMedia = vi.fn(async () => {
      written = true;
    });
    const getAllMedia = vi.fn(async () => [written ? detached : linked]);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[linked]}
        api={{
          getMediaFor: async () => [],
          getAllMedia,
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia,
          deleteMedia: async () => undefined,
        }}
        refresh={async () => {
          throw new Error('target refresh failed');
        }}
      />,
    );
    await waitFor(() => expect(getAllMedia).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.detach') }));

    await waitFor(() => expect(detachMedia).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument());
    expect(await screen.findByRole('option', { name: 'Portrait of Anna' })).toBeInTheDocument();
  });

  it('keeps the newest catalog when overlapping writes settle out of order', async () => {
    const first: MediaWithPath = {
      id: 'M1',
      title: 'Photo One',
      path: 'media/one.jpg',
      absolutePath: '/demo/one.jpg',
      links: [{ id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
    };
    const second: MediaWithPath = {
      id: 'M2',
      title: 'Photo Two',
      path: 'media/two.jpg',
      absolutePath: '/demo/two.jpg',
      links: [{ id: 'ML2', mediaId: 'M2', targetType: 'person', targetId: 'P1' }],
    };
    const detachedFirst: MediaWithPath = { ...first, links: [] };
    const detachedSecond: MediaWithPath = { ...second, links: [] };
    const firstCatalog = deferred<MediaWithPath[]>();
    const secondCatalog = deferred<MediaWithPath[]>();
    const firstRefresh = deferredVoid();
    const secondRefresh = deferredVoid();
    const detachMedia = vi.fn(async () => undefined);
    const getAllMedia = vi
      .fn<() => Promise<MediaWithPath[]>>()
      .mockResolvedValueOnce([first, second])
      .mockReturnValueOnce(firstCatalog.promise)
      .mockReturnValueOnce(secondCatalog.promise);
    const refresh = vi
      .fn<() => Promise<void>>()
      .mockReturnValueOnce(firstRefresh.promise)
      .mockReturnValueOnce(secondRefresh.promise);
    renderUi(
      <MediaSection
        targetType="person"
        targetId="P1"
        media={[first, second]}
        api={{
          getMediaFor: async () => [first, second],
          getAllMedia,
          addMediaToTarget: async () => undefined,
          addMediaUrlToTarget: async () => undefined,
          attachMedia: async () => undefined,
          updateMediaLink: async () => undefined,
          detachMedia,
          deleteMedia: async () => undefined,
        }}
        refresh={refresh}
      />,
    );
    await waitFor(() => expect(getAllMedia).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.media.detach') })[0]!);
    await waitFor(() => expect(getAllMedia).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.media.detach') })[1]!);
    await waitFor(() => expect(getAllMedia).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(detachMedia).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondCatalog.resolve([detachedFirst, detachedSecond]);
      await secondCatalog.promise;
    });
    expect(await screen.findByRole('option', { name: 'Photo Two' })).toBeInTheDocument();
    await act(async () => {
      secondRefresh.resolve();
      await secondRefresh.promise;
    });
    expect(screen.getByRole('option', { name: 'Photo Two' })).toBeInTheDocument();

    await act(async () => {
      firstCatalog.resolve([first, second]);
      await firstCatalog.promise;
    });
    expect(screen.getByRole('option', { name: 'Photo Two' })).toBeInTheDocument();
    await act(async () => {
      firstRefresh.resolve();
      await firstRefresh.promise;
    });
    expect(screen.getByRole('option', { name: 'Photo Two' })).toBeInTheDocument();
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
