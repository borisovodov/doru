import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { DORU_APPLICATION_ID, SCHEMA_VERSION } from '../src/db/schema';
import { quickCheck, GenealogyStore } from '../src/db/store';

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'doru-store-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function createDamagedProject(path: string): Buffer {
  const store = GenealogyStore.open(path);
  store.db.exec('CREATE TABLE data (id INTEGER PRIMARY KEY, body TEXT)');
  for (let index = 0; index < 200; index += 1) {
    store.db.prepare('INSERT INTO data (body) VALUES (?)').run(`row ${index}`.repeat(20));
  }
  store.close();

  const healthy = readFileSync(path);
  const damaged = Buffer.from(healthy);
  const pageSize = 4096;
  const lastPage = Math.floor((damaged.length - 1) / pageSize) * pageSize;
  damaged.fill(0, lastPage, lastPage + 16);
  writeFileSync(path, damaged);
  return healthy;
}

describe('GenealogyStore', () => {
  it('refuses files written by a different schema version without modifying them', () => {
    withTempDir((dir) => {
      const path = join(dir, 'other.doru');
      const db = new DatabaseSync(path);
      db.exec(`PRAGMA application_id = ${DORU_APPLICATION_ID}`);
      db.exec('PRAGMA journal_mode = WAL');
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
      db.close();
      const before = readFileSync(path);

      expect(() => GenealogyStore.open(path)).toThrow(/schema version/);
      expect(readFileSync(path)).toEqual(before);
    });
  });

  it('refuses files written by a much newer schema version', () => {
    withTempDir((dir) => {
      const path = join(dir, 'newer.doru');
      const db = new DatabaseSync(path);
      db.exec(`PRAGMA application_id = ${DORU_APPLICATION_ID}`);
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 7}`);
      db.close();

      expect(() => GenealogyStore.open(path)).toThrow(/schema version/);
    });
  });

  it('creates a fresh file without the removed fact-detail tables', () => {
    withTempDir((dir) => {
      const path = join(dir, 'no-details.doru');
      const store = GenealogyStore.open(path);
      const names = store.db
        .prepare("SELECT name FROM sqlite_master WHERE name IN ('fact_age', 'fact_participant', 'family_witness')")
        .all() as unknown as { name: string }[];
      expect(names).toEqual([]);
      store.close();
    });
  });

  it('creates a fresh file at the current version and reopens it', () => {
    withTempDir((dir) => {
      const path = join(dir, 'new.doru');
      const store = GenealogyStore.open(path);
      expect(store.userVersion()).toBe(SCHEMA_VERSION);
      store.close();

      // Reopening a file of the current version must keep working.
      const reopened = GenealogyStore.open(path);
      expect(reopened.userVersion()).toBe(SCHEMA_VERSION);
      reopened.close();
    });
  });

  it('brands an existing empty file as a new project', () => {
    withTempDir((dir) => {
      const path = join(dir, 'empty.doru');
      writeFileSync(path, '');

      const store = GenealogyStore.open(path);
      expect(store.userVersion()).toBe(SCHEMA_VERSION);
      const identity = store.db.prepare('SELECT (SELECT application_id FROM pragma_application_id) AS app').get() as {
        app: number;
      };
      expect(identity.app).toBe(DORU_APPLICATION_ID);
      store.close();
    });
  });

  it('completes schema creation for an interrupted Dóru file', () => {
    withTempDir((dir) => {
      const path = join(dir, 'partial.doru');
      const db = new DatabaseSync(path);
      db.exec(`PRAGMA application_id = ${DORU_APPLICATION_ID}`);
      db.close();

      const store = GenealogyStore.open(path);
      expect(store.userVersion()).toBe(SCHEMA_VERSION);
      expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name = 'person'").get()).toBeDefined();
      store.close();
    });
  });

  it('refuses a foreign SQLite database without touching it', () => {
    withTempDir((dir) => {
      const path = join(dir, 'foreign.doru');
      const db = new DatabaseSync(path);
      db.exec('PRAGMA application_id = 12345');
      db.exec('PRAGMA user_version = 7');
      db.exec('CREATE TABLE other (x TEXT)');
      db.close();
      const before = readFileSync(path);

      expect(() => GenealogyStore.open(path)).toThrow(/Not a Dóru project/);
      expect(readFileSync(path)).toEqual(before);
    });
  });

  it('refuses an unbranded non-empty SQLite database without touching it', () => {
    withTempDir((dir) => {
      const path = join(dir, 'unbranded.doru');
      const db = new DatabaseSync(path);
      db.exec('CREATE TABLE other (x TEXT)');
      db.exec("INSERT INTO other VALUES ('keep me')");
      db.close();
      const before = readFileSync(path);

      expect(() => GenealogyStore.open(path)).toThrow(/Not a Dóru project/);
      expect(readFileSync(path)).toEqual(before);

      const inspect = new DatabaseSync(path);
      const names = inspect.prepare('SELECT name FROM sqlite_master').all() as unknown as { name: string }[];
      expect(names.map((row) => row.name)).toEqual(['other']);
      inspect.close();
    });
  });

  it('refuses a non-SQLite file without touching it', () => {
    withTempDir((dir) => {
      const path = join(dir, 'garbage.doru');
      writeFileSync(path, 'this is not a database');
      const before = readFileSync(path);

      expect(() => GenealogyStore.open(path)).toThrow(/not a SQLite database/);
      expect(readFileSync(path)).toEqual(before);
    });
  });

  it('does not recover a hot journal in a foreign database', () => {
    withTempDir((dir) => {
      const source = join(dir, 'source.doru');
      const foreignDir = join(dir, 'foreign');
      mkdirSync(foreignDir);
      const path = join(foreignDir, 'foreign.doru');

      const db = new DatabaseSync(source);
      db.exec('PRAGMA application_id = 12345');
      db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY, body TEXT); INSERT INTO t (body) VALUES ('committed')");
      db.exec('PRAGMA cache_size = 2');
      db.exec('BEGIN IMMEDIATE');
      const insert = db.prepare('INSERT INTO t (body) VALUES (?)');
      for (let index = 0; index < 500; index += 1) {
        insert.run('x'.repeat(1000));
      }
      copyFileSync(source, path);
      copyFileSync(`${source}-journal`, `${path}-journal`);
      db.exec('ROLLBACK');
      db.close();

      const before = readFileSync(path);
      const journalBefore = readFileSync(`${path}-journal`);
      expect(existsSync(`${path}-journal`)).toBe(true);

      expect(() => GenealogyStore.open(path)).toThrow(/Not a Dóru project/);
      expect(readFileSync(path)).toEqual(before);
      expect(existsSync(`${path}-journal`)).toBe(true);
      expect(readFileSync(`${path}-journal`)).toEqual(journalBefore);
    });
  });

  it('hardens the connection without breaking schema creation', () => {
    withTempDir((dir) => {
      const path = join(dir, 'hardened.doru');
      const store = GenealogyStore.open(path);
      const trusted = store.db.prepare('PRAGMA trusted_schema').get() as { trusted_schema: number };
      expect(trusted.trusted_schema).toBe(0);

      // Defensive mode keeps writable_schema disabled even when requested.
      store.db.exec('PRAGMA writable_schema = ON');
      const writable = store.db.prepare('PRAGMA writable_schema').get() as { writable_schema: number };
      expect(writable.writable_schema).toBe(0);
      store.close();
    });
  });

  it('runs quick_check on healthy and corrupted databases', () => {
    withTempDir((dir) => {
      const path = join(dir, 'check.doru');
      const store = GenealogyStore.open(path);
      expect(quickCheck(store.db)).toEqual({ ok: true, messages: [] });
      store.db.exec('CREATE TABLE data (id INTEGER PRIMARY KEY, body TEXT)');
      for (let index = 0; index < 200; index += 1) {
        store.db.prepare('INSERT INTO data (body) VALUES (?)').run(`row ${index}`.repeat(20));
      }
      store.close();

      const bytes = readFileSync(path);
      const pageSize = 4096;
      const lastPage = Math.floor((bytes.length - 1) / pageSize) * pageSize;
      bytes.fill(0, lastPage, lastPage + 16);
      writeFileSync(path, bytes);

      const raw = new DatabaseSync(path);
      expect(quickCheck(raw).ok).toBe(false);
      raw.close();
    });
  });

  it('rejects a damaged database on an ordinary reopen', () => {
    withTempDir((dir) => {
      const path = join(dir, 'damaged.doru');
      const healthy = createDamagedProject(path);

      expect(() => GenealogyStore.open(path)).toThrow(/integrity check failed/);

      writeFileSync(path, healthy);
      const reopened = GenealogyStore.open(path);
      reopened.close();
    });
  });

  it.skipIf(process.platform === 'win32')('verifies recovery through a symlink alias with a hot journal', () => {
    withTempDir((dir) => {
      const source = join(dir, 'source.doru');
      let corruptRootPage = 0;
      const store = GenealogyStore.open(source);
      store.db.exec('CREATE TABLE corrupt_me (id INTEGER PRIMARY KEY, body TEXT)');
      const insertCorrupt = store.db.prepare('INSERT INTO corrupt_me (body) VALUES (?)');
      for (let index = 0; index < 50; index += 1) {
        insertCorrupt.run('y'.repeat(100));
      }
      store.db.exec(
        "CREATE TABLE writer (id INTEGER PRIMARY KEY, body TEXT); INSERT INTO writer (body) VALUES ('committed')",
      );
      corruptRootPage = (
        store.db.prepare("SELECT rootpage FROM sqlite_master WHERE name = 'corrupt_me'").get() as { rootpage: number }
      ).rootpage;
      store.close();

      const real = join(dir, 'real.doru');
      const db = new DatabaseSync(source);
      db.exec('PRAGMA cache_size = 2');
      db.exec('BEGIN IMMEDIATE');
      const insertWriter = db.prepare('INSERT INTO writer (body) VALUES (?)');
      for (let index = 0; index < 500; index += 1) {
        insertWriter.run('x'.repeat(1000));
      }
      copyFileSync(source, real);
      copyFileSync(`${source}-journal`, `${real}-journal`);
      db.exec('ROLLBACK');
      db.close();

      const bytes = readFileSync(real);
      const pageSize = 4096;
      const pageOffset = (corruptRootPage - 1) * pageSize;
      bytes.fill(0, pageOffset, pageOffset + 16);
      writeFileSync(real, bytes);

      const alias = join(dir, 'alias.doru');
      symlinkSync(real, alias);

      expect(() => GenealogyStore.open(alias)).toThrow(/integrity check failed/);
      expect(existsSync(`${real}-journal`)).toBe(false);
    });
  });
});
