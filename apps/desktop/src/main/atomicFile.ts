import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, link, mkdir, open, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

const SQLITE_SIDECAR_SUFFIXES = ['-journal', '-wal', '-shm'] as const;

/** The destination path already exists; create/save never replaces files. */
export class DestinationExistsError extends Error {
  constructor(readonly destination: string) {
    super(`File already exists: ${destination}`);
    this.name = 'DestinationExistsError';
  }
}

/** A unique temporary path next to `destination`, never ending in `.doru`. */
export function siblingTempPath(destination: string): string {
  return join(dirname(destination), `.${basename(destination)}.${randomUUID()}.tmp`);
}

/**
 * Refuses to publish a database that still has SQLite recovery sidecars: a
 * leftover hot journal from a crashed project would otherwise be applied to
 * the new file when it is next opened.
 */
export function assertNoSqliteSidecars(databasePath: string): void {
  const sidecars = SQLITE_SIDECAR_SUFFIXES.map((suffix) => `${databasePath}${suffix}`).filter((path) =>
    existsSync(path),
  );
  if (sidecars.length > 0) {
    throw new Error(
      `Cannot write ${basename(databasePath)}: SQLite recovery files exist (${sidecars
        .map((path) => basename(path))
        .join(', ')})`,
    );
  }
}

/** Flushes a staged file to disk before it is published at its destination. */
async function syncFile(path: string): Promise<void> {
  const handle = await open(path, 'r+');
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * Makes a directory entry durable on filesystems that require syncing the
 * directory. Directory handles cannot be opened/synced on some platforms
 * (Windows), so failures here are best-effort and never fail an already
 * committed publish.
 */
async function syncDirectory(directory: string): Promise<void> {
  try {
    const handle = await open(directory, 'r');
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  } catch {
    // Not supported on this platform/filesystem.
  }
}

/**
 * Writes a new file into a sibling temp path, flushes it, then publishes it
 * at `destination` only if that path does not exist yet. A hard link is
 * atomic and fails with EEXIST instead of replacing an existing file; a
 * prepared temp file is never renamed over a destination. On failure the
 * temp file is removed and `destination` is left untouched.
 */
export async function atomicCreateFile(
  destination: string,
  prepare: (tempPath: string) => Promise<void>,
): Promise<void> {
  const tempPath = siblingTempPath(destination);
  try {
    await prepare(tempPath);
    await syncFile(tempPath);
    // Re-check after the awaited work so a journal created by another writer
    // during staging cannot be left beside the new database.
    assertNoSqliteSidecars(destination);
    try {
      await link(tempPath, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new DestinationExistsError(destination);
      }
      throw error;
    }
  } finally {
    await rm(tempPath, { force: true }).catch(() => undefined);
  }
  await syncDirectory(dirname(destination));
}

export interface StagedDirectory {
  readonly path: string;
  commit(destination: string): Promise<void>;
  discard(): Promise<void>;
}

/**
 * Copies a directory of files into a sibling staging directory. The caller
 * commits it with a single rename (usually before the project database is
 * published, so a database never points at missing media).
 */
export async function stageDirectoryCopy(sourceDir: string, destinationDir: string): Promise<StagedDirectory> {
  const staging = siblingTempPath(destinationDir);
  const entries = await readdir(sourceDir);
  await mkdir(staging);
  try {
    for (const entry of entries) {
      const target = join(staging, entry);
      await copyFile(join(sourceDir, entry), target);
      await syncFile(target);
    }
    // The files are durable; make their directory entries durable too.
    await syncDirectory(staging);
  } catch (error) {
    await rm(staging, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
  let active = true;
  return {
    path: staging,
    async commit(destination) {
      if (!active) {
        throw new Error('Staged directory is no longer active');
      }
      await rename(staging, destination);
      active = false;
      await syncDirectory(dirname(destination));
    },
    async discard() {
      if (!active) {
        return;
      }
      active = false;
      await rm(staging, { recursive: true, force: true }).catch(() => undefined);
    },
  };
}
