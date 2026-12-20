import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModelDownloadError, downloadModel } from '../src';

const verifyReadHook = vi.hoisted(() => ({ onFirstChunk: null as (() => void) | null }));
const removeHook = vi.hoisted(() => ({ onRemove: null as (() => void) | null }));

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    async rm(...args: Parameters<typeof actual.rm>) {
      if (existsSync(String(args[0]))) {
        removeHook.onRemove?.();
      }
      return actual.rm(...args);
    },
  };
});

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    createReadStream(...args: Parameters<typeof actual.createReadStream>) {
      const stream = actual.createReadStream(...args);
      const hook = verifyReadHook.onFirstChunk;
      if (hook === null) {
        return stream;
      }
      const iterate = stream[Symbol.asyncIterator].bind(stream);
      let fired = false;
      Object.defineProperty(stream, Symbol.asyncIterator, {
        configurable: true,
        value: async function* () {
          for await (const chunk of iterate()) {
            if (!fired) {
              fired = true;
              hook();
            }
            yield chunk;
          }
        },
      });
      return stream;
    },
  };
});

const PAYLOAD = randomBytes(64 * 1024);
const PAYLOAD_SHA = createHash('sha256').update(PAYLOAD).digest('hex');

describe('downloadModel edge cases', () => {
  const dirs: string[] = [];

  async function makeDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'doru-dl2-'));
    dirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    verifyReadHook.onFirstChunk = null;
    removeHook.onRemove = null;
    await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  function options(dir: string, overrides: Partial<Parameters<typeof downloadModel>[0]> = {}) {
    return {
      url: 'http://127.0.0.1:1/model.gguf',
      destination: join(dir, 'model.gguf'),
      expectedSize: PAYLOAD.length,
      expectedSha256: PAYLOAD_SHA,
      ...overrides,
    };
  }

  it('renames a complete verified partial into place without a network request', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'model.gguf.part'), PAYLOAD);

    await downloadModel(options(dir, { url: 'http://127.0.0.1:1/model.gguf' }));

    expect((await readFile(join(dir, 'model.gguf'))).equals(PAYLOAD)).toBe(true);
    expect(existsSync(join(dir, 'model.gguf.part'))).toBe(false);
  });

  it('honors cancellation while verifying a complete partial', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'model.gguf.part'), PAYLOAD);
    const controller = new AbortController();
    verifyReadHook.onFirstChunk = () => controller.abort();

    await expect(downloadModel(options(dir, { signal: controller.signal }))).rejects.toMatchObject<
      Pick<ModelDownloadError, 'code'>
    >({ code: 'aborted' });
    expect(existsSync(join(dir, 'model.gguf'))).toBe(false);
    expect(existsSync(join(dir, 'model.gguf.part'))).toBe(true);
  });

  it('reports cancellation while removing a corrupt download', async () => {
    const dir = await makeDir();
    const server = createHttpServer((_req, res) => {
      res.writeHead(200, { 'content-length': String(PAYLOAD.length) });
      res.end(PAYLOAD);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = address !== null && typeof address === 'object' ? address.port : 0;
    const controller = new AbortController();
    removeHook.onRemove = () => controller.abort();

    try {
      await expect(
        downloadModel(
          options(dir, {
            url: `http://127.0.0.1:${port}/model.gguf`,
            expectedSha256: '0'.repeat(64),
            signal: controller.signal,
          }),
        ),
      ).rejects.toMatchObject<Pick<ModelDownloadError, 'code'>>({ code: 'aborted' });
    } finally {
      removeHook.onRemove = null;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    expect(existsSync(join(dir, 'model.gguf'))).toBe(false);
    expect(existsSync(join(dir, 'model.gguf.part'))).toBe(false);
  });

  it('drops a wrong-hash partial and downloads from scratch', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'model.gguf.part'), randomBytes(PAYLOAD.length));
    // The part has the right size but the wrong bytes: it is removed and the
    // download restarts (the fetch itself fails here — connection refused —
    // but the partial must be gone before it).
    await expect(downloadModel(options(dir))).rejects.toBeTruthy();
    expect(existsSync(join(dir, 'model.gguf.part'))).toBe(false);
  });

  it('drops an oversized partial and restarts', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'model.gguf.part'), Buffer.concat([PAYLOAD, Buffer.from('extra')]));

    await expect(downloadModel(options(dir))).rejects.toBeTruthy();
    expect(existsSync(join(dir, 'model.gguf.part'))).toBe(false);
  });

  it('wraps a pre-aborted signal as an aborted error', async () => {
    const dir = await makeDir();
    const controller = new AbortController();
    controller.abort();

    await expect(downloadModel(options(dir, { signal: controller.signal }))).rejects.toMatchObject<
      Pick<ModelDownloadError, 'code'>
    >({ code: 'aborted' });
  });

  it('reports HTTP 416 when the resume point is past the end', async () => {
    const dir = await makeDir();
    // A full-size but corrupt partial is dropped first; the retry without
    // Range still returns 416 because the server counts the request as
    // out-of-range.
    const server = createHttpServer((_req, res) => {
      res.writeHead(416);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = address !== null && typeof address === 'object' ? address.port : 0;

    try {
      await expect(downloadModel(options(dir, { url: `http://127.0.0.1:${port}/model.gguf` }))).rejects.toMatchObject<
        Pick<ModelDownloadError, 'code'>
      >({ code: 'http' });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('rejects unexpected HTTP statuses', async () => {
    const dir = await makeDir();
    const server = createHttpServer((_req, res) => {
      res.writeHead(500);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = address !== null && typeof address === 'object' ? address.port : 0;

    try {
      await expect(downloadModel(options(dir, { url: `http://127.0.0.1:${port}/model.gguf` }))).rejects.toMatchObject<
        Pick<ModelDownloadError, 'code'>
      >({ code: 'http' });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
