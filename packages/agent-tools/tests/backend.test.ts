import { describe, expect, it } from 'vitest';
import type { PersonRecord } from '@doru/domain';
import { TreeMcpBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

const ivan: PersonRecord = {
  id: '@I1@',
  names: [
    {
      id: 'N1',
      givenName: 'Ivan',
      surname: 'Ivanov',
    },
  ],
  sex: 'M',
  facts: [],
};

describe('TreeMcpBackend', () => {
  it('queries compact summaries with paging and reports stats', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        ...ivan,
        facts: [{ id: 'F1', personId: '@I1@', type: 'BIRT', date: { kind: 'exact', component: { year: 1890 } } }],
      });
      fixture.repo.insertPerson({
        id: '@I2@',
        names: [{ id: 'N2', givenName: 'Ivan', surname: 'Petrov' }],
        sex: 'M',
        facts: [],
      });
      fixture.repo.insertPerson({ id: '@I3@', names: [{ id: 'N3', givenName: 'Maria' }], sex: 'F', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);

      const first = (await backend.invoke('tree_query', { query: 'ivan' })) as {
        items: Array<{ id: string; name: string; sex: string; birthYear?: number }>;
        offset: number;
        limit: number;
        hasMore: boolean;
      };
      expect(first).toEqual({
        items: [
          { id: '@I1@', name: 'Ivan Ivanov', sex: 'M', birthYear: 1890 },
          { id: '@I2@', name: 'Ivan Petrov', sex: 'M' },
        ],
        offset: 0,
        limit: 20,
        hasMore: false,
      });
      expect(first.items[0]).not.toHaveProperty('names');
      expect(first.items[0]).not.toHaveProperty('facts');

      const page = (await backend.invoke('tree_query', { query: 'ivan', limit: 1, offset: 0 })) as {
        items: Array<{ id: string }>;
        hasMore: boolean;
      };
      expect(page.items.map((entry) => entry.id)).toEqual(['@I1@']);
      expect(page.hasMore).toBe(true);

      const next = (await backend.invoke('tree_query', { query: 'ivan', limit: 1, offset: 1 })) as {
        items: Array<{ id: string }>;
        offset: number;
        hasMore: boolean;
      };
      expect(next.items.map((entry) => entry.id)).toEqual(['@I2@']);
      expect(next.offset).toBe(1);
      expect(next.hasMore).toBe(false);

      expect(await backend.invoke('tree_stats', {})).toEqual({ persons: 3, families: 0 });
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('lists everyone for empty or wildcard queries and filters by sex', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: '@M@',
        names: [{ id: 'N1', givenName: 'Ivan' }],
        sex: 'M',
        facts: [],
      });
      fixture.repo.insertPerson({
        id: '@F@',
        names: [{ id: 'N2', givenName: 'Maria' }],
        sex: 'F',
        facts: [],
      });
      fixture.repo.insertPerson({
        id: '@X@',
        names: [{ id: 'N3', givenName: 'Sam' }],
        sex: 'X',
        facts: [],
      });
      const backend = new TreeMcpBackend(fixture.service);
      const ids = async (args: Record<string, unknown>): Promise<string[]> => {
        const result = (await backend.invoke('tree_query', args)) as { items: Array<{ id: string }> };
        return result.items.map((entry) => entry.id);
      };

      expect(await ids({})).toEqual(['@F@', '@M@', '@X@']);
      expect(await ids({ query: '*' })).toEqual(['@F@', '@M@', '@X@']);
      expect(await ids({ query: '  ' })).toEqual(['@F@', '@M@', '@X@']);
      expect(await ids({ sex: 'M' })).toEqual(['@M@']);
      expect(await ids({ query: 'iv', sex: 'M' })).toEqual(['@M@']);
      expect(await ids({ query: 'iv*' })).toEqual(['@M@']);
      expect(await ids({ query: 'nobody' })).toEqual([]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('tree_get returns names, resolved facts, named relatives and evidence', async () => {
    const fixture = makeAiFixture();
    try {
      const { service, repo } = fixture;
      service.addPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
        sex: 'M',
        facts: [],
      });
      service.addPerson({ id: 'P2', names: [{ id: 'N2', givenName: 'Maria' }], sex: 'F', facts: [] });
      service.addPerson({ id: 'P3', names: [{ id: 'N3', givenName: 'Peter' }], sex: 'M', facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['P3'] });
      service.addPlace({ id: 'PL1', place: 'Tula' });
      service.addFact({
        id: 'FACT1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'about', component: { year: 1890 } },
        placeId: 'PL1',
      });
      service.addFact({
        id: 'FACT2',
        familyId: 'F1',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1912 } },
      });
      service.addNote({ id: 'NOTE1', text: 'Check the archive', targetType: 'person', targetId: 'P1' });
      service.addSource({ id: 'S1', title: '1897 census', author: 'Archive' }, 'person', 'P1', {
        page: 'p. 5',
        quality: 2,
      });
      service.addMedia({
        id: 'M1',
        title: 'Portrait',
        path: 'media/portrait.jpg',
        targetType: 'person',
        targetId: 'P1',
      });
      service.addTask({
        id: 'T1',
        text: 'Order the birth record',
        targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
      });
      const backend = new TreeMcpBackend(service);

      const result = (await backend.invoke('tree_get', { personId: 'P1' })) as {
        person: {
          id: string;
          sex: string;
          names: Array<{ id: string; surname?: string }>;
          facts: Array<{ id: string; type: string; date?: string; place?: string }>;
        };
        families: Array<{
          id: string;
          partners: Array<{ id: string; name: string }>;
          children: Array<{ id: string; name: string }>;
          facts: Array<{ id: string; type: string; date?: string }>;
        }>;
        notes: Array<{ id: string; text: string }>;
        citations: Array<{ sourceId: string; sourceTitle?: string; page?: string; quality?: number }>;
        media: Array<{ id: string; title: string }>;
        tasks: Array<{ id: string; text: string }>;
      };
      expect(result.person).toMatchObject({ id: 'P1', sex: 'M' });
      expect(result.person.names[0]).toMatchObject({ id: 'N1', surname: 'Petrov' });
      expect(result.person.facts[0]).toMatchObject({
        id: 'FACT1',
        type: 'BIRT',
        date: 'ABT 1890',
        place: 'Tula',
      });
      expect(result.families).toHaveLength(1);
      expect(result.families[0]).toMatchObject({
        id: 'F1',
        partners: [
          { id: 'P1', name: 'Ivan Petrov' },
          { id: 'P2', name: 'Maria' },
        ],
        children: [{ id: 'P3', name: 'Peter' }],
        facts: [{ id: 'FACT2', type: 'MARR', date: '1912' }],
      });
      expect(result.notes).toEqual([{ id: 'NOTE1', text: 'Check the archive' }]);
      expect(result.citations[0]).toMatchObject({
        sourceId: 'S1',
        sourceTitle: '1897 census',
        page: 'p. 5',
        quality: 2,
      });
      expect(result.media).toEqual([{ id: 'M1', title: 'Portrait' }]);
      expect(result.tasks[0]).toMatchObject({ id: 'T1', text: 'Order the birth record' });

      await expect(backend.invoke('tree_get', { personId: 'missing' })).rejects.toThrow('Person not found: missing');
      expect(repo.getPerson('P1')).toBeDefined();
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('person_add lets the server generate the id and validates the payload', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);
      const result = (await backend.invoke('person_add', {
        id: '@HACK@',
        names: [{ givenName: 'Elena', surname: 'Smirnova' }],
        sex: 'F',
      })) as { ok: boolean; id: string; person: { id: string; name: string } };
      expect(result.ok).toBe(true);
      expect(result.id).not.toBe('@HACK@');
      expect(result.person).toMatchObject({ id: result.id, name: 'Elena Smirnova' });
      expect(fixture.repo.getPerson('@HACK@')).toBeUndefined();
      const stored = fixture.repo.getPerson(result.id);
      expect(stored?.sex).toBe('F');
      expect(stored?.names[0]?.givenName).toBe('Elena');
      expect(typeof stored?.names[0]?.id).toBe('string');
      expect(fixture.service.undo().canUndo).toBe(false);

      await expect(backend.invoke('person_add', { names: [{ givenName: 'Bad' }], sex: 'male' })).rejects.toThrow(
        'Invalid arguments for person_add (sex)',
      );
      await expect(backend.invoke('person_add', { names: [], sex: 'M' })).rejects.toThrow(
        'Invalid arguments for person_add (names)',
      );
      await expect(backend.invoke('person_add', { names: [{ givenName: '  ' }], sex: 'M' })).rejects.toThrow(
        'at least one name',
      );
      expect(fixture.repo.countPersons()).toBe(0);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('person_update patches names safely and rejects invalid values', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
        sex: 'M',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      });
      const backend = new TreeMcpBackend(fixture.service);

      const renamed = (await backend.invoke('person_update', {
        personId: 'P1',
        names: [{ id: 'N1', surname: 'Sidorov' }],
      })) as { ok: boolean; person: { name: string } };
      expect(renamed.person.name).toBe('Ivan Sidorov');
      const stored = fixture.repo.getPerson('P1')!;
      expect(stored.names).toEqual([{ id: 'N1', givenName: 'Ivan', surname: 'Sidorov' }]);
      expect(stored.facts).toHaveLength(1);

      await backend.invoke('person_update', {
        personId: 'P1',
        names: [{ type: 'aka', givenName: 'Vanya' }],
      });
      const withAlias = fixture.repo.getPerson('P1')!;
      expect(withAlias.names).toHaveLength(2);
      expect(withAlias.names.find((name) => name.id === 'N1')).toMatchObject({ surname: 'Sidorov' });
      expect(withAlias.names.find((name) => name.type === 'aka')).toMatchObject({ givenName: 'Vanya' });

      await backend.invoke('person_update', {
        personId: 'P1',
        names: [{ id: 'N1', surname: '' }],
      });
      expect(fixture.repo.getPerson('P1')?.names.find((name) => name.id === 'N1')?.surname).toBeUndefined();

      await expect(backend.invoke('person_update', { personId: 'P1', sex: 'male' })).rejects.toThrow(
        'Invalid arguments for person_update (sex)',
      );
      expect(fixture.repo.getPerson('P1')?.sex).toBe('M');

      await expect(
        backend.invoke('person_update', { personId: 'P1', names: [{ id: 'missing', givenName: 'X' }] }),
      ).rejects.toThrow('Unknown name id "missing"');
      await expect(backend.invoke('person_update', { personId: 'P1' })).rejects.toThrow('requires "sex" or "names"');
      await expect(backend.invoke('person_update', { personId: 'missing', sex: 'F' })).rejects.toThrow(
        'Person not found: missing',
      );

      // Raw facts are not accepted on this tool; stored facts stay intact.
      await backend.invoke('person_update', {
        personId: 'P1',
        sex: 'F',
        facts: [{ id: 'F1', personId: 'P1', type: 'NOT_A_TYPE' }],
      });
      expect(fixture.repo.getPerson('P1')).toMatchObject({
        sex: 'F',
        facts: [{ id: 'F1', type: 'BIRT' }],
      });
      expect(fixture.service.undo().canUndo).toBe(true);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('tree_add_relative creates new relatives for child, spouse, parent and sibling', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: 'A', names: [{ id: 'NA', givenName: 'Anchor' }], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);
      const add = async (relation: string, givenName: string, sex: string) =>
        (await backend.invoke('tree_add_relative', {
          relation,
          anchorId: 'A',
          person: { names: [{ givenName }], sex },
        })) as { ok: boolean; personId: string; familyId?: string };

      const spouse = await add('spouse', 'Spouse', 'F');
      expect(spouse.ok).toBe(true);
      expect(fixture.repo.getFamily(spouse.familyId!)?.partners).toHaveLength(2);
      expect(fixture.repo.getFamily(spouse.familyId!)?.partners).toEqual(
        expect.arrayContaining(['A', spouse.personId]),
      );

      const child = await add('child', 'Child', 'U');
      expect(fixture.repo.getFamily(child.familyId!)?.children).toEqual([child.personId]);

      const parent = await add('parent', 'Parent', 'M');
      const parentFamily = fixture.repo.getFamily(parent.familyId!)!;
      expect(parentFamily.partners).toEqual([parent.personId]);
      expect(parentFamily.children).toEqual(['A']);

      const sibling = await add('sibling', 'Sibling', 'U');
      expect(fixture.repo.getFamily(sibling.familyId!)?.children).toEqual(['A', sibling.personId]);
      expect(fixture.repo.getPerson(spouse.personId)?.names[0]?.id).toBeTypeOf('string');

      await expect(backend.invoke('tree_add_relative', { relation: 'child', anchorId: 'A' })).rejects.toThrow(
        'exactly one of "person"',
      );
      await expect(
        backend.invoke('tree_add_relative', {
          relation: 'child',
          anchorId: 'A',
          person: { names: [{ givenName: 'Both' }], sex: 'U' },
          relativeId: 'A',
        }),
      ).rejects.toThrow('exactly one of "person"');
      await expect(
        backend.invoke('tree_add_relative', {
          relation: 'child',
          anchorId: 'missing',
          person: { names: [{ givenName: 'X' }], sex: 'U' },
        }),
      ).rejects.toThrow('Person not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('tree_add_relative links existing people and honors an explicit family', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      for (const id of ['A', 'B', 'B2', 'C']) {
        repo.insertPerson({ id, names: [{ id: `N${id}`, givenName: id }], sex: 'U', facts: [] });
      }
      const backend = new TreeMcpBackend(service);

      const spouse = (await backend.invoke('tree_add_relative', {
        relation: 'spouse',
        anchorId: 'A',
        relativeId: 'B',
      })) as { ok: boolean; relativeId: string; familyId: string; person: { name: string } };
      expect(spouse).toMatchObject({ ok: true, relativeId: 'B', person: { name: 'B' } });
      expect(repo.getFamily(spouse.familyId)?.partners).toEqual(['A', 'B']);

      const child = (await backend.invoke('tree_add_relative', {
        relation: 'child',
        anchorId: 'A',
        relativeId: 'C',
      })) as { familyId: string };
      expect(child.familyId).toBe(spouse.familyId);
      expect(repo.getFamily(spouse.familyId)?.children).toEqual(['C']);

      await expect(
        backend.invoke('tree_add_relative', { relation: 'child', anchorId: 'A', relativeId: 'C' }),
      ).rejects.toThrow('already a child in family');
      await expect(
        backend.invoke('tree_add_relative', { relation: 'child', anchorId: 'A', relativeId: 'missing' }),
      ).rejects.toThrow('Cannot link a relative: person missing does not exist');
      await expect(
        backend.invoke('tree_add_relative', { relation: 'spouse', anchorId: 'A', relativeId: 'A' }),
      ).rejects.toThrow('as their own spouse');

      // A second union for A; the child can be directed to it by familyId.
      const secondSpouse = (await backend.invoke('tree_add_relative', {
        relation: 'spouse',
        anchorId: 'A',
        relativeId: 'B2',
      })) as { familyId: string };
      expect(secondSpouse.familyId).not.toBe(spouse.familyId);
      const secondChild = await backend.invoke('tree_add_relative', {
        relation: 'child',
        anchorId: 'A',
        relativeId: 'C',
        familyId: secondSpouse.familyId,
      });
      expect(secondChild).toMatchObject({ ok: true, familyId: secondSpouse.familyId });
      expect(repo.getFamily(secondSpouse.familyId)?.children).toEqual(['C']);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('family_get returns named members, child relations and family facts', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      for (const [id, name, sex] of [
        ['P1', 'Ivan', 'M'],
        ['P2', 'Maria', 'F'],
        ['P3', 'Peter', 'M'],
      ] as const) {
        repo.insertPerson({ id, names: [{ id: `N${id}`, givenName: name }], sex, facts: [] });
      }
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['P3'],
        childLinks: [{ id: 'CL1', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'step' }],
      });
      service.addPlace({ id: 'PL1', place: 'Moscow' });
      service.addFact({
        id: 'FM1',
        familyId: 'F1',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1910, month: 'MAY', day: 3 } },
        placeId: 'PL1',
      });
      const backend = new TreeMcpBackend(service);
      const result = (await backend.invoke('family_get', { familyId: 'F1' })) as {
        family: {
          id: string;
          partners: Array<{ id: string; name: string }>;
          children: Array<{ id: string; name: string; parent1Relation?: string; parent2Relation?: string }>;
          facts: Array<{ type: string; date?: string; place?: string }>;
        };
      };
      expect(result.family.partners).toEqual([
        { id: 'P1', name: 'Ivan', sex: 'M' },
        { id: 'P2', name: 'Maria', sex: 'F' },
      ]);
      expect(result.family.children[0]).toMatchObject({
        id: 'P3',
        name: 'Peter',
        parent1Relation: 'birth',
        parent2Relation: 'step',
      });
      expect(result.family.facts[0]).toMatchObject({ type: 'MARR', date: '3 MAY 1910', place: 'Moscow' });

      await expect(backend.invoke('family_get', { familyId: 'missing' })).rejects.toThrow('Family not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('validates tool arguments and unknown tools through one schema layer', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);
      await expect(backend.invoke('nope', {})).rejects.toThrow('Unknown tool: nope');
      await expect(backend.invoke('tree_query', { limit: 0 })).rejects.toThrow('Invalid arguments for tree_query');
      await expect(backend.invoke('tree_query', { limit: 101 })).rejects.toThrow('Invalid arguments for tree_query');
      await expect(backend.invoke('tree_query', { limit: 1.5 })).rejects.toThrow('Invalid arguments for tree_query');
      await expect(backend.invoke('tree_query', { sex: 'male' })).rejects.toThrow('Invalid arguments for tree_query');
      await expect(backend.invoke('facts_add', {})).rejects.toThrow('Unknown tool: facts_add');
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
