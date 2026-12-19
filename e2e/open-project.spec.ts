import { test, expect, type ElectronApplication } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { launchApp } from './launch';

test('a stale recent project is removed without opening the file dialog', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-e2e-recent-'));
  const userData = join(dir, 'user-data');
  mkdirSync(userData, { recursive: true });
  const projectPath = join(dir, 'old.doru');
  const db = new DatabaseSync(projectPath);
  db.exec('PRAGMA user_version = 999');
  db.close();
  writeFileSync(
    join(userData, 'recent.json'),
    `${JSON.stringify([{ path: projectPath, lastOpenedAt: new Date(0).toISOString() }], null, 2)}\n`,
  );

  let app: ElectronApplication | undefined;
  try {
    const launched = await launchApp({ userData });
    app = launched.app;
    const { page } = launched;
    await app.evaluate(({ dialog }) => {
      const calls: string[] = [];
      (globalThis as Record<string, unknown>)['__recentOpenCalls'] = calls;
      dialog.showOpenDialog = async () => {
        calls.push('open');
        return { canceled: true, filePaths: [] };
      };
      dialog.showMessageBox = async () => {
        calls.push('message');
        return { response: 0, checkboxChecked: false };
      };
    });

    const recentRow = page.getByRole('button', { name: /old/ });
    await expect(recentRow).toBeVisible();
    await recentRow.click();

    await expect(recentRow).toHaveCount(0);
    expect(await page.evaluate(() => window.doru.recentProjects())).toEqual([]);
    expect(
      await app.evaluate<string[]>(() => (globalThis as { __recentOpenCalls?: string[] }).__recentOpenCalls ?? []),
    ).toEqual([]);
  } finally {
    if (app !== undefined) {
      await app.close().catch(() => undefined);
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

test('creating a project refuses to replace an existing file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-e2e-create-'));
  const existingPath = join(dir, 'existing.doru');
  writeFileSync(existingPath, 'keep me');

  let app: ElectronApplication | undefined;
  try {
    const launched = await launchApp();
    app = launched.app;
    const { page } = launched;
    await app.evaluate(({ dialog }, filePath) => {
      const calls: string[] = [];
      (globalThis as Record<string, unknown>)['__createProjectCalls'] = calls;
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showMessageBox = async (...args: unknown[]) => {
        calls.push(JSON.stringify(args));
        return { response: 0, checkboxChecked: false };
      };
    }, existingPath);

    const result = await page.evaluate(() => window.doru.createProjectDialog());
    expect(result).toBeNull();
    expect(readFileSync(existingPath, 'utf8')).toBe('keep me');
    expect(await page.evaluate(() => window.doru.getCurrentProject())).toBeNull();
    const calls = await app.evaluate<string[]>(
      () => (globalThis as { __createProjectCalls?: string[] }).__createProjectCalls ?? [],
    );
    expect(calls.some((call) => call.includes('already exists'))).toBe(true);
  } finally {
    if (app !== undefined) {
      await app.close().catch(() => undefined);
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a project picked in the dialog is not reopened when it fails to load', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-e2e-open-'));
  const projectPath = join(dir, 'old.doru');
  // A file from a different build: the store refuses it before reading the
  // schema, so opening it fails the same way a real stale project does.
  const db = new DatabaseSync(projectPath);
  db.exec('PRAGMA user_version = 999');
  db.close();

  let app: ElectronApplication | undefined;
  try {
    const launched = await launchApp();
    app = launched.app;
    const { page } = launched;
    await app.evaluate(({ dialog }, filePath) => {
      const calls: string[] = [];
      (globalThis as Record<string, unknown>)['__openProjectCalls'] = calls;
      dialog.showOpenDialog = async () => {
        calls.push('open');
        return { canceled: false, filePaths: [filePath] };
      };
      dialog.showMessageBox = async (...args: unknown[]) => {
        calls.push(`message:${JSON.stringify(args)}`);
        return { response: 0, checkboxChecked: false };
      };
    }, projectPath);

    const result = await page.evaluate(() => window.doru.openProjectDialog());
    expect(result).toBeNull();

    const calls = await app.evaluate<string[]>(
      () => (globalThis as { __openProjectCalls?: string[] }).__openProjectCalls ?? [],
    );
    expect(calls.filter((call) => call === 'open')).toHaveLength(1);
    expect(calls.some((call) => call.startsWith('message:'))).toBe(true);
  } finally {
    if (app !== undefined) {
      await app.close().catch(() => undefined);
    }
    rmSync(dir, { recursive: true, force: true });
  }
});
