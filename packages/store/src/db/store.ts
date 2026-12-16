import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DORU_APPLICATION_ID, SCHEMA_SQL, SCHEMA_VERSION } from './schema';

export interface ITreeStore {
  readonly path: string;
  readonly db: DatabaseSync;
  userVersion(): number;
  close(): void;
}

export interface IntegrityCheckResult {
  ok: boolean;
  messages: string[];
}

function readIntegerPragma(db: DatabaseSync, pragma: string): number {
  return (db.prepare(`PRAGMA ${pragma}`).get() as Record<string, number>)[pragma] as number;
}

/**
 * A rollback journal exists only while SQLite is writing or after a crash.
 * When a journal was present before we opened the file and SQLite removed it
 * during the first read, it was a hot journal and SQLite rolled it back; the
 * database is then worth checking before trusting it.
 */
export function shouldVerifyAfterOpen(journalBefore: boolean, journalAfter: boolean): boolean {
  return journalBefore && !journalAfter;
}

/**
 * Runs SQLite's quick integrity check without writing to the database. Any
 * rows other than the healthy single `ok` row are returned as problems;
 * SQLite errors (for example SQLITE_CORRUPT) are reported the same way.
 */
export function quickCheck(db: DatabaseSync): IntegrityCheckResult {
  try {
    const rows = db.prepare('PRAGMA quick_check').all() as Array<Record<string, unknown>>;
    const messages = rows
      .map((row) => row['quick_check'])
      .filter((message): message is string => typeof message === 'string' && message !== 'ok');
    return messages.length === 0 ? { ok: true, messages: [] } : { ok: false, messages };
  } catch (error) {
    return { ok: false, messages: [error instanceof Error ? error.message : String(error)] };
  }
}

export class TreeStore implements ITreeStore {
  readonly db: DatabaseSync;

  private constructor(
    db: DatabaseSync,
    readonly path: string,
  ) {
    this.db = db;
  }

  static open(path: string): TreeStore {
    const journalPath = `${path}-journal`;
    const journalBefore = existsSync(journalPath);
    const db = new DatabaseSync(path);
    try {
      // These are connection-local settings and never write to the file, so
      // they are safe to apply before the file's identity is known.
      db.exec('PRAGMA busy_timeout = 5000');
      db.exec('PRAGMA foreign_keys = ON');
      db.exec('PRAGMA trusted_schema = OFF');
      if (typeof db.enableDefensive === 'function') {
        db.enableDefensive(true);
      }

      let applicationId: number;
      let version: number;
      let pageCount: number;
      try {
        applicationId = readIntegerPragma(db, 'application_id');
        version = readIntegerPragma(db, 'user_version');
        pageCount = readIntegerPragma(db, 'page_count');
      } catch (error) {
        if (error instanceof Error && /not a database/i.test(error.message)) {
          throw new Error('Not a Dóru project: the file is not a SQLite database', { cause: error });
        }
        throw error;
      }

      const branded = applicationId === DORU_APPLICATION_ID;
      const empty = applicationId === 0 && version === 0 && pageCount === 0;
      if (!branded && !empty) {
        throw new Error(`Not a Dóru project: application_id ${applicationId}, schema version ${version}`);
      }
      if (branded && version !== 0 && version !== SCHEMA_VERSION) {
        // No migrations before 1.0.0: a file written by an older or newer
        // build is refused loudly instead of being half-understood (the
        // CREATE TABLE IF NOT EXISTS statements never add missing columns).
        throw new Error(
          `Unsupported .doru file: schema version ${version}, this build writes ${SCHEMA_VERSION}. ` +
            'Files written by other builds are not supported yet.',
        );
      }

      // Only now, once the file is known to be ours or brand new, may we
      // write: branding a foreign database or switching its journal mode
      // would modify a file Dóru does not own.
      if (!branded) {
        db.exec(`PRAGMA application_id = ${DORU_APPLICATION_ID}`);
      }
      const journalMode = (db.prepare('PRAGMA journal_mode').get() as { journal_mode: string }).journal_mode;
      if (journalMode !== 'delete') {
        db.exec('PRAGMA journal_mode = DELETE');
      }
      if (version === 0) {
        // Every DDL statement is its own implicit transaction, and SQLite
        // fsyncs and deletes the rollback journal on each commit. The schema
        // has well over a hundred statements now, which turns into tens of
        // seconds of file-system churn on Windows CI (and every new project
        // file pays it once). Create the whole schema in one transaction so
        // there is a single commit.
        db.exec('BEGIN IMMEDIATE');
        try {
          db.exec(SCHEMA_SQL);
          db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
          db.exec('COMMIT');
        } catch (error) {
          try {
            db.exec('ROLLBACK');
          } catch {
            // The transaction may already have been rolled back by SQLite.
          }
          throw error;
        }
      }

      if (shouldVerifyAfterOpen(journalBefore, existsSync(journalPath))) {
        const check = quickCheck(db);
        if (!check.ok) {
          throw new Error(`Project database integrity check failed after recovery: ${check.messages.join('; ')}`);
        }
      }
      return new TreeStore(db, path);
    } catch (error) {
      try {
        db.close();
      } catch {
        // Keep the original failure; a close error adds nothing useful.
      }
      throw error;
    }
  }

  userVersion(): number {
    return (this.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  }

  close(): void {
    this.db.close();
  }
}

export interface TreeStoreFactory {
  open(path: string): ITreeStore;
}
