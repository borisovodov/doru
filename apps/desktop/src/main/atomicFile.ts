import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, open, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/** A unique temporary path next to `destination`, never ending in `.doru`. */
export function siblingTempPath(destination: string): string {
  return join(dirname(destination), `.${basename(destination)}.${randomUUID()}.tmp`);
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
  await mkdir(staging);
  try {
    for (const entry of await readdir(sourceDir)) {
      const target = join(staging, entry);
      await copyFile(join(sourceDir, entry), target);
      await syncFile(target);
    }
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
