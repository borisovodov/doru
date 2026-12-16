import { describe, expect, it } from 'vitest';
import { cleanupRepo, makeRepo } from './helpers';

describe('schema constraints', () => {
  it('declares every primary key NOT NULL and uses STRICT tables', () => {
    const fixture = makeRepo();
    try {
      const { db } = fixture.store;
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
        .all() as unknown as Array<{ name: string }>;
      expect(tables.length).toBeGreaterThan(0);
      const tableList = db.prepare('PRAGMA table_list').all() as unknown as Array<{
        name: string;
        strict: number;
      }>;
      const strictByName = new Map(tableList.map((table) => [table.name, table.strict]));
      for (const table of tables) {
        expect(strictByName.get(table.name)).toBe(1);
      }
      for (const table of tables) {
        const columns = db.prepare(`PRAGMA table_info('${table.name}')`).all() as unknown as Array<{
          name: string;
          notnull: number;
          pk: number;
        }>;
        const primaryKeys = columns.filter((column) => column.pk > 0);
        expect(primaryKeys).toHaveLength(1);
        expect(primaryKeys[0]?.notnull).toBe(1);
      }

      expect(() => db.prepare("INSERT INTO person (id, sex) VALUES (NULL, 'U')").run()).toThrow(/NOT NULL/);
      db.prepare("INSERT INTO person (id, sex, created_at, updated_at) VALUES ('P1', 'U', 1, 1)").run();
      expect(() => db.prepare("UPDATE person SET created_at = 'not-a-number' WHERE id = 'P1'").run()).toThrow(
        /INTEGER/,
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('requires timestamps on every timestamped table', () => {
    const fixture = makeRepo();
    try {
      const { store } = fixture;
      const timestampTables = [
        'person',
        'family',
        'place',
        'source',
        'media',
        'repository',
        'address',
        'note',
        'task',
        'citation',
        'media_link',
        'contact',
      ];
      for (const table of timestampTables) {
        const columns = store.db.prepare(`PRAGMA table_info('${table}')`).all() as unknown as Array<{
          name: string;
          notnull: number;
        }>;
        for (const name of ['created_at', 'updated_at']) {
          expect(columns.find((column) => column.name === name)?.notnull).toBe(1);
        }
      }
      expect(() =>
        store.db
          .prepare(
            "INSERT INTO contact (id, target_type, target_id, kind, value, created_at, updated_at) VALUES ('C1', 'person', 'P1', 'email', 'a@b.c', NULL, NULL)",
          )
          .run(),
      ).toThrow(/NOT NULL/);
      expect(() =>
        store.db
          .prepare(
            "INSERT INTO contact (id, target_type, target_id, kind, value, created_at, updated_at) VALUES ('C1', 'person', 'P1', 'email', 'a@b.c', 1, NULL)",
          )
          .run(),
      ).toThrow(/NOT NULL/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('requires person.sex and task priority/status', () => {
    const fixture = makeRepo();
    try {
      const { repo, store } = fixture;
      expect(() => store.db.prepare("INSERT INTO person (id, sex) VALUES ('P1', NULL)").run()).toThrow(/NOT NULL/);

      repo.insertTask({ id: 'T1', text: 'Task', targets: [] });
      expect(repo.getTask('T1')).toMatchObject({ status: 'open', priority: 'medium' });

      expect(() =>
        store.db.prepare("INSERT INTO task (id, text, priority, status) VALUES ('T2', 'Task', NULL, NULL)").run(),
      ).toThrow(/NOT NULL/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('checks boolean columns are 0 or 1', () => {
    const fixture = makeRepo();
    try {
      const { repo, store } = fixture;
      repo.insertPerson({ id: 'P1', sex: 'U', names: [], facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }] });
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });

      expect(() => store.db.prepare("UPDATE fact SET negation = 2 WHERE id = 'F1'").run()).toThrow(/CHECK/);
      expect(() => store.db.prepare("UPDATE media_link SET primary_flag = 2 WHERE media_id = 'M1'").run()).toThrow(
        /CHECK/,
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows one media link per media and target, with one primary per target', () => {
    const fixture = makeRepo();
    try {
      const { repo, store } = fixture;
      repo.insertPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg' });
      repo.insertMedia({ id: 'M2', path: 'media/b.jpg' });
      repo.addMediaLink('M1', { id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' });
      repo.addMediaLink('M2', { id: 'L2', mediaId: 'M2', targetType: 'person', targetId: 'P1' });

      expect(() => repo.addMediaLink('M1', { id: 'L3', mediaId: 'M1', targetType: 'person', targetId: 'P1' })).toThrow(
        /UNIQUE/,
      );
      expect(() => store.db.prepare("UPDATE media_link SET primary_flag = 1 WHERE id = 'L2'").run()).toThrow(/UNIQUE/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('checks citation quality is NULL or an integer from 0 to 3', () => {
    const fixture = makeRepo();
    try {
      const { repo, store } = fixture;
      repo.insertPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      repo.insertSource({ id: 'S1', title: 'Register' });
      repo.insertCitation({ id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1', quality: 3 });

      expect(() => store.db.prepare("UPDATE citation SET quality = 4 WHERE id = 'C1'").run()).toThrow(/CHECK/);
      expect(() => store.db.prepare("UPDATE citation SET quality = 1.5 WHERE id = 'C1'").run()).toThrow(
        /REAL value|CHECK/,
      );
      expect(() => store.db.prepare("UPDATE citation SET quality = NULL WHERE id = 'C1'").run()).not.toThrow();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows repeated citation and contact rows at one target', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      repo.insertSource({ id: 'S1', title: 'Register' });
      repo.insertCitation({ id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1', page: 'p. 1' });
      repo.insertCitation({ id: 'C2', sourceId: 'S1', targetType: 'person', targetId: 'P1', page: 'p. 2' });
      expect(repo.listCitationRecordsFor('person', 'P1')).toHaveLength(2);

      repo.insertContact({ id: 'CT1', targetType: 'person', targetId: 'P1', kind: 'email', value: 'a@b.c' });
      repo.insertContact({ id: 'CT2', targetType: 'person', targetId: 'P1', kind: 'email', value: 'a@b.c' });
      expect(repo.listContactsFor('person', 'P1')).toHaveLength(2);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
