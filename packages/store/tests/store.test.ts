import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { DORU_APPLICATION_ID, SCHEMA_VERSION } from '../src/db/schema';
import { quickCheck, shouldVerifyAfterOpen, TreeStore } from '../src/db/store';

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'doru-store-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function createDamagedProject(path: string): Buffer {
  const store = TreeStore.open(path);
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

describe('TreeStore', () => {
  it('refuses files written by a different schema version without modifying them', () => {
    withTempDir((dir) => {
      const path = join(dir, 'other.doru');
      const db = new DatabaseSync(path);
      db.exec(`PRAGMA application_id = ${DORU_APPLICATION_ID}`);
      db.exec('PRAGMA journal_mode = WAL');
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
      db.close();
      const before = readFileSync(path);

      expect(() => TreeStore.open(path)).toThrow(/schema version/);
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

      expect(() => TreeStore.open(path)).toThrow(/schema version/);
    });
  });

  it('creates a fresh file without the removed fact-detail tables', () => {
    withTempDir((dir) => {
      const path = join(dir, 'no-details.doru');
      const store = TreeStore.open(path);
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
      const store = TreeStore.open(path);
      expect(store.userVersion()).toBe(SCHEMA_VERSION);
      store.close();

      // Reopening a file of the current version must keep working.
      const reopened = TreeStore.open(path);
      expect(reopened.userVersion()).toBe(SCHEMA_VERSION);
      reopened.close();
    });
  });

  it('brands an existing empty file as a new project', () => {
    withTempDir((dir) => {
      const path = join(dir, 'empty.doru');
      writeFileSync(path, '');

      const store = TreeStore.open(path);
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

      const store = TreeStore.open(path);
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

      expect(() => TreeStore.open(path)).toThrow(/Not a Dóru project/);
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

      expect(() => TreeStore.open(path)).toThrow(/Not a Dóru project/);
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

      expect(() => TreeStore.open(path)).toThrow(/not a SQLite database/);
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

      expect(() => TreeStore.open(path)).toThrow(/Not a Dóru project/);
      expect(readFileSync(path)).toEqual(before);
      expect(existsSync(`${path}-journal`)).toBe(true);
      expect(readFileSync(`${path}-journal`)).toEqual(journalBefore);
    });
  });

  it('hardens the connection without breaking schema creation', () => {
    withTempDir((dir) => {
      const path = join(dir, 'hardened.doru');
      const store = TreeStore.open(path);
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
      const store = TreeStore.open(path);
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

  it('verifies only after a journal that was present disappeared', () => {
    expect(shouldVerifyAfterOpen(true, false)).toBe(true);
    expect(shouldVerifyAfterOpen(true, true)).toBe(false);
    expect(shouldVerifyAfterOpen(false, false)).toBe(false);
    expect(shouldVerifyAfterOpen(false, true)).toBe(false);
  });

  it('keeps a failed integrity check authoritative until reverified', () => {
    withTempDir((dir) => {
      const path = join(dir, 'damaged.doru');
      const healthy = createDamagedProject(path);
      const markerPath = `${realpathSync(path)}-integrity-failed`;
      writeFileSync(markerPath, 'failed earlier open\n');

      expect(() => TreeStore.open(path)).toThrow(/integrity check failed/);
      expect(existsSync(markerPath)).toBe(true);

      writeFileSync(path, healthy);
      const reopened = TreeStore.open(path);
      expect(existsSync(markerPath)).toBe(false);
      reopened.close();
    });
  });

  it('keeps a pending marker while an observed journal is still present', () => {
    withTempDir((dir) => {
      const path = join(dir, 'live.doru');
      const store = TreeStore.open(path);
      store.close();
      const journalPath = `${path}-journal`;
      const markerPath = `${realpathSync(path)}-integrity-failed`;
      writeFileSync(journalPath, '');

      const first = TreeStore.open(path);
      expect(existsSync(markerPath)).toBe(true);
      first.close();

      rmSync(journalPath);
      const second = TreeStore.open(path);
      expect(existsSync(markerPath)).toBe(false);
      second.close();
    });
  });

  it.skipIf(process.platform === 'win32')('does not write through a symlinked integrity marker', () => {
    withTempDir((dir) => {
      const path = join(dir, 'damaged.doru');
      createDamagedProject(path);
      const target = join(dir, 'target.txt');
      writeFileSync(target, 'keep me');
      symlinkSync(target, `${realpathSync(path)}-integrity-failed`);

      expect(() => TreeStore.open(path)).toThrow(/integrity check failed/);
      expect(readFileSync(target, 'utf8')).toBe('keep me');
    });
  });

  it.skipIf(process.platform === 'win32')('shares the integrity marker across symlink aliases', () => {
    withTempDir((dir) => {
      const path = join(dir, 'damaged.doru');
      createDamagedProject(path);
      const alias = join(dir, 'alias.doru');
      symlinkSync(path, alias);
      writeFileSync(`${realpathSync(path)}-integrity-failed`, 'failed earlier open\n');

      expect(() => TreeStore.open(alias)).toThrow(/integrity check failed/);
    });
  });
});
