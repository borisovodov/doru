import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, open, readdir, rename, rm, rmdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

const SQLITE_SIDECAR_SUFFIXES = ['-journal', '-wal', '-shm'] as const;

/** A unique temporary path next to `destination`, never ending in `.doru`. */
export function siblingTempPath(destination: string): string {
  return join(dirname(destination), `.${basename(destination)}.${randomUUID()}.tmp`);
}

/**
 * Refuses to replace a database that still has SQLite recovery sidecars: a
 * leftover hot journal from a crashed project would otherwise be applied to
 * the replacement file when it is next opened.
 */
export function assertNoSqliteSidecars(databasePath: string): void {
  const sidecars = SQLITE_SIDECAR_SUFFIXES.map((suffix) => `${databasePath}${suffix}`).filter((path) =>
    existsSync(path),
  );
  if (sidecars.length > 0) {
    throw new Error(
      `Cannot replace ${basename(databasePath)}: SQLite recovery files exist (${sidecars
        .map((path) => basename(path))
        .join(', ')})`,
    );
  }
}

/** Flushes a staged file to disk before it is renamed over its destination. */
async function syncFile(path: string): Promise<void> {
  const handle = await open(path, 'r+');
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * Makes a rename durable on filesystems that require syncing the directory.
 * Directory handles cannot be opened/synced on some platforms (Windows), so
 * failures here are best-effort and never fail an already committed replace.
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
 * Writes a new file into a sibling temp path, flushes it, then atomically
 * renames it over `destination`. A failure before the rename leaves the old
 * destination untouched and removes the temp file.
 */
export async function atomicReplaceFile(
  destination: string,
  prepare: (tempPath: string) => Promise<void>,
): Promise<void> {
  const tempPath = siblingTempPath(destination);
  try {
    await prepare(tempPath);
    await syncFile(tempPath);
    await rename(tempPath, destination);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
  await syncDirectory(dirname(destination));
}

/** Copies a file over `destination` with an fsynced atomic rename. */
export function copyFileAtomic(source: string, destination: string): Promise<void> {
  return atomicReplaceFile(destination, async (tempPath) => {
    await copyFile(source, tempPath);
  });
}

export interface StagedDirectory {
  readonly path: string;
  readonly entries: readonly string[];
  commit(destination: string): Promise<void>;
  discard(): Promise<void>;
}

/**
 * Copies a directory of files into a sibling staging directory. The caller
 * commits it with a single rename (usually before the project database is
 * replaced, so a database never points at missing media).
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
    entries,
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

/**
 * Removes a published media directory only if it still contains just the
 * entries this save staged. If another project sharing the folder added
 * files, leave everything in place instead of deleting files we do not own.
 */
export async function removePublishedDirectoryIfOwned(
  directory: string,
  ownedEntries: readonly string[],
): Promise<boolean> {
  let present: string[];
  try {
    present = await readdir(directory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return true;
    }
    throw error;
  }
  const owned = new Set(ownedEntries);
  if (present.some((entry) => !owned.has(entry))) {
    return false;
  }
  for (const entry of present) {
    await rm(join(directory, entry), { recursive: true, force: true });
  }
  try {
    await rmdir(directory);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'ENOTEMPTY' && code !== 'EEXIST') {
      throw error;
    }
  }
  return true;
}
