import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, link, mkdir, open, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

const SQLITE_SIDECAR_SUFFIXES = ['-journal', '-wal', '-shm'] as const;
const UNSUPPORTED_LINK_CODES = new Set(['ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EPERM']);

/** The destination path already exists; create/save never replaces files. */
export class DestinationExistsError extends Error {
  constructor(readonly destination: string) {
    super(`File already exists: ${destination}`);
    this.name = 'DestinationExistsError';
  }
}

/** The destination directory already exists; staged media never replaces it. */
export class DestinationDirectoryExistsError extends Error {
  constructor(readonly destination: string) {
    super(`Directory already exists: ${destination}`);
    this.name = 'DestinationDirectoryExistsError';
  }
}

/** The filesystem cannot create a hard link needed for no-clobber publication. */
export class AtomicPublishUnsupportedError extends Error {
  constructor(
    readonly destination: string,
    options?: { cause?: unknown },
  ) {
    super(`Cannot safely publish a new file at ${destination}: hard links are not supported`, options);
    this.name = 'AtomicPublishUnsupportedError';
  }
}

function linkFailure(destination: string, error: unknown): Error {
  const code = (error as NodeJS.ErrnoException).code;
  if (code === 'EEXIST') {
    return new DestinationExistsError(destination);
  }
  if (code !== undefined && UNSUPPORTED_LINK_CODES.has(code)) {
    return new AtomicPublishUnsupportedError(destination, { cause: error });
  }
  return error instanceof Error ? error : new Error(String(error));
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
  onCleanupFailure?: (path: string, error: unknown) => void,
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
      throw linkFailure(destination, error);
    }
  } finally {
    try {
      await rm(tempPath, { force: true });
    } catch (error) {
      onCleanupFailure?.(tempPath, error);
    }
  }
  await syncDirectory(dirname(destination));
}

async function nearestExistingDirectory(path: string): Promise<string> {
  let current = path;
  for (;;) {
    try {
      if ((await stat(current)).isDirectory()) {
        return current;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
    const parent = dirname(current);
    if (parent === current) {
      throw new Error(`Cannot find an existing directory for ${path}`);
    }
    current = parent;
  }
}

/**
 * Probes the filesystem containing `destination` for hard-link support before
 * a save starts staging files. This lets a save refuse an unsupported drive
 * before touching the untitled store or publishing media.
 */
export async function assertAtomicPublishSupported(destination: string): Promise<void> {
  const directory = await nearestExistingDirectory(dirname(destination));
  const source = join(directory, `.doru-link-probe-${randomUUID()}.tmp`);
  const target = join(directory, `.doru-link-probe-${randomUUID()}.tmp`);
  try {
    await writeFile(source, '');
    try {
      await link(source, target);
    } catch (error) {
      throw linkFailure(destination, error);
    }
  } finally {
    await rm(target, { force: true }).catch(() => undefined);
    await rm(source, { force: true }).catch(() => undefined);
  }
}

export interface StagedDirectory {
  readonly path: string;
  commit(destination: string, onDirectoryCreated?: () => void): Promise<void>;
  discard(): Promise<void>;
}

/**
 * Copies a directory of files into a sibling staging directory. The caller
 * commits it by creating the destination directory exclusively and moving
 * the staged files in (usually before the project database is published, so
 * a database never points at missing media).
 */
export async function stageDirectoryCopy(
  sourceDir: string,
  destinationDir: string,
  onCleanupFailure?: (path: string, error: unknown) => void,
): Promise<StagedDirectory> {
  const staging = siblingTempPath(destinationDir);
  const entries = await readdir(sourceDir);
  await mkdir(staging);
  const removeStaging = async (): Promise<void> => {
    try {
      await rm(staging, { recursive: true, force: true });
    } catch (error) {
      onCleanupFailure?.(staging, error);
    }
  };
  try {
    for (const entry of entries) {
      const target = join(staging, entry);
      await copyFile(join(sourceDir, entry), target);
      await syncFile(target);
    }
    // The files are durable; make their directory entries durable too.
    await syncDirectory(staging);
  } catch (error) {
    await removeStaging();
    throw error;
  }
  let active = true;
  return {
    path: staging,
    async commit(destination, onDirectoryCreated) {
      if (!active) {
        throw new Error('Staged directory is no longer active');
      }
      try {
        await mkdir(destination);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          throw new DestinationDirectoryExistsError(destination);
        }
        throw error;
      }
      onDirectoryCreated?.();
      for (const entry of entries) {
        const source = join(staging, entry);
        const target = join(destination, entry);
        try {
          await link(source, target);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
            throw error;
          }
          // Another project raced to store the same content-addressed file;
          // its copy is identical and the destination is shared.
        }
      }
      await syncDirectory(destination);
      await syncDirectory(dirname(destination));
      await removeStaging();
      active = false;
    },
    async discard() {
      if (!active) {
        return;
      }
      active = false;
      await removeStaging();
    },
  };
}
