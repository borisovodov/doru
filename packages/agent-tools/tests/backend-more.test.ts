import { describe, expect, it } from 'vitest';
import { TreeMcpBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

describe('TreeMcpBackend facts and places', () => {
  it('fact_add captures dates and resolves or creates places in one undo step', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [{ id: 'N1', givenName: 'Ivan' }], sex: 'M', facts: [] });
      repo.insertPlace({ id: 'PL1', place: 'Tula' });
      const backend = new TreeMcpBackend(service);

      const first = (await backend.invoke('fact_add', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        date: 'ABT 1923',
        place: '  tula  ',
        value: 'village',
        agency: 'Parish',
        cause: 'birth',
      })) as { ok: boolean; fact: { id: string; type: string; date?: string; place?: string; value?: string } };
      expect(first.ok).toBe(true);
      expect(first.fact).toMatchObject({
        type: 'BIRT',
        date: 'ABT 1923',
        place: 'Tula',
        value: 'village',
      });
      const stored = repo.getFact(first.fact.id)!;
      expect(stored).toMatchObject({
        personId: 'P1',
        type: 'BIRT',
        placeId: 'PL1',
        value: 'village',
        agency: 'Parish',
        cause: 'birth',
      });
      expect(stored.date).toMatchObject({
        kind: 'about',
        component: { year: 1923 },
      });
      expect(repo.listPlaces()).toHaveLength(1);

      const second = (await backend.invoke('fact_add', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'DEAT',
        date: 'BET 1940 AND 1945',
        place: 'New Town',
      })) as { ok: boolean; fact: { id: string; date?: string; place?: string } };
      expect(second.fact).toMatchObject({ date: 'BET 1940 AND 1945', place: 'New Town' });
      expect(repo.listPlaces()).toHaveLength(2);
      const createdPlace = repo.listPlaces().find((place) => place.place === 'New Town');
      expect(createdPlace).toBeDefined();
      expect(repo.getFact(second.fact.id)?.placeId).toBe(createdPlace?.id);

      // The fact and the newly created place are one undo step.
      service.undo();
      expect(repo.getFact(second.fact.id)).toBeUndefined();
      expect(repo.listPlaces()).toHaveLength(1);

      // A family fact can be added and negated events are preserved.
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      const marriage = (await backend.invoke('fact_add', {
        ownerType: 'family',
        ownerId: 'F1',
        type: 'MARR',
        date: '12 MAR 1890',
      })) as { fact: { id: string; date?: string } };
      expect(marriage.fact.date).toBe('12 MAR 1890');
      expect(repo.getFact(marriage.fact.id)).toMatchObject({ familyId: 'F1', type: 'MARR' });

      await expect(
        backend.invoke('fact_add', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'BIRT',
          date: 'sometime in spring',
        }),
      ).rejects.toThrow('Invalid date');
      await expect(
        backend.invoke('fact_add', { ownerType: 'person', ownerId: 'P1', type: 'NOT_A_TAG' }),
      ).rejects.toThrow('fact type NOT_A_TAG is not valid for person facts');
      await expect(
        backend.invoke('fact_add', { ownerType: 'person', ownerId: 'missing', type: 'BIRT' }),
      ).rejects.toThrow('Person not found: missing');
      await expect(
        backend.invoke('fact_add', { ownerType: 'family', ownerId: 'missing', type: 'MARR' }),
      ).rejects.toThrow('Family not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('fact_add parses the accepted date text forms', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(service);
      const cases: Array<[string, string]> = [
        ['1890', '1890'],
        ['1890-05-06', '6 MAY 1890'],
        ['12.03.1890', '12 MAR 1890'],
        ['MAR 1890', 'MAR 1890'],
        ['12 MAR 1890', '12 MAR 1890'],
        ['около 1923', 'ABT 1923'],
        ['до 1850', 'BEF 1850'],
        ['после 1850', 'AFT 1850'],
        ['~1900', 'ABT 1900'],
        ['EST 1890', 'EST 1890'],
        ['CAL 1890', 'CAL 1890'],
        ['BET 1890 AND 1900', 'BET 1890 AND 1900'],
        ['FROM 1890 TO 1900', 'FROM 1890 TO 1900'],
        ['TO 1900', 'TO 1900'],
        ['12 марта 1890', '12 MAR 1890'],
      ];
      for (const [input, expected] of cases) {
        const result = (await backend.invoke('fact_add', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'CENS',
          date: input,
        })) as { fact: { id: string; date?: string } };
        expect(result.fact.date).toBe(expected);
      }
      await expect(
        backend.invoke('fact_add', { ownerType: 'person', ownerId: 'P1', type: 'CENS', date: '1890-13' }),
      ).rejects.toThrow('invalid month 13');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('fact_update patches fields, clears nullable values and rejects invalid types', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertPlace({ id: 'PL1', place: 'Tula' });
      service.addFact({
        id: 'FACT1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact', component: { year: 1900 } },
        placeId: 'PL1',
        value: 'old',
      });
      const backend = new TreeMcpBackend(service);

      const updated = (await backend.invoke('fact_update', {
        factId: 'FACT1',
        date: '1899-05-06',
        place: 'Moscow',
        value: 'new',
        agency: 'Archive',
      })) as { ok: boolean; fact: { id: string; date?: string; place?: string; value?: string; agency?: string } };
      expect(updated.fact).toMatchObject({
        id: 'FACT1',
        date: '6 MAY 1899',
        place: 'Moscow',
        value: 'new',
        agency: 'Archive',
      });
      const stored = repo.getFact('FACT1')!;
      expect(stored.date).toMatchObject({ kind: 'exact', component: { year: 1899, month: 'MAY', day: 6 } });
      expect(stored.placeId).not.toBe('PL1');
      expect(repo.listPlaces()).toHaveLength(2);

      await backend.invoke('fact_update', { factId: 'FACT1', date: null, place: null, value: '' });
      const cleared = repo.getFact('FACT1')!;
      expect(cleared.date).toBeUndefined();
      expect(cleared.placeId).toBeUndefined();
      expect(cleared.value).toBeUndefined();
      expect(cleared.agency).toBe('Archive');

      await backend.invoke('fact_update', { factId: 'FACT1', type: 'DEAT', negation: true });
      expect(repo.getFact('FACT1')).toMatchObject({ type: 'DEAT', negation: true });
      await backend.invoke('fact_update', { factId: 'FACT1', negation: false });
      expect(repo.getFact('FACT1')?.negation).toBeUndefined();
      await expect(backend.invoke('fact_update', { factId: 'FACT1', type: 'MARR' })).rejects.toThrow(
        'fact type MARR is not valid for person facts',
      );
      // A failed type change keeps the current DEAT claim.
      expect(repo.getFact('FACT1')).toMatchObject({ type: 'DEAT' });
      expect(repo.getFact('FACT1')?.negation).toBeUndefined();

      await expect(backend.invoke('fact_update', { factId: 'missing', value: 'x' })).rejects.toThrow(
        'Fact not found: missing',
      );
      await expect(backend.invoke('fact_update', { factId: 'FACT1', date: 'not a date' })).rejects.toThrow(
        'Invalid date',
      );
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('fact_delete removes a fact and leaves undo to the service', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'Tula' });
      service.addFact({ id: 'FACT1', personId: 'P1', type: 'BIRT', placeId: 'PL1' });
      service.addNote({ id: 'NOTE1', text: 'evidence', targetType: 'fact', targetId: 'FACT1' });
      const backend = new TreeMcpBackend(service);

      expect(await backend.invoke('fact_delete', { factId: 'FACT1' })).toEqual({ ok: true, id: 'FACT1' });
      expect(repo.getFact('FACT1')).toBeUndefined();
      expect(repo.listNotesFor('fact', 'FACT1')).toEqual([]);

      service.undo();
      expect(repo.getFact('FACT1')).toBeDefined();
      expect(repo.listNotesFor('fact', 'FACT1').map((note) => note.id)).toEqual(['NOTE1']);

      await expect(backend.invoke('fact_delete', { factId: 'missing' })).rejects.toThrow('Fact not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('places_query searches stored place names with a limit', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPlace({ id: 'PL1', place: 'Tula' });
      repo.insertPlace({ id: 'PL2', place: 'Tula Province' });
      repo.insertPlace({ id: 'PL3', place: 'Moscow' });
      const backend = new TreeMcpBackend(service);

      expect(await backend.invoke('places_query', { query: 'tul' })).toEqual({
        items: [
          { id: 'PL1', name: 'Tula' },
          { id: 'PL2', name: 'Tula Province' },
        ],
        hasMore: false,
      });
      expect(await backend.invoke('places_query', { query: 'tula prov' })).toEqual({
        items: [{ id: 'PL2', name: 'Tula Province' }],
        hasMore: false,
      });
      expect(await backend.invoke('places_query', { limit: 1 })).toEqual({
        items: [{ id: 'PL1', name: 'Tula' }],
        hasMore: true,
      });
      expect(await backend.invoke('places_query', { query: 'nowhere' })).toEqual({ items: [], hasMore: false });
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});

describe('TreeMcpBackend sources and notes', () => {
  it('sources_add stores bibliographic fields and citation details on existing targets only', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(service);

      const result = (await backend.invoke('sources_add', {
        title: ' 1897 census ',
        author: 'Regional archive',
        publication: 'Tula, 1897',
        targetType: 'person',
        targetId: 'P1',
        page: 'f. 12',
        text: 'entry 14',
        quality: 2,
      })) as { ok: boolean; id: string; citationId?: string };
      expect(result.ok).toBe(true);
      expect(result.citationId).toBeTypeOf('string');
      expect(repo.getSource(result.id)).toMatchObject({
        title: '1897 census',
        author: 'Regional archive',
        publication: 'Tula, 1897',
      });
      expect(repo.listCitationRecordsFor('person', 'P1')).toEqual([
        expect.objectContaining({
          id: result.citationId,
          sourceId: result.id,
          page: 'f. 12',
          text: 'entry 14',
          quality: 2,
        }),
      ]);

      const plain = (await backend.invoke('sources_add', { title: 'Book' })) as {
        ok: boolean;
        id: string;
        citationId?: string;
      };
      expect(plain.citationId).toBeUndefined();
      expect(repo.getSource(plain.id)).toMatchObject({ title: 'Book' });

      await expect(backend.invoke('sources_add', { title: 'X', targetType: 'person' })).rejects.toThrow(
        'requires "targetType" and "targetId" together',
      );
      await expect(backend.invoke('sources_add', { title: 'X', targetId: 'P1' })).rejects.toThrow(
        'requires "targetType" and "targetId" together',
      );
      await expect(
        backend.invoke('sources_add', { title: 'X', targetType: 'person', targetId: 'missing' }),
      ).rejects.toThrow('Target not found: person missing');
      await expect(
        backend.invoke('sources_add', { title: 'X', targetType: 'person', targetId: 'P1', page: '1' }),
      ).resolves.toMatchObject({ ok: true });
      await expect(backend.invoke('sources_add', { title: 'X', targetType: 'task', targetId: 'T1' })).rejects.toThrow(
        'Invalid arguments for sources_add (targetType)',
      );
      await expect(backend.invoke('sources_add', { title: 'X', publication: 'p', quality: 4 })).rejects.toThrow(
        'Invalid arguments for sources_add (quality)',
      );
      expect(repo.listSources()).toHaveLength(3);
      expect(repo.listCitationRecordsFor('person', 'P1')).toHaveLength(2);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('notes_write validates its target and text', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      const backend = new TreeMcpBackend(service);

      const note = (await backend.invoke('notes_write', {
        text: '  Check the census  ',
        targetType: 'person',
        targetId: 'P1',
      })) as { ok: boolean; id: string };
      expect(note.ok).toBe(true);
      expect(repo.listNotesFor('person', 'P1')).toEqual([
        expect.objectContaining({ id: note.id, text: 'Check the census' }),
      ]);

      await expect(
        backend.invoke('notes_write', { text: 'orphan', targetType: 'person', targetId: 'missing' }),
      ).rejects.toThrow('Target not found: person missing');
      await expect(
        backend.invoke('notes_write', { text: 'bad type', targetType: 'name', targetId: 'N1' }),
      ).rejects.toThrow('Invalid arguments for notes_write (targetType)');
      await expect(backend.invoke('notes_write', { text: '  ', targetType: 'person', targetId: 'P1' })).rejects.toThrow(
        'requires a non-empty "text"',
      );
      expect(repo.listNotes()).toHaveLength(1);
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
