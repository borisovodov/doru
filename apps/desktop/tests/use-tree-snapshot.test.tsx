import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type {
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  NoteRecord,
  PersonRecord,
  TaskRecord,
  NewRecord,
} from '@doru/domain';
import type { MediaWithPath } from '@doru/ui/domain';
import { useTreeSnapshot } from '../src/renderer/src/hooks/tree/useTreeSnapshot';

const ada: NewRecord<PersonRecord> = {
  id: 'p1',
  sex: 'F',
  names: [
    {
      id: 'n1',
      givenName: 'Ada',
      surname: 'Lovelace',
    },
  ],
  facts: [],
};

const grace: NewRecord<PersonRecord> = {
  id: 'p2',
  sex: 'F',
  names: [
    {
      id: 'n2',
      givenName: 'Grace',
      surname: 'Hopper',
    },
  ],
  facts: [],
};

type TreeData = { persons: NewRecord<PersonRecord>[]; families: NewRecord<FamilyRecord>[] };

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

function installDoru(
  all?: () => Promise<TreeData>,
  facts: FactRecord[] = [],
  extras: {
    notes?: NewRecord<NoteRecord>[];
    citations?: NewRecord<CitationRecord>[];
    contacts?: NewRecord<ContactRecord>[];
    media?: MediaWithPath[];
    tasks?: NewRecord<TaskRecord>[];
  } = {},
) {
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
    getAllMedia: async () => extras.media ?? [],
    getAllCitations: async () => extras.citations ?? [],
    getAllContacts: async () => extras.contacts ?? [],
    listNotes: async () => extras.notes ?? [],
    getPlaces: empty,
    getRepositories: empty,
    listAddresses: empty,
    getTasks: async () => extras.tasks ?? [],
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

  it('reports an initial load failure and recovers on retry', async () => {
    let call = 0;
    installDoru(async () => {
      call += 1;
      if (call === 1) {
        throw new Error('read failed');
      }
      return { persons: [ada], families: [] };
    });
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.loadFailed).toBe(true));
    expect(result.current.ready).toBe(false);

    await act(async () => {
      expect(await result.current.refreshTree()).toBe(true);
    });
    expect(result.current.ready).toBe(true);
    expect(result.current.loadFailed).toBe(false);
    expect(result.current.persons).toEqual([ada]);
  });

  it('keeps a loaded snapshot visible when a later refresh fails', async () => {
    let call = 0;
    installDoru(async () => {
      call += 1;
      if (call > 1) {
        throw new Error('refresh failed');
      }
      return { persons: [ada], families: [] };
    });
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => {
      await expect(result.current.refreshTree()).rejects.toThrow('refresh failed');
    });
    expect(result.current.ready).toBe(true);
    expect(result.current.loadFailed).toBe(false);
    expect(result.current.persons).toEqual([ada]);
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

  it('discards an older reload when the newer reload fails', async () => {
    const pending = deferred<TreeData>();
    let call = 0;
    const doru = installDoru(() => {
      call += 1;
      return call === 1 ? pending.promise : Promise.reject(new Error('refresh failed'));
    });
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(doru.loadCount()).toBe(1));
    await act(async () => {
      await expect(result.current.refreshTree()).rejects.toThrow('refresh failed');
    });
    pending.resolve({ persons: [ada], families: [] });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.persons).toEqual([]);
    expect(result.current.ready).toBe(false);
    expect(result.current.loadFailed).toBe(true);
  });

  it('keeps a patched place link when an older reload resolves', async () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', type: 'BIRT', placeId: 'PL1' };
    const person: NewRecord<PersonRecord> = { ...ada, facts: [fact] };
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
    const fact: FactRecord = { id: 'f1', personId: 'p1', type: 'BIRT', placeId: 'PL1' };
    const person: NewRecord<PersonRecord> = { ...ada, facts: [fact] };
    installDoru(async () => ({ persons: [person], families: [] }), [fact]);
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.facts[0]?.placeId).toBe('PL1'));

    await act(async () => {
      result.current.patchFactPlace('other.doru', 'f1', 'PL2');
    });
    expect(result.current.facts[0]?.placeId).toBe('PL1');
  });

  it('counts the attachments of each fact', async () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', type: 'BIRT' };
    installDoru(undefined, [fact], {
      notes: [{ id: 'n1', text: 'note', targetType: 'fact', targetId: 'f1' }],
      citations: [{ id: 'c1', sourceId: 's1', targetType: 'fact', targetId: 'f1' }],
      contacts: [{ id: 'ct1', targetType: 'fact', targetId: 'f1', kind: 'email', value: 'a@b.c' }],
      media: [
        {
          id: 'm1',
          path: 'media/photo.jpg',
          absolutePath: '/tmp/photo.jpg',
          links: [{ id: 'l1', targetType: 'fact', targetId: 'f1' }],
        } as MediaWithPath,
      ],
      tasks: [{ id: 't1', text: 'task', targets: [{ targetType: 'fact', targetId: 'f1' }] } as TaskRecord],
    });
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() =>
      expect(result.current.factCounts.get('f1')).toEqual({
        notes: 1,
        sources: 1,
        media: 1,
        contacts: 1,
        tasks: 1,
      }),
    );
  });

  it('counts only media that the fact tab can display', async () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', type: 'BIRT' };
    const link = { targetType: 'fact', targetId: 'f1' };
    installDoru(undefined, [fact], {
      media: [
        { id: 'unresolved', path: 'media/outside.jpg', absolutePath: '', links: [{ id: 'l1', ...link }] },
        { id: 'external', path: 'https://example.org/photo.jpg', absolutePath: '', links: [{ id: 'l2', ...link }] },
        { id: 'local', path: 'media/photo.jpg', absolutePath: '/tmp/photo.jpg', links: [{ id: 'l3', ...link }] },
      ] as MediaWithPath[],
    });
    const { result } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(result.current.factCounts.get('f1')?.media).toBe(2));
  });

  it('unsubscribes from external changes on unmount', async () => {
    const doru = installDoru();
    const { unmount } = renderHook(() => useTreeSnapshot('tree.doru'));

    await waitFor(() => expect(doru.callbacks.size).toBe(1));
    unmount();
    expect(doru.callbacks.size).toBe(0);
  });
});
