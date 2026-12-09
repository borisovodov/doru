import { describe, expect, it } from 'vitest';
import { TreeMcpBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

describe('TreeMcpBackend coverage', () => {
  it('fetches a person with their families and reports unknown ids', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: '@I1@', names: [], sex: 'U', facts: [] });
      fixture.repo.insertPerson({ id: '@I2@', names: [], sex: 'U', facts: [] });
      fixture.repo.insertFamily({ id: '@F1@', partners: ['@I1@', '@I2@'], children: [] });
      const backend = new TreeMcpBackend(fixture.service);

      const found = (await backend.invoke('tree_get', { personId: '@I1@' })) as {
        found: boolean;
        families: unknown[];
      };
      expect(found.found).toBe(true);
      expect(found.families).toHaveLength(1);

      expect(await backend.invoke('tree_get', { personId: 'nope' })).toEqual({ found: false });
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('rejects adding a duplicate person id and unsupported op shapes', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: '@I1@', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);

      await expect(
        backend.invoke('tree_edit', { op: { kind: 'person.add', person: { id: '@I1@', names: [], sex: 'U' } } }),
      ).rejects.toThrow('already exists');
      await expect(backend.invoke('tree_edit', {})).rejects.toThrow('requires an "op" object');
      await expect(backend.invoke('tree_edit', { op: { kind: 'person.add', person: { names: [] } } })).rejects.toThrow(
        'an "id" is required',
      );
      await expect(backend.invoke('tree_edit', { op: { kind: 'person.add', person: null } })).rejects.toThrow(
        'an "id" is required',
      );
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('rejects malformed name fields before writing', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);
      await expect(
        backend.invoke('tree_edit', {
          op: {
            kind: 'person.add',
            person: { id: '@I2@', names: [{ givenName: 42 }], sex: 'U' },
          },
        }),
      ).rejects.toThrow('a name field must be a string');
      expect(fixture.repo.getPerson('@I2@')).toBeUndefined();
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('generates a fresh name id when a new person supplies one', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@I1@',
        names: [{ id: 'N1', givenName: 'Existing' }],
        sex: 'U',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);

      await backend.invoke('tree_edit', {
        op: {
          kind: 'person.add',
          person: { id: '@I2@', names: [{ id: 'N1', givenName: 'New' }], sex: 'U' },
        },
      });

      expect(fixture.repo.getPerson('@I1@')?.names[0]).toMatchObject({ id: 'N1', givenName: 'Existing' });
      const added = fixture.repo.getPerson('@I2@')?.names[0];
      expect(added).toMatchObject({ givenName: 'New' });
      expect(added?.id).not.toBe('N1');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('rejects malformed name dates', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);

      await expect(
        backend.invoke('tree_edit', {
          op: {
            kind: 'person.add',
            person: { id: '@I2@', names: [{ givenName: 'Ivan', date: {} }], sex: 'U' },
          },
        }),
      ).rejects.toThrow('a name date kind is invalid');
      await expect(
        backend.invoke('tree_edit', {
          op: {
            kind: 'person.add',
            person: {
              id: '@I2@',
              names: [{ givenName: 'Ivan', date: { kind: 'exact', component: { year: '1900' } } }],
              sex: 'U',
            },
          },
        }),
      ).rejects.toThrow('a name date year must be an integer');
      await expect(
        backend.invoke('tree_edit', {
          op: {
            kind: 'person.add',
            person: {
              id: '@I2@',
              names: [{ givenName: 'Ivan', date: { kind: 'exact', component: { year: 1900, month: 'JAN', day: 0 } } }],
              sex: 'U',
            },
          },
        }),
      ).rejects.toThrow('a name date day must be an integer between 1 and 31');
      expect(fixture.repo.getPerson('@I2@')).toBeUndefined();
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('preserves a valid name date through tree_edit', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@I1@',
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
            date: { kind: 'exact', component: { year: 1900, month: 'JAN' } },
          },
        ],
        sex: 'U',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);
      const before = fixture.repo.getPerson('@I1@')!;
      const after = structuredClone(before);
      after.names[0]!.givenName = 'Ivan Petrovich';

      await backend.invoke('tree_edit', { op: { kind: 'person.update', before, after } });

      expect(fixture.repo.getPerson('@I1@')?.names[0]?.date).toMatchObject({
        kind: 'exact',
        component: { year: 1900, month: 'JAN' },
      });
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('updates a person through tree_edit with normalization', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: '@I1@', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);

      await backend.invoke('tree_edit', {
        op: {
          kind: 'person.update',
          before: { id: '@I1@', names: [], sex: 'U', facts: [] },
          after: {
            id: '@I1@',
            names: [{ givenName: 'Ivan' }],
            sex: 'M',
            facts: 'not an array',
          },
        },
      });
      const person = fixture.repo.getPerson('@I1@');
      expect(person?.sex).toBe('M');
      expect(person?.names[0]).toMatchObject({ givenName: 'Ivan' });
      expect(typeof person?.names[0]?.id).toBe('string');
      expect(person?.facts).toEqual([]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('keeps stable name ids when an update replaces a value', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@I1@',
        names: [{ id: 'N1', givenName: 'John' }],
        sex: 'U',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);
      const before = fixture.repo.getPerson('@I1@')!;
      const after = structuredClone(before);
      after.names[0]!.givenName = 'Johnny';

      await backend.invoke('tree_edit', { op: { kind: 'person.update', before, after } });

      const person = fixture.repo.getPerson('@I1@')!;
      expect(person.names[0]).toMatchObject({ id: 'N1', givenName: 'Johnny' });
      expect(person.names).toHaveLength(1);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('keeps one name for an unchanged update', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@I1@',
        names: [{ id: 'N1', givenName: 'John' }],
        sex: 'U',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);
      const before = fixture.repo.getPerson('@I1@')!;

      await backend.invoke('tree_edit', {
        op: { kind: 'person.update', before, after: structuredClone(before) },
      });

      const person = fixture.repo.getPerson('@I1@')!;
      expect(person.names[0]).toMatchObject({ id: 'N1', givenName: 'John' });
      expect(person.names).toHaveLength(1);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('rejects an update baseline whose names omit their ids', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@I1@',
        names: [{ id: 'N1', givenName: 'John' }],
        sex: 'U',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);
      const before = structuredClone(fixture.repo.getPerson('@I1@')!);
      delete (before.names[0] as { id?: string }).id;
      const after = fixture.repo.getPerson('@I1@')!;

      await expect(backend.invoke('tree_edit', { op: { kind: 'person.update', before, after } })).rejects.toThrow(
        'a person.update name must carry its stable "id"',
      );
      expect(fixture.repo.getPerson('@I1@')?.names[0]).toMatchObject({ id: 'N1', givenName: 'John' });
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('adds relatives as child, spouse and parent', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: '@A@', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);

      await backend.invoke('tree_add_relative', {
        relation: 'child',
        anchorId: '@A@',
        person: { id: '@K@', names: [], sex: 'U' },
      });
      expect(fixture.repo.getFamily(fixture.repo.listFamilies()[0]!.id)?.children).toEqual(['@K@']);

      await backend.invoke('tree_add_relative', {
        relation: 'spouse',
        anchorId: '@A@',
        person: { id: '@S@', names: [], sex: 'U' },
      });
      const spouseFamily = fixture.repo.listFamilies().find((entry) => entry.partners.includes('@S@'));
      expect(spouseFamily?.partners).toEqual(['@A@', '@S@']);
      expect(fixture.repo.listFamilies()).toHaveLength(2);

      await backend.invoke('tree_add_relative', {
        relation: 'parent',
        anchorId: '@K@',
        person: { id: '@F@', names: [], sex: 'U' },
      });
      const parentFamily = fixture.repo.listFamilies().find((entry) => entry.partners.includes('@F@'));
      expect(parentFamily?.children).toEqual(['@K@']);

      expect(
        await backend.invoke('tree_add_relative', {
          relation: 'child',
          anchorId: 'missing',
          person: { id: '@X@', names: [], sex: 'U' },
        }),
      ).toEqual({ ok: false, error: 'Unknown anchor person: missing' });

      await expect(
        backend.invoke('tree_add_relative', {
          relation: 'child',
          anchorId: '@A@',
          person: { id: '@K@', names: [], sex: 'U' },
        }),
      ).rejects.toThrow('already exists');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('adds sources and notes with validation', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);

      await expect(backend.invoke('sources_add', {})).rejects.toThrow('requires a "title"');
      await expect(backend.invoke('notes_write', {})).rejects.toThrow('requires "text"');
      await expect(backend.invoke('notes_write', { text: 'a note' })).rejects.toThrow(
        'requires "targetType" and "targetId"',
      );

      const source = (await backend.invoke('sources_add', {
        title: 'The Book',
        author: 'A.',
        targetType: 'person',
        targetId: '@P@',
      })) as { ok: boolean; id: string };
      expect(source.ok).toBe(true);
      expect(fixture.repo.listSources()[0]).toMatchObject({ title: 'The Book', author: 'A.' });

      await expect(
        backend.invoke('sources_add', { title: 'Task source', targetType: 'task', targetId: '@T@' }),
      ).rejects.toThrow('A citation cannot target a task.');
      expect(fixture.repo.listSources()).toHaveLength(1);

      const note = (await backend.invoke('notes_write', {
        text: 'a note',
        targetType: 'person',
        targetId: '@P@',
      })) as { ok: boolean; id: string };
      expect(note.ok).toBe(true);
      expect(fixture.repo.listNotesFor('person', '@P@')[0]?.text).toBe('a note');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('filters tree_query by sex and normalizes wildcard queries', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@M@',
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
          },
        ],
        sex: 'M',
        facts: [],
      });
      fixture.repo.insertPerson({
        id: '@F@',
        names: [
          {
            id: 'N2',
            givenName: 'Maria',
          },
        ],
        sex: 'F',
        facts: [],
      });
      fixture.repo.insertPerson({
        id: '@X@',
        names: [
          {
            id: 'N3',
            givenName: 'Sam',
          },
        ],
        sex: 'X',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);

      const males = (await backend.invoke('tree_query', { query: 'iv', sex: 'M' })) as Array<{ id: string }>;
      expect(males.map((entry) => entry.id)).toEqual(['@M@']);

      const other = (await backend.invoke('tree_query', { query: 'sam', sex: 'X' })) as Array<{ id: string }>;
      expect(other.map((entry) => entry.id)).toEqual(['@X@']);

      const all = (await backend.invoke('tree_query', { query: 'iv' })) as Array<{ id: string }>;
      expect(all.map((entry) => entry.id)).toEqual(['@M@']);

      const none = (await backend.invoke('tree_query', { query: 'iv*', limit: 10 })) as Array<{ id: string }>;
      expect(none.map((entry) => entry.id)).toEqual(['@M@']);
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
