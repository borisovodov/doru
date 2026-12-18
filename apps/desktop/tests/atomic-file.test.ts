import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assertNoSqliteSidecars,
  atomicCreateFile,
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
  it('stages files and commits them with a rename', async () => {
    await withTempDir(async (dir) => {
      const source = join(dir, 'source-media');
      const destination = join(dir, 'project', 'media');
      await mkdir(source);
      await mkdir(join(dir, 'project'));
      await writeFile(join(source, 'one.jpg'), 'one');
      await writeFile(join(source, 'two.jpg'), 'two');

      const staged = await stageDirectoryCopy(source, destination);
      expect(staged.path).not.toBe(destination);
      await staged.commit(destination);

      expect(await readFile(join(destination, 'one.jpg'), 'utf8')).toBe('one');
      expect(await readFile(join(destination, 'two.jpg'), 'utf8')).toBe('two');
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
