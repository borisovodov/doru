import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { MediaWithPath } from '@doru/ui/domain';
import { useTargetMedia } from '../src/media/useTargetMedia';

function linkedMedia(id: string, title: string, targetType: string, targetId: string): MediaWithPath {
  return {
    id,
    title,
    path: `media/${id}.jpg`,
    absolutePath: `/demo/${id}.jpg`,
    links: [{ id: `L-${id}`, mediaId: id, targetType, targetId }],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('useTargetMedia', () => {
  it('filters the tree snapshot until the target read resolves and clears when the target id is absent', async () => {
    const mine = linkedMedia('M1', 'Mine', 'fact', 'F1');
    const other = linkedMedia('M2', 'Other', 'person', 'P1');
    const pending = deferred<MediaWithPath[]>();
    const getMediaFor = vi.fn(() => pending.promise);
    const api = { getMediaFor };
    const tree = [mine, other];
    const initialProps: { targetId: string | undefined } = { targetId: 'F1' };
    const { result, rerender } = renderHook(({ targetId }) => useTargetMedia('fact', targetId, tree, api), {
      initialProps,
    });

    expect(result.current.media).toEqual([mine]);
    expect(getMediaFor).toHaveBeenCalledWith('fact', 'F1');

    rerender({ targetId: undefined });
    expect(result.current.media).toEqual([]);

    await act(async () => {
      pending.resolve([other]);
      await pending.promise;
    });
    expect(result.current.media).toEqual([]);
  });

  it('loads the target media on open even when the tree snapshot is stale', async () => {
    const current = linkedMedia('M1', 'Current', 'fact', 'F1');
    const stale = linkedMedia('M2', 'Stale', 'fact', 'F1');
    const getMediaFor = vi.fn(async () => [current]);
    const api = { getMediaFor };
    const tree = [stale];
    const { result } = renderHook(() => useTargetMedia('fact', 'F1', tree, api));

    expect(result.current.media).toEqual([stale]);
    await waitFor(() => expect(result.current.media).toEqual([current]));
  });

  it('shows a target-scoped reload over a stale snapshot and lets a new snapshot win', async () => {
    const linked = linkedMedia('M1', 'Mine', 'fact', 'F1');
    const tree = [linked];
    const getMediaFor = vi.fn(async () => [linked]);
    const api = { getMediaFor };
    const { result, rerender } = renderHook(
      ({ media }: { media: MediaWithPath[] }) => useTargetMedia('fact', 'F1', media, api),
      {
        initialProps: { media: tree },
      },
    );
    await waitFor(() => expect(getMediaFor).toHaveBeenCalledTimes(1));

    getMediaFor.mockResolvedValueOnce([]);
    await act(async () => {
      await result.current.refresh();
    });
    expect(getMediaFor).toHaveBeenLastCalledWith('fact', 'F1');
    expect(result.current.media).toEqual([]);

    rerender({ media: tree });
    expect(result.current.media).toEqual([]);

    rerender({ media: [linked] });
    expect(result.current.media).toEqual([linked]);
  });

  it('ignores an older refresh that resolves after a newer one', async () => {
    const linked = linkedMedia('M1', 'Mine', 'fact', 'F1');
    const older = deferred<MediaWithPath[]>();
    const newer = deferred<MediaWithPath[]>();
    const getMediaFor = vi
      .fn<() => Promise<MediaWithPath[]>>()
      .mockResolvedValueOnce([linked])
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const api = { getMediaFor };
    const tree = [linked];
    const { result } = renderHook(() => useTargetMedia('fact', 'F1', tree, api));
    await waitFor(() => expect(getMediaFor).toHaveBeenCalledTimes(1));

    await act(async () => {
      const olderRefresh = result.current.refresh();
      const newerRefresh = result.current.refresh();
      newer.resolve([]);
      await newerRefresh;
      older.resolve([linked]);
      await olderRefresh;
    });

    expect(result.current.media).toEqual([]);
  });

  it('does not fetch when the target id is absent', async () => {
    const getMediaFor = vi.fn(async () => [] as MediaWithPath[]);
    const api = { getMediaFor };
    const { result } = renderHook(() => useTargetMedia('task', undefined, [], api));

    await act(async () => {
      await result.current.refresh();
    });
    expect(getMediaFor).not.toHaveBeenCalled();
  });
});
