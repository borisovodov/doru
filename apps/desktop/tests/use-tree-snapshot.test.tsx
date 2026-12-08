import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { FactRecord, FamilyRecord, PersonRecord } from '@doru/domain';
import { useTreeSnapshot } from '../src/renderer/src/hooks/tree/useTreeSnapshot';

const ada: PersonRecord = {
  id: 'p1',
  sex: 'F',
  names: [
    {
      id: 'n1',
      pieces: [
        { id: 'n1-GIVN0', kind: 'GIVN' as const, value: 'Ada', position: 0 },
        { id: 'n1-SURN1', kind: 'SURN' as const, value: 'Lovelace', position: 1 },
      ],
    },
  ],
  facts: [],
};

const grace: PersonRecord = {
  id: 'p2',
  sex: 'F',
  names: [
    {
      id: 'n2',
      pieces: [
        { id: 'n2-GIVN0', kind: 'GIVN' as const, value: 'Grace', position: 0 },
        { id: 'n2-SURN1', kind: 'SURN' as const, value: 'Hopper', position: 1 },
      ],
    },
  ],
  facts: [],
};

type TreeData = { persons: PersonRecord[]; families: FamilyRecord[] };

const originalDoru = window.doru;

afterEach(() => {
  window.doru = originalDoru;
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function installDoru(all?: () => Promise<TreeData>, facts: FactRecord[] = []) {
  const callbacks = new Set<() => void>();
  let loadCount = 0;
  const empty = async () => [];
  const fake = {
    all: async () => {
      loadCount += 1;
      return all !== undefined ? all() : { persons: [ada], families: [] };
    },
    getAllFacts: async () => facts,
    getSources: empty,
    getAllMedia: empty,
    getAllCitations: empty,
    listNotes: empty,
    getPlaces: empty,
    getRepositories: empty,
    listAddresses: empty,
    getTasks: empty,
    onTreeExternalChange: (callback: () => void) => {
      callbacks.add(callback);
      return () => callbacks.delete(callback);
    },
  };
  window.doru = fake as unknown as typeof window.doru;
  return {
    callbacks,
    loadCount: () => loadCount,
  };
}

describe('useTreeSnapshot', () => {
  it('loads the tree and refreshes on demand and on external changes', async () => {
    const doru = installDoru();
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.persons).toEqual([ada]));
    expect(doru.loadCount()).toBe(1);

    await act(async () => result.current.refreshTree());
    expect(doru.loadCount()).toBe(2);

    await act(async () => {
      for (const callback of doru.callbacks) {
        callback();
      }
    });
    await waitFor(() => expect(doru.loadCount()).toBe(3));
  });

  it('clears the snapshot when the project goes away', async () => {
    installDoru();
    const { result, rerender } = renderHook<ReturnType<typeof useTreeSnapshot>, { path: string | null }>(
      ({ path }) => useTreeSnapshot(path),
      { initialProps: { path: 'tree.doru' } },
    );

    await waitFor(() => expect(result.current.persons).toEqual([ada]));

    rerender({ path: null });
    expect(result.current.persons).toEqual([]);
    expect(result.current.families).toEqual([]);
  });

  it('ignores an older reload that resolves after a newer one', async () => {
    const first = deferred<TreeData>();
    const second = deferred<TreeData>();
    const responses = [first, second];
    const doru = installDoru(() => responses.shift()!.promise);
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(doru.loadCount()).toBe(1));
    const refresh = result.current.refreshTree();
    await waitFor(() => expect(doru.loadCount()).toBe(2));

    second.resolve({ persons: [grace], families: [] });
    // The awaited refresh must not finish before its replacement publishes.
    await act(async () => {
      await refresh;
    });
    expect(result.current.persons).toEqual([grace]);

    first.resolve({ persons: [ada], families: [] });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.persons).toEqual([grace]);
  });

  it('keeps a patched place link when an older reload resolves', async () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', tag: 'BIRT', placeId: 'PL1' };
    const person: PersonRecord = { ...ada, facts: [fact] };
    const pending = deferred<TreeData>();
    let call = 0;
    const doru = installDoru(() => {
      call += 1;
      return call === 1 ? Promise.resolve({ persons: [person], families: [] }) : pending.promise;
    }, [fact]);
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.facts[0]?.placeId).toBe('PL1'));
    const refresh = result.current.refreshTree();
    await waitFor(() => expect(doru.loadCount()).toBe(2));

    await act(async () => {
      result.current.patchFactPlace('tree.doru', 'f1', 'PL2');
    });
    expect(result.current.facts[0]?.placeId).toBe('PL2');

    pending.resolve({ persons: [person], families: [] });
    await act(async () => {
      await refresh;
    });
    expect(result.current.facts[0]?.placeId).toBe('PL2');
    expect(result.current.persons[0]?.facts[0]?.placeId).toBe('PL2');
  });

  it('ignores link patches from a different project', async () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', tag: 'BIRT', placeId: 'PL1' };
    const person: PersonRecord = { ...ada, facts: [fact] };
    const family: FamilyRecord = {
      id: 'fam1',
      partners: ['p1'],
      children: [],
      marriageStatuses: [{ id: 'ms1', status: 'married', placeId: 'PL1' }],
    };
    installDoru(async () => ({ persons: [person], families: [family] }), [fact]);
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.facts[0]?.placeId).toBe('PL1'));

    await act(async () => {
      result.current.patchFactPlace('other.doru', 'f1', 'PL2');
      result.current.patchFamilyMarriageStatusPlace('other.doru', 'ms1', 'PL2');
    });
    expect(result.current.facts[0]?.placeId).toBe('PL1');
    expect(result.current.families[0]?.marriageStatuses?.[0]?.placeId).toBe('PL1');
  });

  it('unsubscribes from external changes on unmount', async () => {
    const doru = installDoru();
    const { unmount } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(doru.callbacks.size).toBe(1));
    unmount();
    expect(doru.callbacks.size).toBe(0);
  });
});
