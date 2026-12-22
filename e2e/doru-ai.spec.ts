// The Dóru AI offline assistant: the settings wizard step (download with
// resume and cancel, the installed/remove state) and the chat gate. The
// download is pointed at a local throttled server with a small payload via
// the DORU_AI_DOWNLOAD_URL / DORU_AI_MODEL_SHA256 / DORU_AI_MODEL_SIZE_BYTES
// hooks (see apps/desktop/src/main/local-model.ts) — the real 6 GB model
// never enters CI. The installed state uses a sparse file of the manifest
// size, so no real weights are needed either.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createServer as createHttpServer, type Server } from 'node:http';
import { mkdirSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DORU_AI_MODEL } from '@doru/ai';
import { launchApp, openProject } from './launch';

interface ModelServer {
  port: number;
  sha256: string;
  size: number;
  rangeRequests: string[];
  requestCount: () => number;
  close: () => Promise<void>;
}

/**
 * Serves a 512 KiB payload with a short drip, honoring single-range requests
 * (resume). The drip only has to keep the progress bar observable long enough
 * to cancel and to leave a non-empty .part for the Range resume: a fast local
 * transfer would finish before the test could click. Eight 50 ms chunks give
 * that window without dominating the suite.
 */
function startModelServer(chunkSize = 64 * 1024, chunkCount = 8, delayMs = 50): Promise<ModelServer> {
  const payload = randomBytes(chunkSize * chunkCount);
  const sha256 = createHash('sha256').update(payload).digest('hex');
  const rangeRequests: string[] = [];
  let requests = 0;
  const server: Server = createHttpServer((req, res) => {
    requests += 1;
    const range = req.headers.range;
    if (range !== undefined) {
      rangeRequests.push(range);
    }
    let start = 0;
    if (range !== undefined) {
      const match = /^bytes=(\d+)-$/.exec(range);
      if (match === null || Number(match[1]) >= payload.length) {
        res.writeHead(416);
        res.end();
        return;
      }
      start = Number(match[1]);
      res.writeHead(206, {
        'content-range': `bytes ${start}-${payload.length - 1}/${payload.length}`,
        'content-length': String(payload.length - start),
      });
    } else {
      res.writeHead(200, { 'content-length': String(payload.length) });
    }
    let offset = start;
    const tick = () => {
      if (offset >= payload.length) {
        res.end();
        return;
      }
      const end = Math.min(offset + chunkSize, payload.length);
      res.write(payload.subarray(offset, end));
      offset = end;
      setTimeout(tick, delayMs);
    };
    tick();
    req.on('close', () => {
      if (!res.writableEnded) {
        res.destroy();
      }
    });
  });
  return new Promise((resolveServer) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = address !== null && typeof address === 'object' ? address.port : 0;
      resolveServer({
        port,
        sha256,
        size: payload.length,
        rangeRequests,
        requestCount: () => requests,
        close: () =>
          new Promise((resolveClose) => {
            server.close(() => resolveClose());
            // The app's fetch keeps the response socket alive; waiting for
            // the keep-alive timeout would add seconds to every download test.
            server.closeAllConnections();
          }),
      });
    });
  });
}

function modelDownloadEnv(model: ModelServer, ramGb = '16'): Record<string, string> {
  return {
    DORU_AI_DOWNLOAD_URL: `http://127.0.0.1:${model.port}/model.gguf`,
    DORU_AI_MODEL_SHA256: model.sha256,
    DORU_AI_MODEL_SIZE_BYTES: String(model.size),
    DORU_AI_RAM_GB: ramGb,
  };
}

async function openSettings(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('region', { name: 'Settings' });
  await expect(settings.getByLabel('Provider')).toBeVisible();
  return settings;
}

test('the Dóru AI step downloads, resumes, and removes the model', async () => {
  const model = await startModelServer();
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-model-'));

  const { app, page } = await launchApp({
    userData,
    env: modelDownloadEnv(model),
  });

  try {
    const settings = await openSettings(page);

    // The fresh install lands on Dóru AI with the download button.
    await expect(settings.getByLabel('Provider')).toHaveValue('doru');
    await expect(settings.getByRole('button', { name: 'Download', exact: true })).toBeVisible();

    // Start the download and cancel it once the first bytes arrived.
    await settings.getByRole('button', { name: 'Download', exact: true }).click();
    const progress = settings.getByRole('progressbar');
    await expect(progress).toBeVisible();
    await expect
      .poll(async () => progress.evaluate((el) => (el as HTMLProgressElement).value), { timeout: 10_000 })
      .toBeGreaterThan(0);
    await settings.getByRole('button', { name: 'Cancel download' }).click();
    await expect(settings.getByRole('button', { name: 'Download', exact: true })).toBeVisible();

    // Download again: the partial file resumes via a Range request, the
    // payload verifies, and the installed state appears.
    await settings.getByRole('button', { name: 'Download', exact: true }).click();
    await expect(settings.getByRole('button', { name: 'Remove model' })).toBeVisible({ timeout: 30_000 });
    expect(model.rangeRequests.filter((range) => range.startsWith('bytes=')).length).toBeGreaterThan(0);

    const modelPath = join(userData, 'models', DORU_AI_MODEL.file);
    expect(statSync(modelPath).size).toBe(model.size);

    // Remove the model: the download button returns and the file is gone.
    await settings.getByRole('button', { name: 'Remove model' }).click();
    await expect(settings.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
    expect(() => statSync(modelPath)).toThrow();
  } finally {
    await model.close();
    await app.close();
  }
});

test('an installed model flips the configured gate and survives a restart', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-installed-'));
  // A sparse file of exactly the manifest size counts as installed: the
  // gate checks the size, not the contents.
  const modelPath = join(userData, 'models', DORU_AI_MODEL.file);
  mkdirSync(join(userData, 'models'), { recursive: true });
  execFileSync('truncate', ['-s', String(DORU_AI_MODEL.sizeBytes), modelPath]);

  const first = await launchApp({ userData });
  try {
    const settings = await openSettings(first.page);
    await expect(settings.getByRole('button', { name: 'Remove model' })).toBeVisible();
    await expect(settings.getByLabel('Provider')).toHaveValue('doru');
    const state = await first.page.evaluate(() => window.doru.getAiSettings());
    expect(state.configured).toBe(true);
  } finally {
    await first.app.close();
  }

  // A restart still sees the model (state derives from the file, not memory).
  const second = await launchApp({ userData });
  try {
    const settings = await openSettings(second.page);
    await expect(settings.getByRole('button', { name: 'Remove model' })).toBeVisible();
  } finally {
    await second.app.close();
  }
});

test('an older manifest model shows the update nudge and updates in place', async () => {
  const model = await startModelServer();
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-outdated-'));
  // A stale model from a previous release: right file name, wrong size.
  const modelPath = join(userData, 'models', DORU_AI_MODEL.file);
  mkdirSync(join(userData, 'models'), { recursive: true });
  execFileSync('truncate', ['-s', String(DORU_AI_MODEL.sizeBytes - 1), modelPath]);

  const { app, page } = await launchApp({
    userData,
    env: modelDownloadEnv(model),
  });

  try {
    const settings = await openSettings(page);

    // The stale file is not the current model: quiet nudge plus Update.
    await expect(settings.getByText('An updated model is available.')).toBeVisible();
    const update = settings.getByRole('button', { name: 'Update' });
    await expect(update).toBeVisible();

    // Updating downloads the current manifest entry and replaces the file;
    // the state then flips to the plain installed view.
    await update.click();
    await expect(settings.getByRole('button', { name: 'Remove model' })).toBeVisible({ timeout: 30_000 });
    expect(statSync(modelPath).size).toBe(model.size);
  } finally {
    await model.close();
    await app.close();
  }
});

test('a low-RAM host cannot update an outdated model', async () => {
  const model = await startModelServer();
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-low-ram-'));
  const modelPath = join(userData, 'models', DORU_AI_MODEL.file);
  mkdirSync(join(userData, 'models'), { recursive: true });
  execFileSync('truncate', ['-s', String(DORU_AI_MODEL.sizeBytes - 1), modelPath]);

  const { app, page } = await launchApp({
    userData,
    env: modelDownloadEnv(model, '8'),
  });

  try {
    const settings = await openSettings(page);
    await expect(settings.getByText('An updated model is available.')).toBeVisible();
    const update = settings.getByRole('button', { name: 'Update' });
    await expect(update).toBeVisible();
    await expect(update).toBeDisabled();
    await expect(settings.getByText(/Dóru AI needs at least 16 GB of RAM/)).toBeVisible();

    // Direct IPC is also refused by the main-process RAM guard.
    const state = await page.evaluate(() => window.doru.downloadDoruModel());
    expect(state).toMatchObject({ downloading: false, installed: false });
    expect(statSync(modelPath).size).toBe(DORU_AI_MODEL.sizeBytes - 1);
    expect(model.requestCount()).toBe(0);
  } finally {
    await model.close();
    await app.close();
  }
});

test('the chat setup downloads, cancels, and hands the sidebar over to the chat', async () => {
  const model = await startModelServer(64 * 1024, 12, 80);
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-chat-download-'));
  const project = join(mkdtempSync(join(tmpdir(), 'doru-e2e-chat-')), 'family.doru');
  const { app, page } = await launchApp({
    userData,
    env: modelDownloadEnv(model),
  });

  try {
    await openProject(page, project);
    const setup = page.getByRole('region', { name: 'Set up the AI agent' });
    await expect(setup.getByRole('button', { name: 'Download Dóru AI' })).toBeVisible();
    await expect(setup.getByText('or', { exact: true })).toBeVisible();
    await expect(setup.getByRole('button', { name: 'Open Settings' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0);

    // Starting the download hides the local button and the settings
    // alternative, leaving only progress and cancel.
    await setup.getByRole('button', { name: 'Download Dóru AI' }).click();
    const progress = setup.getByRole('progressbar');
    await expect(progress).toBeVisible();
    await expect(setup.getByRole('button', { name: 'Download Dóru AI' })).toHaveCount(0);
    await expect(setup.getByText('or', { exact: true })).toHaveCount(0);
    await expect(setup.getByRole('button', { name: 'Open Settings' })).toHaveCount(0);
    await expect
      .poll(async () => progress.evaluate((el) => (el as HTMLProgressElement).value), { timeout: 10_000 })
      .toBeGreaterThan(0);

    // Cancelling restores the full setup form.
    await setup.getByRole('button', { name: 'Cancel download' }).click();
    await expect(setup.getByRole('button', { name: 'Download Dóru AI' })).toBeVisible();
    await expect(setup.getByText('or', { exact: true })).toBeVisible();
    await expect(setup.getByRole('button', { name: 'Open Settings' })).toBeVisible();

    // A second attempt finishes the download and opens the chat directly.
    await setup.getByRole('button', { name: 'Download Dóru AI' }).click();
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible({ timeout: 30_000 });
    await expect(setup).toHaveCount(0);
  } finally {
    await model.close();
    await app.close();
  }
});

test('the chat stays gated until the model exists and links to Settings', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-chat-gate-'));
  const project = join(mkdtempSync(join(tmpdir(), 'doru-e2e-chat-')), 'family.doru');
  const { app, page } = await launchApp({ userData });
  try {
    await openProject(page, project);
    // Without the model the provider is not configured, so the chat shows
    // the setup placeholder instead of the input.
    const setup = page.getByRole('region', { name: 'Set up the AI agent' });
    await expect(setup).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0);

    await setup.getByRole('button', { name: 'Open Settings' }).click();
    await expect(page.getByLabel('Provider')).toBeVisible();
  } finally {
    await app.close();
  }
});

test('another unconfigured provider offers only the Settings action', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-chat-other-provider-'));
  const modelPath = join(userData, 'models', DORU_AI_MODEL.file);
  mkdirSync(join(userData, 'models'), { recursive: true });
  execFileSync('truncate', ['-s', String(DORU_AI_MODEL.sizeBytes), modelPath]);
  const project = join(mkdtempSync(join(tmpdir(), 'doru-e2e-chat-')), 'family.doru');
  const { app, page } = await launchApp({ userData });
  try {
    await openProject(page, project);
    await page.evaluate(() => window.doru.setAiSettings({ provider: 'ollama' }));

    // Even with Dóru AI installed, another unconfigured provider gets no
    // download or activation action here.
    const setup = page.getByRole('region', { name: 'Set up the AI agent' });
    await expect(
      setup.getByText('The selected AI assistant is not configured yet. Set it up in Settings.'),
    ).toBeVisible();
    await expect(setup.getByRole('button', { name: 'Open Settings' })).toBeVisible();
    await expect(setup.getByRole('button', { name: 'Download Dóru AI' })).toHaveCount(0);
    await expect(setup.getByText('or', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('concurrent download requests share one transfer and cancel stops it', async () => {
  const model = await startModelServer(64 * 1024, 12, 80);
  const userData = mkdtempSync(join(tmpdir(), 'doru-e2e-chat-concurrent-'));
  const { app, page } = await launchApp({
    userData,
    env: modelDownloadEnv(model),
  });
  try {
    const downloads = page.evaluate(async () => {
      const first = window.doru.downloadDoruModel();
      const second = window.doru.downloadDoruModel();
      return Promise.all([first, second]);
    });
    await expect.poll(() => model.requestCount()).toBe(1);
    await page.evaluate(() => window.doru.cancelDoruModelDownload());
    const states = await downloads;

    expect(model.requestCount()).toBe(1);
    for (const state of states) {
      expect(state).toMatchObject({ downloading: false, installed: false, error: 'aborted' });
    }
  } finally {
    await model.close();
    await app.close();
  }
});
