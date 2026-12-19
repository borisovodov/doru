import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  assertAtomicPublishSupported,
  assertNoSqliteSidecars,
  atomicCreateFile,
  DestinationDirectoryExistsError,
  DestinationExistsError,
  siblingTempPath,
  stageDirectoryCopy,
} from '../src/main/atomicFile';

async function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'doru-atomic-'));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe('atomicCreateFile', () => {
  it('creates a new file with freshly prepared content', async () => {
    await withTempDir(async (dir) => {
      const destination = join(dir, 'family.doru');

      await atomicCreateFile(destination, async (tempPath) => {
        await writeFile(tempPath, 'new');
      });

      expect(await readFile(destination, 'utf8')).toBe('new');
      expect(await readdir(dir)).toEqual(['family.doru']);
    });
  });

  it('refuses to replace an existing file and leaves it untouched', async () => {
    await withTempDir(async (dir) => {
      const destination = join(dir, 'family.doru');
      await writeFile(destination, 'old');

      await expect(
        atomicCreateFile(destination, async (tempPath) => {
          await writeFile(tempPath, 'new');
        }),
      ).rejects.toBeInstanceOf(DestinationExistsError);

      expect(await readFile(destination, 'utf8')).toBe('old');
      expect(await readdir(dir)).toEqual(['family.doru']);
    });
  });

  it('leaves no destination and removes the temp file when prepare fails', async () => {
    await withTempDir(async (dir) => {
      const destination = join(dir, 'family.doru');

      await expect(
        atomicCreateFile(destination, async (tempPath) => {
          await writeFile(tempPath, 'partial');
          throw new Error('disk full');
        }),
      ).rejects.toThrow('disk full');

      expect(await readdir(dir)).toEqual([]);
    });
  });

  it('refuses to publish when a recovery sidecar appears during preparation', async () => {
    await withTempDir(async (dir) => {
      const destination = join(dir, 'family.doru');

      await expect(
        atomicCreateFile(destination, async (tempPath) => {
          await writeFile(tempPath, 'new');
          await writeFile(`${destination}-journal`, 'external writer');
        }),
      ).rejects.toThrow(/SQLite recovery files/);

      expect(await readdir(dir)).toEqual(['family.doru-journal']);
    });
  });

  it('lets only one of two concurrent creates publish', async () => {
    await withTempDir(async (dir) => {
      const destination = join(dir, 'family.doru');
      const results = await Promise.allSettled([
        atomicCreateFile(destination, async (tempPath) => {
          await writeFile(tempPath, 'one');
        }),
        atomicCreateFile(destination, async (tempPath) => {
          await writeFile(tempPath, 'two');
        }),
      ]);

      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const rejected = results.filter((result) => result.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.status === 'rejected' ? rejected[0].reason : undefined).toBeInstanceOf(
        DestinationExistsError,
      );
      expect(['one', 'two']).toContain(await readFile(destination, 'utf8'));
      expect(await readdir(dir)).toEqual(['family.doru']);
    });
  });

  it('probes hard-link support without leaving files behind', async () => {
    await withTempDir(async (dir) => {
      await assertAtomicPublishSupported(join(dir, 'nested', 'family.doru'));
      expect(await readdir(dir)).toEqual([]);
    });
  });

  it('maps unsupported hard-link failures to a clear error', async () => {
    await withTempDir(async (dir) => {
      vi.resetModules();
      vi.doMock('node:fs/promises', async (importOriginal) => {
        const actual = await importOriginal<typeof import('node:fs/promises')>();
        return {
          ...actual,
          link: async () => {
            const error = new Error('operation not supported') as NodeJS.ErrnoException;
            error.code = 'ENOTSUP';
            throw error;
          },
        };
      });
      try {
        const mocked = await import('../src/main/atomicFile');
        const destination = join(dir, 'family.doru');
        await expect(
          mocked.atomicCreateFile(destination, async (tempPath) => {
            await writeFile(tempPath, 'new');
          }),
        ).rejects.toBeInstanceOf(mocked.AtomicPublishUnsupportedError);
        await expect(mocked.assertAtomicPublishSupported(destination)).rejects.toBeInstanceOf(
          mocked.AtomicPublishUnsupportedError,
        );
        expect(await readdir(dir)).toEqual([]);
      } finally {
        vi.doUnmock('node:fs/promises');
        vi.resetModules();
      }
    });
  });

  it('reports a failure to remove the temp name after publishing', async () => {
    await withTempDir(async (dir) => {
      vi.resetModules();
      const cleanupError = new Error('file is locked');
      vi.doMock('node:fs/promises', async (importOriginal) => {
        const actual = await importOriginal<typeof import('node:fs/promises')>();
        return {
          ...actual,
          rm: async () => {
            throw cleanupError;
          },
        };
      });
      try {
        const mocked = await import('../src/main/atomicFile');
        const destination = join(dir, 'family.doru');
        const failures: Array<{ path: string; error: unknown }> = [];
        await mocked.atomicCreateFile(
          destination,
          async (tempPath) => writeFile(tempPath, 'new'),
          (path, error) => failures.push({ path, error }),
        );
        expect(await readFile(destination, 'utf8')).toBe('new');
        expect(failures).toHaveLength(1);
        expect(failures[0]?.error).toBe(cleanupError);
        expect(failures[0]?.path.endsWith('.tmp')).toBe(true);
      } finally {
        vi.doUnmock('node:fs/promises');
        vi.resetModules();
      }
    });
  });

  it('uses a temp name that is not a .doru file', () => {
    const temp = siblingTempPath('/projects/family.doru');
    expect(temp.endsWith('.tmp')).toBe(true);
    expect(temp.endsWith('.doru')).toBe(false);
  });
});

describe('assertNoSqliteSidecars', () => {
  it('refuses to replace a database with a recovery sidecar', async () => {
    await withTempDir(async (dir) => {
      const database = join(dir, 'family.doru');
      await writeFile(database, 'database');
      await writeFile(`${database}-journal`, 'hot journal');

      expect(() => assertNoSqliteSidecars(database)).toThrow(/SQLite recovery files/);
      expect(await readFile(database, 'utf8')).toBe('database');
      expect(await readFile(`${database}-journal`, 'utf8')).toBe('hot journal');
    });
  });

  it('allows a destination without sidecars', async () => {
    await withTempDir(async (dir) => {
      const database = join(dir, 'family.doru');
      await writeFile(database, 'database');

      expect(() => assertNoSqliteSidecars(database)).not.toThrow();
    });
  });
});

describe('stageDirectoryCopy', () => {
  it('stages files and commits them into a newly created directory', async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, 'source-media');
      const destination = join(dir, 'project', 'media');
      await mkdir(source);
      await mkdir(join(dir, 'project'));
      await writeFile(join(source, 'one.jpg'), 'one');
      await writeFile(join(source, 'two.jpg'), 'two');

      const staged = await stageDirectoryCopy(source, destination);
      expect(staged.path).not.toBe(destination);
      let created = false;
      await staged.commit(destination, () => {
        created = true;
      });
      expect(created).toBe(true);

      expect(await readFile(join(destination, 'one.jpg'), 'utf8')).toBe('one');
      expect(await readFile(join(destination, 'two.jpg'), 'utf8')).toBe('two');
      expect(await readdir(join(dir, 'project'))).toEqual(['media']);
    });
  });

  it('reports a failure to remove the staging directory after commit', async () => {
    await withTempDir(async (dir) => {
      vi.resetModules();
      const cleanupError = new Error('directory is locked');
      vi.doMock('node:fs/promises', async (importOriginal) => {
        const actual = await importOriginal<typeof import('node:fs/promises')>();
        return {
          ...actual,
          rm: async () => {
            throw cleanupError;
          },
        };
      });
      try {
        const mocked = await import('../src/main/atomicFile');
        const source = join(dir, 'source-media');
        const destination = join(dir, 'project', 'media');
        await mkdir(source);
        await mkdir(join(dir, 'project'));
        await writeFile(join(source, 'one.jpg'), 'one');
        const failures: Array<{ path: string; error: unknown }> = [];
        const staged = await mocked.stageDirectoryCopy(source, destination, (path, error) =>
          failures.push({ path, error }),
        );
        await staged.commit(destination);
        expect(await readFile(join(destination, 'one.jpg'), 'utf8')).toBe('one');
        expect(failures).toHaveLength(1);
        expect(failures[0]?.error).toBe(cleanupError);
        expect(failures[0]?.path.endsWith('.tmp')).toBe(true);
      } finally {
        vi.doUnmock('node:fs/promises');
        vi.resetModules();
      }
    });
  });

  it('refuses to commit over an existing empty directory', async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, 'source-media');
      const destination = join(dir, 'project', 'media');
      await mkdir(source);
      await mkdir(join(dir, 'project'));
      await mkdir(destination);
      await writeFile(join(source, 'one.jpg'), 'one');

      const staged = await stageDirectoryCopy(source, destination);
      let created = false;
      await expect(
        staged.commit(destination, () => {
          created = true;
        }),
      ).rejects.toBeInstanceOf(DestinationDirectoryExistsError);
      expect(created).toBe(false);
      expect(await readdir(destination)).toEqual([]);
      await staged.discard();
      expect(await readdir(join(dir, 'project'))).toEqual(['media']);
    });
  });

  it('discards the staging directory without touching the destination', async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, 'source-media');
      const destination = join(dir, 'media');
      await mkdir(source);
      await writeFile(join(source, 'one.jpg'), 'one');

      const staged = await stageDirectoryCopy(source, destination);
      await staged.discard();

      expect(await readdir(dir)).toEqual(['source-media']);
    });
  });
});
