import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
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

describe('useTargetMedia', () => {
  it('filters the tree snapshot by target and clears when the target id is absent', () => {
    const mine = linkedMedia('M1', 'Mine', 'fact', 'F1');
    const other = linkedMedia('M2', 'Other', 'person', 'P1');
    const initialProps: { targetId: string | undefined } = { targetId: 'F1' };
    const { result, rerender } = renderHook(
      ({ targetId }) => useTargetMedia('fact', targetId, [mine, other], { getMediaFor: async () => [] }),
      { initialProps },
    );

    expect(result.current.media).toEqual([mine]);

    rerender({ targetId: undefined });
    expect(result.current.media).toEqual([]);
  });

  it('shows a target-scoped reload over a stale snapshot and lets a new snapshot win', async () => {
    const linked = linkedMedia('M1', 'Mine', 'fact', 'F1');
    const tree = [linked];
    const getMediaFor = vi.fn(async () => [] as MediaWithPath[]);
    const api = { getMediaFor };
    const { result, rerender } = renderHook(
      ({ media }: { media: MediaWithPath[] }) => useTargetMedia('fact', 'F1', media, api),
      {
        initialProps: { media: tree },
      },
    );

    expect(result.current.media).toEqual([linked]);

    await act(async () => {
      await result.current.refresh();
    });
    expect(getMediaFor).toHaveBeenCalledWith('fact', 'F1');
    expect(result.current.media).toEqual([]);

    rerender({ media: tree });
    expect(result.current.media).toEqual([]);

    rerender({ media: [linked] });
    expect(result.current.media).toEqual([linked]);
  });

  it('does not fetch when the target id is absent', async () => {
    const getMediaFor = vi.fn(async () => [] as MediaWithPath[]);
    const { result } = renderHook(() => useTargetMedia('task', undefined, [], { getMediaFor }));

    await act(async () => {
      await result.current.refresh();
    });
    expect(getMediaFor).not.toHaveBeenCalled();
  });
});
