import { describe, expect, it } from 'vitest';
import type { DateValue, FamilyRecord, PersonRecord } from '@doru/domain';
import { namePieceValue } from '@doru/domain';
import { cleanupRepo, flatFamily, flatPerson, makeRepo } from './helpers';

const birth: DateValue = { kind: 'exact', component: { year: 1923, month: 'MAR' } };

const ivan: PersonRecord = {
  id: 'P1',
  names: [
    {
      id: 'N1',
      pieces: [
        { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
        { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
      ],
    },
  ],
  sex: 'M',
  facts: [{ id: 'B1', personId: 'P1', tag: 'BIRT', date: birth }],
};

const maria: PersonRecord = {
  id: 'P2',
  names: [
    {
      id: 'N2',
      pieces: [
        { id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Maria', position: 0 },
        { id: 'N2-SURN1', kind: 'SURN' as const, value: 'Petrova', position: 1 },
      ],
    },
  ],
  sex: 'F',
  facts: [],
};

describe('SqliteTreeRepository', () => {
  it('stores one repository on the source and no link or call-number tables', () => {
    const fixture = makeRepo();
    try {
      const tables = fixture.store.db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('title', 'source_repository', 'call_number')",
        )
        .all() as Array<{ name: string }>;
      expect(tables).toEqual([]);
      const sourceColumns = fixture.store.db.prepare("PRAGMA table_info('source')").all() as Array<{ name: string }>;
      const names = sourceColumns.map((column) => column.name);
      expect(names).toContain('repository_id');
      expect(names).not.toContain('title_id');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates and clears the source repository', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertRepository({ id: 'R1', name: 'Archive' });
      repo.insertRepository({ id: 'R2', name: 'Library' });
      repo.insertSource({ id: 'S1', title: 'Book', repositoryId: 'R1' });

      repo.updateSource({ ...repo.getSource('S1')!, repositoryId: 'R2' });
      expect(repo.getSource('S1')?.repositoryId).toBe('R2');

      repo.updateSource({ ...repo.getSource('S1')!, repositoryId: undefined });
      expect(repo.getSource('S1')?.repositoryId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips persons including names and facts', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);

      expect(repo.countPersons()).toBe(2);
      expect(flatPerson(repo.getPerson('P1')!)).toEqual(ivan);
      expect(repo.getPerson('missing')).toBeUndefined();

      const list = repo.listPersons();
      expect(list.map((p) => p.id)).toEqual(['P1', 'P2']);

      const found = repo.listPersons({ search: 'petr' });
      expect(found.map((p) => p.id)).toEqual(['P2']);

      const males = repo.listPersons({ sex: 'M' });
      expect(males.map((p) => p.id)).toEqual(['P1']);

      const females = repo.listPersons({ sex: 'F' });
      expect(females.map((p) => p.id)).toEqual(['P2']);

      const femaleIvanovs = repo.listPersons({ search: 'ivan', sex: 'F' });
      expect(femaleIvanovs).toEqual([]);

      const maleIvanovs = repo.listPersons({ search: 'ivan', sex: 'M' });
      expect(maleIvanovs.map((p) => p.id)).toEqual(['P1']);

      const limited = repo.listPersons({ limit: 1 });
      expect(limited).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates and deletes persons', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);

      expect(repo.listAllPersons()).toHaveLength(2);

      const renamed: PersonRecord = {
        ...ivan,
        names: [
          {
            id: 'N1',
            pieces: [{ id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan Ivanovich Ivanov', position: 0 }],
          },
        ],
      };
      repo.updatePerson(renamed);
      expect(flatPerson(repo.getPerson('P1')!)).toEqual(renamed);

      expect(repo.deletePerson('P1')).toBe(true);
      expect(repo.deletePerson('P1')).toBe(false);
      expect(repo.countPersons()).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('synchronizes facts on person update by id', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);

      const death: DateValue = { kind: 'exact', component: { year: 1999 } };
      const updated: PersonRecord = {
        ...ivan,
        facts: [
          { ...ivan.facts[0]!, date: { kind: 'exact', component: { year: 1924 } } },
          { id: 'D1', personId: 'P1', tag: 'DEAT', date: death },
        ],
      };
      repo.updatePerson(updated);
      expect(flatPerson(repo.getPerson('P1')!)).toEqual(updated);

      const withoutDeath: PersonRecord = { ...updated, facts: [updated.facts[0]!] };
      repo.updatePerson(withoutDeath);
      expect(flatPerson(repo.getPerson('P1')!)).toEqual(withoutDeath);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rolls back a fact save when one family link cannot be written', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertFamily({ id: 'F1', partners: [], children: [] });
      repo.insertFamily({ id: 'F2', partners: [], children: [] });
      repo.insertFact({
        id: 'ADOP1',
        personId: 'P1',
        tag: 'ADOP',
        familyLinks: [
          { id: 'FF1', familyId: 'F1', position: 0 },
          { id: 'FF2', familyId: 'F2', position: 1 },
        ],
      });
      repo.deleteFamily('F1');

      const stale = repo.getFact('ADOP1')!;
      expect(() =>
        repo.updateFact({
          ...stale,
          value: 'changed',
          familyLinks: [
            { id: 'FF1', familyId: 'F1', position: 0 },
            { id: 'FF2', familyId: 'F2', position: 1 },
          ],
        }),
      ).toThrow(/FOREIGN KEY/);

      const restored = repo.getFact('ADOP1')!;
      expect(restored.value).toBeUndefined();
      expect(restored.familyLinks?.map((link) => link.id)).toEqual(['FF2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stores families with ordered partners and children', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);

      const child: PersonRecord = { id: 'P3', names: [], sex: 'U', facts: [] };
      repo.insertPerson(child);

      const family: FamilyRecord = { id: 'F1', partners: ['P1', 'P2'], children: ['P3'] };
      repo.insertFamily(family);

      expect(flatFamily(repo.getFamily('F1')!)).toEqual(family);
      expect(repo.listFamilies().map(flatFamily)).toEqual([family]);
      expect(repo.countFamilies()).toBe(1);

      const extended: FamilyRecord = { id: 'F1', partners: ['P1'], children: ['P3'] };
      repo.updateFamily(extended);
      expect(flatFamily(repo.getFamily('F1')!)).toEqual(extended);

      expect(repo.deleteFamily('F1')).toBe(true);
      expect(repo.listFamilies()).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps partner order across reads', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      for (const id of ['A', 'B', 'C']) {
        repo.insertPerson({ id, names: [], sex: 'U', facts: [] });
      }
      repo.insertFamily({ id: 'F1', partners: ['C', 'A', 'B'], children: [] });
      expect(repo.getFamily('F1')?.partners).toEqual(['C', 'A', 'B']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps child order across reads and updates', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      for (const id of ['A', 'B', 'C', 'D']) {
        repo.insertPerson({ id, names: [], sex: 'U', facts: [] });
      }
      repo.insertFamily({ id: 'F1', partners: ['A'], children: ['D', 'B', 'C'] });
      expect(repo.getFamily('F1')?.children).toEqual(['D', 'B', 'C']);

      repo.updateFamily({ id: 'F1', partners: ['A'], children: ['C', 'D'] });
      expect(repo.getFamily('F1')?.children).toEqual(['C', 'D']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('lists only the families a person belongs to', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      for (const id of ['A', 'B', 'C', 'D']) {
        repo.insertPerson({ id, names: [], sex: 'U', facts: [] });
      }
      repo.insertFamily({ id: 'F1', partners: ['A', 'B'], children: ['C'] });
      repo.insertFamily({ id: 'F2', partners: ['D'], children: [] });

      expect(repo.listFamiliesForPerson('A').map((family) => family.id)).toEqual(['F1']);
      expect(repo.listFamiliesForPerson('C').map((family) => family.id)).toEqual(['F1']);
      expect(repo.listFamiliesForPerson('D').map((family) => family.id)).toEqual(['F2']);
      expect(repo.listFamiliesForPerson('missing')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('searches names case-insensitively and by substring in any script', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);
      const boris: PersonRecord = {
        id: 'P3',
        names: [
          {
            id: 'N4',
            pieces: [
              { id: 'N4-GIVN0', kind: 'GIVN' as const, value: 'Борис', position: 0 },
              { id: 'N4-SURN1', kind: 'SURN' as const, value: 'Ёлкин', position: 1 },
            ],
          },
        ],
        sex: 'M',
        facts: [],
      };
      repo.insertPerson(boris);

      const greek: PersonRecord = {
        id: 'P4',
        names: [
          {
            id: 'N5',
            pieces: [{ id: 'N5-GIVN0', kind: 'GIVN' as const, value: 'ΚΟΣΜΑΣ', position: 0 }],
          },
        ],
        sex: 'M',
        facts: [],
      };
      repo.insertPerson(greek);
      expect(repo.listPersons({ search: 'ΚΟΣ' }).map((p) => p.id)).toEqual(['P4']);

      expect(repo.listPersons({ search: 'борис' }).map((p) => p.id)).toEqual(['P3']);
      expect(repo.listPersons({ search: 'БОРИС' }).map((p) => p.id)).toEqual(['P3']);
      expect(repo.listPersons({ search: 'ёлк' }).map((p) => p.id)).toEqual(['P3']);
      expect(repo.listPersons({ search: 'борис ёлкин' }).map((p) => p.id)).toEqual(['P3']);
      expect(repo.listPersons({ search: 'petr' }).map((p) => p.id)).toEqual(['P2']);
      // Terms shorter than three characters fall back to a full scan.
      expect(repo.listPersons({ search: 'бо' }).map((p) => p.id)).toEqual(['P3']);

      // Updates re-index the name: the old name stops matching.
      repo.updatePerson({
        ...boris,
        names: [
          {
            id: 'N4',
            pieces: [
              { id: 'N4-GIVN0', kind: 'GIVN' as const, value: 'Пётр', position: 0 },
              { id: 'N4-SURN1', kind: 'SURN' as const, value: 'Сидоров', position: 1 },
            ],
          },
        ],
      });
      expect(repo.listPersons({ search: 'борис' })).toEqual([]);
      expect(repo.listPersons({ search: 'сидор' }).map((p) => p.id)).toEqual(['P3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cascades family links when a person is deleted', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);
      repo.insertFamily({ id: 'F1', partners: ['P1'], children: ['P2'] });

      repo.deletePerson('P1');
      expect(flatFamily(repo.getFamily('F1')!)).toEqual({ id: 'F1', partners: [], children: ['P2'] });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cascades facts and names when a person is deleted', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);

      repo.deletePerson('P1');
      expect(repo.listFactsForPerson('P1')).toEqual([]);
      expect(repo.listPersons({ search: 'ivan' })).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('searches across multiple names of one person', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson(ivan);
      repo.insertPerson(maria);

      expect(repo.listPersons({ search: 'petr' }).map((p) => p.id)).toEqual(['P2']);
      expect(repo.listPersons({ search: 'Ivan' }).map((p) => p.id)).toEqual(['P1']);
      expect(repo.listPersons({ search: 'no-such-person' })).toEqual([]);

      const renamed: PersonRecord = {
        ...ivan,
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
            ],
          },
          {
            id: 'N3',
            pieces: [{ id: 'N3-SURN0', kind: 'SURN' as const, value: 'Sidorov', position: 0 }],
          },
        ],
      };
      repo.updatePerson(renamed);
      expect(repo.listPersons({ search: 'sidor' }).map((p) => p.id)).toEqual(['P1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('searches nickname, married and aka name pieces', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({
        id: 'P1',
        sex: 'F',
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Anna', position: 0 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Petrova', position: 1 },
              { id: 'N1-NICK2', kind: 'NICK' as const, value: 'Anya', position: 2 },
            ],
          },
          {
            id: 'N2',
            type: 'married',
            pieces: [{ id: 'N2-SURN0', kind: 'SURN' as const, value: 'Sidorova', position: 0 }],
          },
          {
            id: 'N3',
            type: 'aka',
            pieces: [{ id: 'N3-GIVN0', kind: 'GIVN' as const, value: 'Annette', position: 0 }],
          },
        ],
        facts: [],
      });

      expect(repo.listPersons({ search: 'anya' }).map((person) => person.id)).toEqual(['P1']);
      expect(repo.listPersons({ search: 'sidorova' }).map((person) => person.id)).toEqual(['P1']);
      expect(repo.listPersons({ search: 'annette' }).map((person) => person.id)).toEqual(['P1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('normalizes date fields into columns and orders facts by sort year', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      const person: PersonRecord = {
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            tag: 'RESI',
            date: { kind: 'range', component: { year: 1900 }, end: { year: 1905 } },
          },
          { id: 'F2', personId: 'P1', tag: 'BIRT', date: { kind: 'before', component: { year: 1850 } } },
          { id: 'F3', personId: 'P1', tag: 'OCCU', value: 'Merchant' },
          { id: 'F4', personId: 'P1', tag: 'DEAT', date: { kind: 'after', component: { year: 2000 } } },
          { id: 'F5', personId: 'P1', tag: 'BURI', date: { kind: 'exact', component: { year: 10 } } },
        ],
      };
      repo.insertPerson(person);

      const facts = repo.listFactsForPerson('P1');
      expect(facts.map((f) => f.id)).toEqual(['F5', 'F2', 'F1', 'F4', 'F3']);
      expect(facts[0]?.date).toEqual({
        id: expect.any(String),
        kind: 'exact',
        component: { year: 10 },
      });
      expect(facts[3]?.date).toEqual({ id: expect.any(String), kind: 'after', component: { year: 2000 } });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stores no free-text phrase column on dates', () => {
    const fixture = makeRepo();
    try {
      const columns = fixture.store.db.prepare("PRAGMA table_info('date')").all() as Array<{ name: string }>;
      expect(columns.map((column) => column.name)).not.toContain('phrase');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a fact without exactly one owner', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      expect(() => repo.insertFact({ id: 'F1', tag: 'BIRT' })).toThrow();
      expect(() => repo.insertFact({ id: 'F2', tag: 'BIRT', personId: 'P1', familyId: 'missing' })).toThrow();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rolls back a failed transaction', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      expect(() =>
        repo.transaction(() => {
          repo.insertPerson(ivan);
          throw new Error('boom');
        }),
      ).toThrow('boom');
      expect(repo.countPersons()).toBe(0);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not store name variant columns or their index', () => {
    const fixture = makeRepo();
    try {
      const columns = fixture.store.db.prepare("PRAGMA table_info('person_name')").all() as Array<{ name: string }>;
      const names = columns.map((column) => column.name);
      for (const removed of ['variant_of_id', 'kind', 'language', 'variant_type', 'hebrew_name']) {
        expect(names).not.toContain(removed);
      }
      const indexes = fixture.store.db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_person_name_variant'")
        .all();
      expect(indexes).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stores the GEDCOM name pieces and the type phrase', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      const person: PersonRecord = {
        id: 'P1',
        sex: 'M',
        names: [
          {
            id: 'N1',
            type: 'birth',
            primary: true,
            pieces: [
              { id: 'G1', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
              { id: 'G2', kind: 'GIVN' as const, value: 'Petrovich', position: 1 },
              { id: 'SP1', kind: 'SPFX' as const, value: 'van', position: 2 },
              { id: 'S1', kind: 'SURN' as const, value: 'Ivanov', position: 3 },
            ],
          },
          {
            id: 'N2',
            type: 'aka',
            pieces: [
              { id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Vanya', position: 0 },
              { id: 'N2-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
            ],
          },
        ],
        facts: [],
      };
      repo.insertPerson(person);

      const read = repo.getPerson('P1')!;
      expect(read.names).toHaveLength(2);
      const name = read.names[0]!;
      expect(namePieceValue(name, 'GIVN')).toBe('Ivan');
      expect(namePieceValue(name, 'SURN')).toBe('Ivanov');
      expect(namePieceValue(name, 'SPFX')).toBe('van');
      expect(name.type).toBe('birth');
      expect(name.primary).toBe(true);
      // The pieces themselves survive, in order.
      expect(name.pieces.map((piece) => [piece.kind, piece.value])).toEqual([
        ['GIVN', 'Ivan'],
        ['GIVN', 'Petrovich'],
        ['SPFX', 'van'],
        ['SURN', 'Ivanov'],
      ]);
      // Every name is a top-level row; there are no variant fields.
      expect(read.names.map((entry) => entry.id)).toEqual(['N1', 'N2']);
      expect(name).not.toHaveProperty('variants');
      expect(name).not.toHaveProperty('language');
      expect(name).not.toHaveProperty('variantType');
      expect(name).not.toHaveProperty('hebrewName');
      expect(repo.listPersons({ search: 'petrovich' }).map((p) => p.id)).toEqual(['P1']);
      expect(repo.listPersons({ search: 'ivanov' }).map((p) => p.id)).toEqual(['P1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps family link ids stable across updates from flat arrays', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      for (const id of ['A', 'B', 'C']) {
        repo.insertPerson({ id, names: [], sex: 'U', facts: [] });
      }
      repo.insertFamily({ id: 'F1', partners: ['A', 'B'], children: ['C'] });
      const before = repo.getFamily('F1')!;
      const partnerIds = new Set(before.partnerLinks?.map((link) => link.id));
      const childIds = new Set(before.childLinks?.map((link) => link.id));

      // A UI-style update carrying only the flat arrays must not churn ids.
      repo.updateFamily({ id: 'F1', partners: ['B', 'A'], children: ['C'] });
      const after = repo.getFamily('F1')!;
      expect(after.partners).toEqual(['B', 'A']);
      for (const link of after.partnerLinks ?? []) {
        expect(partnerIds.has(link.id)).toBe(true);
      }
      for (const link of after.childLinks ?? []) {
        expect(childIds.has(link.id)).toBe(true);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });
});
