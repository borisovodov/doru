import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { PersonRecord, RelativeIntent, NewRecord } from '@doru/domain';
import { usePeopleActions } from '../src/renderer/src/hooks/tree/usePeopleActions';

const person: NewRecord<PersonRecord> = { id: 'p2', sex: 'U', names: [], facts: [] };

const intent: RelativeIntent = {
  relation: 'child',
  anchorPersonId: 'p1',
  target: { kind: 'new-union', anchorPersonId: 'p1' },
};

const originalDoru = window.doru;

afterEach(() => {
  window.doru = originalDoru;
});

function deferred<T = undefined>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('usePeopleActions.linkRelative', () => {
  it('links an existing person and reports a failed reload without repeating the write', async () => {
    const linkRelative = vi.fn(async () => undefined);
    window.doru = { linkRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => {
      throw new Error('refresh failed');
    });

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      await expect(result.current.linkRelative(intent, 'p2')).resolves.toEqual({
        refreshFailed: true,
        isLatestWrite: true,
      });
    });
    expect(linkRelative).toHaveBeenCalledWith('/project.doru', intent, 'p2');
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('propagates a failed link without refreshing and ignores a missing project', async () => {
    const linkRelative = vi.fn(async () => {
      throw new Error('link failed');
    });
    window.doru = { linkRelative } as unknown as typeof window.doru;
    const refreshTree = vi.fn(async () => true);

    const first = renderHook(() => usePeopleActions('/project.doru', refreshTree));
    await act(async () => {
      await expect(first.result.current.linkRelative(intent, 'p2')).rejects.toThrow('link failed');
    });
    expect(refreshTree).not.toHaveBeenCalled();

    const second = renderHook(() => usePeopleActions(null, refreshTree));
    await act(async () => {
      await expect(second.result.current.linkRelative(intent, 'p2')).resolves.toEqual({
        refreshFailed: false,
        isLatestWrite: true,
      });
    });
    expect(linkRelative).toHaveBeenCalledTimes(1);
  });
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
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({
        refreshFailed: true,
        isLatestWrite: true,
      });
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
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({
        refreshFailed: false,
        isLatestWrite: true,
      });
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
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({
        refreshFailed: false,
        isLatestWrite: true,
      });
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
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({
        refreshFailed: true,
        isLatestWrite: true,
      });
    });
    expect(addRelative).toHaveBeenCalledTimes(1);
    expect(refreshTree).toHaveBeenCalledTimes(2);
  });

  it('reports an older reload that publishes after a newer write as not latest', async () => {
    const firstWrite = deferred();
    const secondWrite = deferred();
    const writes = [firstWrite.promise, secondWrite.promise];
    const addRelative = vi.fn(async () => {
      await writes.shift();
    });
    window.doru = { addRelative } as unknown as typeof window.doru;

    const firstReload = deferred<boolean>();
    const firstReloadStarted = deferred();
    let reloads = 0;
    const refreshTree = vi.fn(() => {
      reloads += 1;
      if (reloads === 1) {
        firstReloadStarted.resolve(undefined);
        return firstReload.promise;
      }
      return Promise.resolve(false);
    });

    const { result } = renderHook(() => usePeopleActions('/project.doru', refreshTree));

    await act(async () => {
      const first = result.current.addRelative(intent, person);
      const second = result.current.addRelative(intent, person);
      // A commits first and is left waiting on its reload.
      firstWrite.resolve(undefined);
      await firstReloadStarted.promise;
      // B commits while A's reload is still pending; both of B's reloads fail.
      secondWrite.resolve(undefined);
      await expect(second).resolves.toEqual({ refreshFailed: true, isLatestWrite: true });
      // A's older reload publishes, but it does not contain B's write.
      firstReload.resolve(true);
      await expect(first).resolves.toEqual({ refreshFailed: false, isLatestWrite: false });
    });
    expect(addRelative).toHaveBeenCalledTimes(2);
    expect(refreshTree).toHaveBeenCalledTimes(3);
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
      await expect(result.current.addRelative(intent, person)).resolves.toEqual({
        refreshFailed: false,
        isLatestWrite: true,
      });
    });
    expect(addRelative).not.toHaveBeenCalled();
    expect(refreshTree).not.toHaveBeenCalled();
  });
});
