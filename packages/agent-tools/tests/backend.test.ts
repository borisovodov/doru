import { describe, expect, it } from 'vitest';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { AgentToolBackend } from '../src';
import {
  DEFAULT_AGENT_TOOL_LABELS,
  childSummary,
  personSummary,
  type ChildSummary,
  type FamilyView,
  type ParentRelationView,
  type PartnerSummary,
  type PersonDetailView,
  type PersonFamilyView,
  type PersonRelationsView,
} from '../src/present';
import { cleanupAiFixture, makeAiFixture } from './helpers';

const ivan: NewRecord<PersonRecord> = {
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

describe('AgentToolBackend', () => {
  it('uses localized placeholders instead of ids in person summaries', () => {
    const labels = { person: { unnamed: 'Без имени', missing: 'Неизвестный человек' } };
    const unnamed = { id: 'secret-person-id', names: [], sex: 'U' as const, facts: [] };
    expect(personSummary(unnamed, unnamed.id, labels)).toEqual({
      id: 'secret-person-id',
      name: 'Без имени',
      sex: 'U',
    });
    expect(personSummary(undefined, 'ghost-id', labels)).toEqual({
      id: 'ghost-id',
      name: 'Неизвестный человек',
      sex: 'U',
    });
    expect(personSummary(unnamed, unnamed.id)).toMatchObject({ name: DEFAULT_AGENT_TOOL_LABELS.person.unnamed });
  });

  it('passes localized labels through backend replies', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service, {
        person: { unnamed: 'Без имени', missing: 'Неизвестный человек' },
      });
      const created = (await backend.invoke('add_person', { names: [], sex: 'U' })) as {
        id: string;
        person: { id: string; name: string };
      };
      expect(created.person.name).toBe('Без имени');
      expect(created.person.name).not.toBe(created.id);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('builds child summaries with parent relations keyed by parent id', () => {
    const summary = childSummary(
      { id: 'C1', names: [{ id: 'N1', givenName: 'Child' }], sex: 'U', facts: [] },
      { id: 'L1', childId: 'C1', parent1Relation: 'birth' },
      'C1',
      ['P1', 'P2'],
    );
    expect(summary).toEqual({
      id: 'C1',
      name: 'Child',
      sex: 'U',
      linkId: 'L1',
      parentRelations: [{ parentId: 'P1', relation: 'birth' }, { parentId: 'P2' }],
    });
  });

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
      const backend = new AgentToolBackend(fixture.service);

      const first = (await backend.invoke('query_persons', { query: 'ivan' })) as {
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
      expect(first.items[0]).not.toHaveProperty('matchedFacts');

      const page = (await backend.invoke('query_persons', { query: 'ivan', limit: 1, offset: 0 })) as {
        items: Array<{ id: string }>;
        hasMore: boolean;
      };
      expect(page.items.map((entry) => entry.id)).toEqual(['@I1@']);
      expect(page.hasMore).toBe(true);

      const next = (await backend.invoke('query_persons', { query: 'ivan', limit: 1, offset: 1 })) as {
        items: Array<{ id: string }>;
        offset: number;
        hasMore: boolean;
      };
      expect(next.items.map((entry) => entry.id)).toEqual(['@I2@']);
      expect(next.offset).toBe(1);
      expect(next.hasMore).toBe(false);

      expect(await backend.invoke('get_stats', {})).toEqual({ persons: 3, families: 0 });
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
      const backend = new AgentToolBackend(fixture.service);
      const ids = async (args: Record<string, unknown>): Promise<string[]> => {
        const result = (await backend.invoke('query_persons', args)) as { items: Array<{ id: string }> };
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

  it('query_persons filters persons by facts, values and dates', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      service.addPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
        sex: 'M',
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            type: 'BIRT',
            date: { kind: 'about', component: { year: 1840 } },
          },
          { id: 'F2', personId: 'P1', type: 'OCCU', value: 'School teacher' },
        ],
      });
      service.addPerson({
        id: 'P2',
        names: [{ id: 'N2', givenName: 'Maria' }],
        sex: 'F',
        facts: [
          {
            id: 'F3',
            personId: 'P2',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1850, month: 'JUN', day: 15 } },
          },
          {
            id: 'F4',
            personId: 'P2',
            type: 'DEAT',
            date: { kind: 'exact', component: { year: 1900 } },
          },
        ],
      });
      service.addPerson({
        id: 'P3',
        names: [{ id: 'N3', givenName: 'Peter' }],
        sex: 'M',
        facts: [
          {
            id: 'F5',
            personId: 'P3',
            type: 'BIRT',
            date: { kind: 'range', component: { year: 1830 }, end: { year: 1845 } },
          },
          { id: 'F6', personId: 'P3', type: 'OCCU', value: 'Farmer' },
        ],
      });
      service.addPerson({
        id: 'P4',
        names: [{ id: 'N4', givenName: 'Anna' }],
        sex: 'F',
        facts: [
          {
            id: 'F7',
            personId: 'P4',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1870 } },
          },
          { id: 'F8', personId: 'P4', type: 'DEAT', negation: true },
        ],
      });
      const backend = new AgentToolBackend(service);
      type Result = {
        items: Array<{
          id: string;
          name: string;
          matchedFacts?: Array<{ id: string; type: string; date?: string; value?: string }>;
        }>;
        hasMore: boolean;
        offset: number;
      };

      const before1850 = (await backend.invoke('query_persons', {
        factType: 'birt',
        dateBefore: '1850',
      })) as Result;
      expect(before1850.items.map((item) => item.id)).toEqual(['P3', 'P1']);
      expect(before1850.items.map((item) => item.matchedFacts)).toEqual([
        [{ id: 'F5', type: 'BIRT', date: 'BET 1830 AND 1845' }],
        [{ id: 'F1', type: 'BIRT', date: 'ABT 1840' }],
      ]);
      expect(before1850.items[0]).not.toHaveProperty('place');
      expect(before1850.hasMore).toBe(false);

      const after1850 = (await backend.invoke('query_persons', {
        factType: 'BIRT',
        dateAfter: '1850',
      })) as Result;
      expect(after1850.items.map((item) => item.id)).toEqual(['P4']);

      const teacher = (await backend.invoke('query_persons', {
        factType: 'OCCU',
        factValue: 'TEACHER',
      })) as Result;
      expect(teacher.items.map((item) => item.id)).toEqual(['P1']);
      expect(teacher.items[0]?.matchedFacts).toEqual([{ id: 'F2', type: 'OCCU', value: 'School teacher' }]);

      const deaths = (await backend.invoke('query_persons', { factType: 'DEAT' })) as Result;
      expect(deaths.items.map((item) => item.id)).toEqual(['P2']);

      const named = (await backend.invoke('query_persons', {
        query: 'peter',
        factType: 'BIRT',
      })) as Result;
      expect(named.items.map((item) => item.id)).toEqual(['P3']);

      const femaleBefore = (await backend.invoke('query_persons', {
        sex: 'F',
        factType: 'BIRT',
        dateBefore: '1850',
      })) as Result;
      expect(femaleBefore.items).toEqual([]);

      const page = (await backend.invoke('query_persons', {
        factType: 'BIRT',
        dateBefore: '1850',
        limit: 1,
      })) as Result;
      expect(page.items.map((item) => item.id)).toEqual(['P3']);
      expect(page.hasMore).toBe(true);

      await expect(backend.invoke('query_persons', { factType: 'NOT_A_TAG' })).rejects.toThrow(
        'Unknown fact type: NOT_A_TAG',
      );
      await expect(backend.invoke('query_persons', { dateBefore: 'not a date' })).rejects.toThrow('Invalid date');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('get_person returns names, facts and named relatives without removed areas', async () => {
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
        value: 'village',
        agency: 'Parish',
        cause: 'birth',
      });
      service.addFact({
        id: 'FACT2',
        familyId: 'F1',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1912 } },
      });
      service.addNote({ id: 'NOTE1', text: 'Check the archive', targetType: 'person', targetId: 'P1' });
      service.addSource({ id: 'S1', title: '1897 census' }, 'person', 'P1');
      const backend = new AgentToolBackend(service);

      const result = (await backend.invoke('get_person', { personId: 'P1' })) as {
        person: PersonDetailView;
      } & PersonRelationsView;
      expect(result.person).toMatchObject({ id: 'P1', sex: 'M' });
      expect(result.person.names[0]).toMatchObject({ id: 'N1', surname: 'Petrov' });
      expect(result.person.facts[0]).toMatchObject({
        id: 'FACT1',
        type: 'BIRT',
        date: 'ABT 1890',
        value: 'village',
        agency: 'Parish',
      });
      expect(result.person.facts[0]).not.toHaveProperty('place');
      expect(result.person.facts[0]).not.toHaveProperty('placeId');
      expect(result.parents).toEqual([]);
      expect(result.siblings).toEqual([]);
      expect(result.spouses).toMatchObject([{ id: 'P2', name: 'Maria' }]);
      expect(result.children).toMatchObject([{ id: 'P3', name: 'Peter' }]);
      expect(result.families).toHaveLength(1);
      expect(result.families[0]).toMatchObject({
        id: 'F1',
        personRole: 'partner',
        spouses: [{ id: 'P2', name: 'Maria' }],
        children: [{ id: 'P3', name: 'Peter' }],
        facts: [{ id: 'FACT2', type: 'MARR', date: '1912' }],
      });
      expect(result.families[0]).not.toHaveProperty('partners');
      expect(result).not.toHaveProperty('notes');
      expect(result).not.toHaveProperty('citations');
      expect(result).not.toHaveProperty('media');
      expect(result).not.toHaveProperty('tasks');
      expect(Object.keys(result)).toEqual(['person', 'parents', 'siblings', 'spouses', 'children', 'families']);

      await expect(backend.invoke('get_person', { personId: 'missing' })).rejects.toThrow('Person not found: missing');
      expect(repo.getPerson('P1')).toBeDefined();
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('get_person separates parents and siblings from spouses and children by family role', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      const people: Array<[string, string, 'M' | 'F']> = [
        ['BORIS', 'Boris', 'M'],
        ['VIKTOR', 'Viktor', 'M'],
        ['IRINA', 'Irina', 'F'],
        ['AGNIA', 'Agnia', 'F'],
        ['ALEXANDRA', 'Alexandra', 'F'],
        ['ANNA', 'Anna', 'F'],
      ];
      for (const [id, givenName, sex] of people) {
        service.addPerson({ id, names: [{ id: `N-${id}`, givenName }], sex, facts: [] });
      }
      service.addFamily({
        id: 'PARENTS',
        partners: ['VIKTOR', 'IRINA'],
        children: ['BORIS', 'AGNIA', 'ALEXANDRA'],
      });
      service.addFamily({ id: 'OWN', partners: ['BORIS', 'ANNA'], children: [] });
      service.addFact({
        id: 'PARENTS-MARR',
        familyId: 'PARENTS',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1990 } },
      });
      service.addFact({
        id: 'OWN-MARR',
        familyId: 'OWN',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 2021 } },
      });
      const backend = new AgentToolBackend(service);

      const result = (await backend.invoke('get_person', { personId: 'BORIS' })) as PersonRelationsView;

      expect(result.parents.map((entry) => entry.id)).toEqual(['VIKTOR', 'IRINA']);
      expect(result.siblings.map((entry) => entry.id)).toEqual(['AGNIA', 'ALEXANDRA']);
      expect(result.spouses.map((entry) => entry.id)).toEqual(['ANNA']);
      expect(result.children).toEqual([]);
      expect(result.families).toHaveLength(2);
      const childFamily: PersonFamilyView | undefined = result.families.find((family) => family.id === 'PARENTS');
      expect(childFamily).toMatchObject({
        personRole: 'child',
        linkId: expect.any(String),
        parentRelations: [
          { parentId: 'VIKTOR', relation: 'birth' },
          { parentId: 'IRINA', relation: 'birth' },
        ],
        parents: [{ id: 'VIKTOR' }, { id: 'IRINA' }],
        siblings: [{ id: 'AGNIA' }, { id: 'ALEXANDRA' }],
        facts: [{ type: 'MARR', date: '1990' }],
      });
      expect(childFamily).not.toHaveProperty('children');
      expect(childFamily).not.toHaveProperty('spouses');
      const partnerFamily: PersonFamilyView | undefined = result.families.find((family) => family.id === 'OWN');
      expect(partnerFamily).toMatchObject({
        personRole: 'partner',
        spouses: [{ id: 'ANNA' }],
        children: [],
        facts: [{ type: 'MARR', date: '2021' }],
      });
      expect(partnerFamily).not.toHaveProperty('parents');
      expect(partnerFamily).not.toHaveProperty('siblings');
      expect(JSON.stringify(childFamily)).not.toContain('"id":"BORIS"');
      expect(JSON.stringify(partnerFamily)).not.toContain('"id":"BORIS"');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('add_person lets the server generate the id and validates the payload', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service);
      await expect(
        backend.invoke('add_person', {
          id: '@HACK@',
          names: [{ givenName: 'Elena', surname: 'Smirnova' }],
          sex: 'F',
        }),
      ).rejects.toThrow('Invalid arguments for add_person');
      expect(fixture.repo.getPerson('@HACK@')).toBeUndefined();
      const result = (await backend.invoke('add_person', {
        names: [{ givenName: 'Elena', patronymic: 'Ivanovna', surname: 'Smirnova' }],
        sex: 'F',
      })) as { ok: boolean; id: string; person: { id: string; name: string; names: Array<{ id: string }> } };
      expect(result.ok).toBe(true);
      expect(result.id).not.toBe('@HACK@');
      expect(result.person).toMatchObject({ id: result.id, name: 'Elena Ivanovna Smirnova' });
      expect(result.person.names).toEqual([
        expect.objectContaining({ givenName: 'Elena', patronymic: 'Ivanovna', surname: 'Smirnova' }),
      ]);
      expect(typeof result.person.names[0]?.id).toBe('string');
      const stored = fixture.repo.getPerson(result.id);
      expect(stored?.sex).toBe('F');
      expect(stored?.names[0]?.givenName).toBe('Elena');
      expect(typeof stored?.names[0]?.id).toBe('string');
      expect(fixture.service.undo().canUndo).toBe(false);

      await expect(backend.invoke('add_person', { names: [{ givenName: 'Bad' }], sex: 'male' })).rejects.toThrow(
        'Invalid arguments for add_person (sex)',
      );
      const nameless = (await backend.invoke('add_person', { names: [], sex: 'M' })) as {
        ok: boolean;
        id: string;
        person: { name: string };
      };
      expect(nameless.ok).toBe(true);
      expect(nameless.person.name).toBe('Unnamed person');
      expect(nameless.person.name).not.toBe(nameless.id);
      expect(fixture.repo.getPerson(nameless.id)?.names).toEqual([]);
      const blankName = (await backend.invoke('add_person', { names: [{ givenName: '  ' }], sex: 'M' })) as {
        ok: boolean;
        id: string;
      };
      expect(blankName.ok).toBe(true);
      expect(fixture.repo.getPerson(blankName.id)?.names).toEqual([]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_person edits names, removes names by id and validates changes', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
        sex: 'M',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      });
      const backend = new AgentToolBackend(fixture.service);

      const renamed = (await backend.invoke('update_person', {
        personId: 'P1',
        names: [{ id: 'N1', surname: 'Sidorov' }],
      })) as { ok: boolean; person: { name: string } };
      expect(renamed.person.name).toBe('Ivan Sidorov');
      const stored = fixture.repo.getPerson('P1')!;
      expect(stored.names).toEqual([{ id: 'N1', givenName: 'Ivan', surname: 'Sidorov' }]);
      expect(stored.facts).toHaveLength(1);

      await backend.invoke('update_person', {
        personId: 'P1',
        addNames: [{ type: 'aka', givenName: 'Vanya' }],
      });
      let withAlias = fixture.repo.getPerson('P1')!;
      expect(withAlias.names).toHaveLength(2);
      expect(withAlias.names.find((name) => name.id === 'N1')).toMatchObject({ surname: 'Sidorov' });
      const alias = withAlias.names.find((name) => name.type === 'aka');
      expect(alias).toMatchObject({ givenName: 'Vanya' });

      await backend.invoke('update_person', {
        personId: 'P1',
        names: [{ id: 'N1', surname: '' }],
      });
      expect(fixture.repo.getPerson('P1')?.names.find((name) => name.id === 'N1')?.surname).toBeUndefined();

      // Delete one name by id; other names stay untouched.
      await backend.invoke('update_person', { personId: 'P1', removeNameIds: [alias!.id] });
      expect(fixture.repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N1']);

      // Removing the last name leaves a valid nameless person.
      await backend.invoke('update_person', { personId: 'P1', removeNameIds: ['N1'] });
      expect(fixture.repo.getPerson('P1')?.names).toEqual([]);

      const added = (await backend.invoke('update_person', {
        personId: 'P1',
        addNames: [{ type: 'birth', givenName: 'Ivan', surname: 'New' }],
      })) as { person: { name: string } };
      expect(added.person.name).toBe('Ivan New');
      withAlias = fixture.repo.getPerson('P1')!;
      expect(withAlias.names).toHaveLength(1);
      expect(withAlias.names[0]).toMatchObject({ givenName: 'Ivan', surname: 'New' });
      const newNameId = withAlias.names[0]!.id;
      expect(newNameId).not.toBe('N1');

      await expect(backend.invoke('update_person', { personId: 'P1', removeNameIds: ['missing'] })).rejects.toThrow(
        'Unknown name id "missing"',
      );
      await expect(
        backend.invoke('update_person', { personId: 'P1', removeNameIds: [newNameId, newNameId] }),
      ).rejects.toThrow(`Duplicate name id in removeNameIds: ${newNameId}`);
      await expect(
        backend.invoke('update_person', {
          personId: 'P1',
          names: [{ id: newNameId, givenName: 'Changed' }],
          removeNameIds: [newNameId],
        }),
      ).rejects.toThrow('cannot be edited and removed');

      // Replacing a name in one call is allowed.
      await backend.invoke('update_person', {
        personId: 'P1',
        addNames: [{ type: 'birth', givenName: 'Ivan', surname: 'New' }],
        removeNameIds: [newNameId],
      });
      withAlias = fixture.repo.getPerson('P1')!;
      expect(withAlias.names).toHaveLength(1);
      expect(withAlias.names[0]).toMatchObject({ givenName: 'Ivan', surname: 'New' });
      expect(withAlias.names[0]?.id).not.toBe(newNameId);

      await expect(backend.invoke('update_person', { personId: 'P1', sex: 'male' })).rejects.toThrow(
        'Invalid arguments for update_person (sex)',
      );
      expect(fixture.repo.getPerson('P1')?.sex).toBe('M');

      await expect(
        backend.invoke('update_person', { personId: 'P1', names: [{ id: 'missing', givenName: 'X' }] }),
      ).rejects.toThrow('Unknown name id "missing"');
      await expect(
        backend.invoke('update_person', { personId: 'P1', names: [{ givenName: 'Missing' }] }),
      ).rejects.toThrow('Invalid arguments for update_person (names.0.id)');
      await expect(
        backend.invoke('update_person', { personId: 'P1', addNames: [{ surname: 'Untyped' }] }),
      ).rejects.toThrow('Invalid arguments for update_person (addNames.0.type)');
      await expect(backend.invoke('update_person', { personId: 'P1' })).rejects.toThrow(
        'requires "sex", "names" or "removeNameIds"',
      );
      await expect(backend.invoke('update_person', { personId: 'missing', sex: 'F' })).rejects.toThrow(
        'Person not found: missing',
      );

      // A GEDCOM person without names can still receive a sex-only edit.
      fixture.repo.insertPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      const sexOnly = (await backend.invoke('update_person', { personId: 'P2', sex: 'F' })) as {
        ok: boolean;
        person: { sex: string };
      };
      expect(sexOnly.ok).toBe(true);
      expect(sexOnly.person.sex).toBe('F');
      expect(fixture.repo.getPerson('P2')).toMatchObject({ sex: 'F', names: [] });

      // Unknown fields (such as raw facts) are rejected instead of silently
      // dropped; the stored fact stays intact.
      await expect(
        backend.invoke('update_person', {
          personId: 'P1',
          sex: 'F',
          facts: [{ id: 'F1', personId: 'P1', type: 'NOT_A_TYPE' }],
        }),
      ).rejects.toThrow('Invalid arguments for update_person');
      expect(fixture.repo.getPerson('P1')).toMatchObject({
        sex: 'M',
        facts: [{ id: 'F1', type: 'BIRT' }],
      });
      expect(fixture.service.undo().canUndo).toBe(true);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('moves a patronymic mis-filed into nameSuffix when creating a person', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service);
      const created = (await backend.invoke('add_person', {
        names: [{ givenName: 'Олег', surname: 'Кузнецов', nameSuffix: 'Николаевич' }],
        sex: 'M',
      })) as { id: string };
      expect(fixture.repo.getPerson(created.id)?.names).toEqual([
        {
          id: expect.any(String),
          givenName: 'Олег',
          patronymic: 'Николаевич',
          surname: 'Кузнецов',
        },
      ]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_person clears a mis-filed duplicate field when the correct field is set', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [
          {
            id: 'N1',
            givenName: 'Сергей',
            surname: 'Кузнецов',
            nameSuffix: 'Олегович',
            nickname: 'Олегович',
          },
        ],
        sex: 'M',
        facts: [],
      });
      const backend = new AgentToolBackend(fixture.service);
      await backend.invoke('update_person', {
        personId: 'P1',
        names: [{ id: 'N1', patronymic: 'Олегович' }],
      });
      expect(fixture.repo.getPerson('P1')?.names).toEqual([
        {
          id: 'N1',
          givenName: 'Сергей',
          patronymic: 'Олегович',
          surname: 'Кузнецов',
        },
      ]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_person returns each name with its id and type, including an added maiden name', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Мария', patronymic: 'Андреевна', surname: 'Орлова' }],
        sex: 'F',
        facts: [],
      });
      const backend = new AgentToolBackend(fixture.service);
      const updated = (await backend.invoke('update_person', {
        personId: 'P1',
        addNames: [{ type: 'maiden', givenName: 'Мария', patronymic: 'Андреевна', surname: 'Белова' }],
      })) as {
        ok: boolean;
        person: {
          name: string;
          names: Array<{ id: string; type?: string; givenName?: string; surname?: string; patronymic?: string }>;
        };
      };
      expect(updated.ok).toBe(true);
      expect(updated.person.name).toBe('Мария Андреевна Орлова');
      expect(updated.person.names).toHaveLength(2);
      expect(updated.person.names[0]).toMatchObject({
        id: 'N1',
        givenName: 'Мария',
        patronymic: 'Андреевна',
        surname: 'Орлова',
      });
      expect(updated.person.names[0]?.type).toBeUndefined();
      expect(updated.person.names[1]).toMatchObject({
        type: 'maiden',
        givenName: 'Мария',
        patronymic: 'Андреевна',
        surname: 'Белова',
      });
      expect(updated.person.names[1]?.id).toBeTypeOf('string');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('add_relative creates new relatives for child, spouse, parent and sibling', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson({ id: 'A', names: [{ id: 'NA', givenName: 'Anchor' }], sex: 'U', facts: [] });
      const backend = new AgentToolBackend(fixture.service);
      const add = async (relation: string, givenName: string, sex: string) =>
        (await backend.invoke('add_relative', {
          relation,
          anchorId: 'A',
          person: { names: [{ givenName }], sex },
        })) as { ok: boolean; anchorId: string; relation: string; personId: string; familyId?: string };

      const spouse = await add('spouse', 'Spouse', 'F');
      expect(spouse).toMatchObject({ ok: true, anchorId: 'A', relation: 'spouse' });
      expect(fixture.repo.getFamily(spouse.familyId!)?.partners).toHaveLength(2);
      expect(fixture.repo.getFamily(spouse.familyId!)?.partners).toEqual(
        expect.arrayContaining(['A', spouse.personId]),
      );

      const child = await add('child', 'Child', 'U');
      expect(child).toMatchObject({ anchorId: 'A', relation: 'child' });
      expect(fixture.repo.getFamily(child.familyId!)?.children).toEqual([child.personId]);

      const parent = await add('parent', 'Parent', 'M');
      expect(parent).toMatchObject({ anchorId: 'A', relation: 'parent' });
      const parentFamily = fixture.repo.getFamily(parent.familyId!)!;
      expect(parentFamily.partners).toEqual([parent.personId]);
      expect(parentFamily.children).toEqual(['A']);

      const sibling = await add('sibling', 'Sibling', 'U');
      expect(sibling).toMatchObject({ anchorId: 'A', relation: 'sibling' });
      expect(fixture.repo.getFamily(sibling.familyId!)?.children).toEqual(['A', sibling.personId]);
      expect(fixture.repo.getPerson(spouse.personId)?.names[0]?.id).toBeTypeOf('string');

      await expect(backend.invoke('add_relative', { relation: 'child', anchorId: 'A' })).rejects.toThrow(
        'exactly one of "person"',
      );
      await expect(
        backend.invoke('add_relative', {
          relation: 'child',
          anchorId: 'A',
          person: { names: [{ givenName: 'Both' }], sex: 'U' },
          relativeId: 'A',
        }),
      ).rejects.toThrow('exactly one of "person"');
      await expect(
        backend.invoke('add_relative', {
          relation: 'child',
          anchorId: 'missing',
          person: { names: [{ givenName: 'X' }], sex: 'U' },
        }),
      ).rejects.toThrow('Cannot add a relative: person missing does not exist');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('add_relative links existing people and honors an explicit family', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      for (const id of ['A', 'B', 'B2', 'C']) {
        repo.insertPerson({ id, names: [{ id: `N${id}`, givenName: id }], sex: 'U', facts: [] });
      }
      const backend = new AgentToolBackend(service);

      const spouse = (await backend.invoke('add_relative', {
        relation: 'spouse',
        anchorId: 'A',
        relativeId: 'B',
      })) as {
        ok: boolean;
        anchorId: string;
        relation: string;
        relativeId: string;
        familyId: string;
        person: { name: string };
      };
      expect(spouse).toMatchObject({
        ok: true,
        anchorId: 'A',
        relation: 'spouse',
        relativeId: 'B',
        person: { name: 'B' },
      });
      expect(repo.getFamily(spouse.familyId)?.partners).toEqual(['A', 'B']);

      const child = (await backend.invoke('add_relative', {
        relation: 'child',
        anchorId: 'A',
        relativeId: 'C',
      })) as { anchorId: string; relation: string; familyId: string };
      expect(child.familyId).toBe(spouse.familyId);
      expect(child).toMatchObject({ anchorId: 'A', relation: 'child' });
      expect(repo.getFamily(spouse.familyId)?.children).toEqual(['C']);

      await expect(
        backend.invoke('add_relative', { relation: 'child', anchorId: 'A', relativeId: 'C' }),
      ).rejects.toThrow('already a child in family');
      await expect(
        backend.invoke('add_relative', { relation: 'child', anchorId: 'A', relativeId: 'missing' }),
      ).rejects.toThrow('Cannot link a relative: person missing does not exist');
      await expect(
        backend.invoke('add_relative', { relation: 'spouse', anchorId: 'A', relativeId: 'A' }),
      ).rejects.toThrow('as their own spouse');

      // A second union for A; the child can be directed to it by familyId.
      const secondSpouse = (await backend.invoke('add_relative', {
        relation: 'spouse',
        anchorId: 'A',
        relativeId: 'B2',
      })) as { familyId: string };
      expect(secondSpouse.familyId).not.toBe(spouse.familyId);
      const secondChild = await backend.invoke('add_relative', {
        relation: 'child',
        anchorId: 'A',
        relativeId: 'C',
        familyId: secondSpouse.familyId,
      });
      expect(secondChild).toMatchObject({
        ok: true,
        anchorId: 'A',
        relation: 'child',
        familyId: secondSpouse.familyId,
      });
      expect(repo.getFamily(secondSpouse.familyId)?.children).toEqual(['C']);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('get_family returns named members, child relations and family facts', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      for (const [id, name, sex] of [
        ['P1', 'Ivan', 'M'],
        ['P2', 'Maria', 'F'],
        ['P3', 'Peter', 'M'],
        ['P4', 'Anna', 'F'],
      ] as const) {
        repo.insertPerson({ id, names: [{ id: `N${id}`, givenName: name }], sex, facts: [] });
      }
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['P3', 'P4'],
        partnerLinks: [
          { id: 'PL1', personId: 'P1' },
          { id: 'PL2', personId: 'P2' },
        ],
        childLinks: [
          { id: 'CL1', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'step' },
          { id: 'CL4', childId: 'P4' },
        ],
      });
      service.addFact({
        id: 'FM1',
        familyId: 'F1',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1910, month: 'MAY', day: 3 } },
      });
      const backend = new AgentToolBackend(service);
      const result = (await backend.invoke('get_family', { familyId: 'F1' })) as { family: FamilyView };
      const partners: PartnerSummary[] = result.family.partners;
      expect(partners).toEqual([
        { id: 'P1', name: 'Ivan', sex: 'M', linkId: 'PL1' },
        { id: 'P2', name: 'Maria', sex: 'F', linkId: 'PL2' },
      ]);
      const peter: ChildSummary | undefined = result.family.children.find((child) => child.id === 'P3');
      const peterRelations: ParentRelationView[] = [
        { parentId: 'P1', relation: 'birth' },
        { parentId: 'P2', relation: 'step' },
      ];
      expect(peter).toMatchObject({
        id: 'P3',
        name: 'Peter',
        linkId: 'CL1',
        parentRelations: peterRelations,
      });
      expect(peter).not.toHaveProperty('parent1Relation');
      expect(peter).not.toHaveProperty('parent2Relation');
      const anna: ChildSummary | undefined = result.family.children.find((child) => child.id === 'P4');
      expect(anna).toMatchObject({
        id: 'P4',
        name: 'Anna',
        linkId: 'CL4',
        parentRelations: [{ parentId: 'P1' }, { parentId: 'P2' }],
      });
      expect(anna?.parentRelations?.[0]).not.toHaveProperty('relation');
      expect(result.family.facts[0]).toMatchObject({ type: 'MARR', date: '3 MAY 1910' });

      await expect(backend.invoke('get_family', { familyId: 'missing' })).rejects.toThrow('Family not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_family removes members, updates child relations by parent id and validates input', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      for (const [id, name, sex] of [
        ['P1', 'Ivan', 'M'],
        ['P2', 'Maria', 'F'],
        ['P3', 'Peter', 'M'],
        ['P4', 'Anna', 'F'],
        ['P5', 'Nina', 'F'],
      ] as const) {
        service.addPerson({ id, names: [{ id: `N${id}`, givenName: name }], sex, facts: [] });
      }
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['P3', 'P4'],
        partnerLinks: [
          { id: 'PL1', personId: 'P1' },
          { id: 'PL2', personId: 'P2' },
        ],
        childLinks: [
          { id: 'CL3', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'step' },
          { id: 'CL4', childId: 'P4', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      });
      service.addFamily({
        id: 'F2',
        partners: [],
        children: ['P5'],
        childLinks: [{ id: 'CL5', childId: 'P5', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const backend = new AgentToolBackend(service);

      const updated = (await backend.invoke('update_family', {
        familyId: 'F1',
        removePartners: [{ personId: 'P2', linkId: 'PL2' }],
        removeChildren: [{ childId: 'P4', linkId: 'CL4' }],
        childRelations: [{ childId: 'P3', parentId: 'P1', relation: 'adopted' }],
      })) as {
        ok: boolean;
        family: FamilyView;
      };
      expect(updated.ok).toBe(true);
      expect(updated.family.partners.map((person) => person.id)).toEqual(['P1']);
      expect(updated.family.children).toHaveLength(1);
      expect(updated.family.children[0]).toMatchObject({
        id: 'P3',
        parentRelations: [{ parentId: 'P1', relation: 'adopted' }],
      });
      expect(updated.family.children[0]).not.toHaveProperty('parent1Relation');
      expect(updated.family.children[0]).not.toHaveProperty('parent2Relation');

      const stored = repo.getFamily('F1')!;
      expect(stored.partners).toEqual(['P1']);
      expect(stored.partnerLinks?.map((link) => link.personId)).toEqual(['P1']);
      expect(stored.children).toEqual(['P3']);
      expect(stored.childLinks).toEqual([
        expect.objectContaining({ id: 'CL3', childId: 'P3', parent1Relation: 'adopted' }),
      ]);
      expect(stored.childLinks?.[0]?.parent2Relation).toBeUndefined();

      service.undo();
      const restored = repo.getFamily('F1')!;
      expect(restored.partners).toEqual(['P1', 'P2']);
      expect(restored.children).toEqual(expect.arrayContaining(['P3', 'P4']));
      expect(restored.childLinks?.find((link) => link.childId === 'P3')).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'step',
      });

      // Removing the first partner whose old relation equals the requested
      // relation for the surviving partner must still keep the explicit edit.
      const remapped = (await backend.invoke('update_family', {
        familyId: 'F1',
        removePartners: [{ personId: 'P1', linkId: 'PL1' }],
        childRelations: [{ childId: 'P3', parentId: 'P2', relation: 'birth' }],
      })) as {
        family: FamilyView;
      };
      expect(remapped.family.partners.map((person) => person.id)).toEqual(['P2']);
      const remappedChild = remapped.family.children.find((child) => child.id === 'P3');
      expect(remappedChild).toMatchObject({ id: 'P3', parentRelations: [{ parentId: 'P2', relation: 'birth' }] });
      expect(remappedChild?.parentRelations).toHaveLength(1);
      const remappedStored = repo.getFamily('F1')!;
      expect(remappedStored.childLinks?.find((link) => link.childId === 'P3')).toMatchObject({
        parent1Relation: 'birth',
      });
      expect(remappedStored.childLinks?.find((link) => link.childId === 'P3')?.parent2Relation).toBeUndefined();
      service.undo();

      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removePartners: [{ personId: 'P2', linkId: 'PL2' }],
          childRelations: [{ childId: 'P3', parentId: 'P2', relation: 'adopted' }],
        }),
      ).rejects.toThrow('relation to removed partner P2 cannot be updated in the same call');

      await expect(backend.invoke('update_family', { familyId: 'F1' })).rejects.toThrow(
        'requires "removePartners", "removeChildren" or "childRelations"',
      );
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removePartners: [{ personId: 'unknown', linkId: 'PLX' }],
        }),
      ).rejects.toThrow('Person unknown is not a partner in family F1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removePartners: [
            { personId: 'P1', linkId: 'PL1' },
            { personId: 'P1', linkId: 'PL1' },
          ],
        }),
      ).rejects.toThrow('Duplicate person id in removePartners: P1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removeChildren: [{ childId: 'P1', linkId: 'CL1' }],
        }),
      ).rejects.toThrow('Person P1 is not a child in family F1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          childRelations: [{ childId: 'P1', parentId: 'P1', relation: 'birth' }],
        }),
      ).rejects.toThrow('Person P1 is not a child in family F1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          childRelations: [{ childId: 'P3', parentId: 'P5', relation: 'birth' }],
        }),
      ).rejects.toThrow('Person P5 is not a partner in family F1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          childRelations: [
            { childId: 'P3', parentId: 'P1', relation: 'adopted' },
            { childId: 'P3', parentId: 'P1', relation: 'step' },
          ],
        }),
      ).rejects.toThrow('Duplicate child relation for child P3 and parent P1');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          childRelations: [{ childId: 'P3', parentId: 'P1', relation: 'unknown' }],
        }),
      ).rejects.toThrow('Invalid arguments for update_family (childRelations.0.relation)');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removeChildren: [{ childId: 'P3', linkId: 'CL3' }],
          childRelations: [{ childId: 'P3', parentId: 'P1', relation: 'adopted' }],
        }),
      ).rejects.toThrow('cannot be updated and removed');
      await expect(
        backend.invoke('update_family', {
          familyId: 'F2',
          removeChildren: [{ childId: 'P5', linkId: 'CL5' }],
        }),
      ).rejects.toThrow('cannot leave a family with no partners or children');
      await expect(
        backend.invoke('update_family', {
          familyId: 'missing',
          removePartners: [{ personId: 'P1', linkId: 'PL1' }],
        }),
      ).rejects.toThrow('Family not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_family rejects a stale membership linkId instead of deleting its replacement', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      for (const [id, name, sex] of [
        ['P1', 'Ivan', 'M'],
        ['P3', 'Peter', 'M'],
      ] as const) {
        service.addPerson({ id, names: [{ id: `N${id}`, givenName: name }], sex, facts: [] });
      }
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: ['P3'],
        partnerLinks: [{ id: 'PL1', personId: 'P1' }],
        childLinks: [{ id: 'CL3', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const backend = new AgentToolBackend(service);

      const before = (await backend.invoke('get_family', { familyId: 'F1' })) as {
        family: { children: Array<{ id: string; linkId?: string }> };
      };
      expect(before.family.children[0]?.linkId).toBe('CL3');

      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'P3', linkId: 'CL3' }] });
      service.linkRelative('child', 'P1', 'P3', { kind: 'family', familyId: 'F1' });
      const replacement = service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'P3');
      expect(replacement?.id).toBeDefined();
      expect(replacement?.id).not.toBe('CL3');

      await expect(
        backend.invoke('update_family', {
          familyId: 'F1',
          removeChildren: [{ childId: 'P3', linkId: 'CL3' }],
        }),
      ).rejects.toThrow('Child link for P3 in family F1 changed; read get_family again');
      expect(service.getFamily('F1')?.children).toContain('P3');
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'P3')?.id).toBe(replacement?.id);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('validates tool arguments, removes retired tools and rejects unknown tools', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service);
      await expect(backend.invoke('nope', {})).rejects.toThrow('Unknown tool: nope');
      await expect(backend.invoke('sources_add', { title: 'x' })).rejects.toThrow('Unknown tool: sources_add');
      await expect(backend.invoke('notes_write', { text: 'x', targetType: 'person', targetId: 'P1' })).rejects.toThrow(
        'Unknown tool: notes_write',
      );
      await expect(backend.invoke('places_query', {})).rejects.toThrow('Unknown tool: places_query');
      await expect(backend.invoke('query_persons', { limit: 0 })).rejects.toThrow(
        'Invalid arguments for query_persons',
      );
      await expect(backend.invoke('query_persons', { limit: 101 })).rejects.toThrow(
        'Invalid arguments for query_persons',
      );
      await expect(backend.invoke('query_persons', { limit: 1.5 })).rejects.toThrow(
        'Invalid arguments for query_persons',
      );
      await expect(backend.invoke('query_persons', { sex: 'male' })).rejects.toThrow(
        'Invalid arguments for query_persons',
      );
      await expect(backend.invoke('facts_add', {})).rejects.toThrow('Unknown tool: facts_add');
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
