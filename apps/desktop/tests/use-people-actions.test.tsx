import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { PersonRecord, RelativeIntent } from '@doru/core';
import { usePeopleActions } from '../src/renderer/src/hooks/tree/usePeopleActions';

const person: PersonRecord = { id: 'p2', sex: 'U', names: [], facts: [] };

const intent: RelativeIntent = {
  relation: 'child',
  anchorPersonId: 'p1',
  target: { kind: 'new-union', anchorPersonId: 'p1' },
};

const originalDoru = window.doru;

afterEach(() => {
  window.doru = originalDoru;
});

describe('usePeopleActions.addRelative', () => {
  it('reports a failed reload after the committed write without repeating it', async () => {
    const addRelative = vi.fn(async () => undefined);
    window.doru = { addRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => {
      throw new Error('refresh failed');
    });

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({ refreshFailed: true });
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('reports success when the retried reload succeeds', async () => {
    const addRelative = vi.fn(async () => undefined);
    window.doru = { addRelative } as unknown as typeof window.doru;
    let attempts = 0;
    const refreshTree = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('refresh failed');
      }
      return true;
    });

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({ refreshFailed: false });
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('retries once when the first reload is discarded and reports the published retry', async () => {
    const addRelative = vi.fn(async () => undefined);
    window.doru = { addRelative } as unknown as typeof window.doru;
    let attempts = 0;
    const refreshTree = vi.fn(async () => {
      attempts += 1;
      return attempts > 1;
    });

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({ refreshFailed: false });
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('reports a stale view when both reloads are discarded without repeating the write', async () => {
    const addRelative = vi.fn(async () => undefined);
    window.doru = { addRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => false);

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({ refreshFailed: true });
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('propagates a failed write without refreshing or retrying', async () => {
    const addRelative = vi.fn(async () => {
      throw new Error('write failed');
    });
    window.doru = { addRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => true);

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).rejects.toThrow('write failed');
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).not.toHaveBeenCalled();
  });

  it('does nothing without a project path', async () => {
    const addRelative = vi.fn(async () => undefined);
    window.doru = { addRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => true);

    const { result } = renderHook(() => usePeopleActions(null, refreshTree));

    await act(async () => {
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({ refreshFailed: false });
    });
    expect(addRelative).not.toHaveBeenCalled();
    expect(refreshTree).not.toHaveBeenCalled();
  });
});
