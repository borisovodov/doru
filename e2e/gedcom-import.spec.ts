import { test, expect } from '@playwright/test';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchApp } from './launch';

const GEDCOM = ['0 HEAD', '1 GEDC', '2 VERS 7.0', '0 @I1@ INDI', '1 NAME Ivan /Ivanov/', '1 SEX M', '0 TRLR'].join(
  '\n',
);

test('opening a GEDCOM file opens a not-yet-saved project', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-ged-e2e-'));
  const gedPath = join(dir, 'Ivanov family.ged');
  writeFileSync(gedPath, GEDCOM, 'utf8');
  const { app, page } = await launchApp({ project: gedPath });

  // The window is bound to a not-yet-saved project carrying the file name.
  await expect(page.getByRole('banner')).toContainText('Ivanov family.ged •');
  const state = await page.evaluate(async () => {
    const binding = await window.doru.getCurrentProject();
    return binding;
  });
  expect(state).toMatchObject({ untitled: true, name: 'Ivanov family.ged' });
  expect(state?.path.startsWith('untitled:')).toBe(true);

  // The untitled project holds the imported tree: Ivan, male, from the
  // GEDCOM. The same runtime serves it, so edits work like on a saved file.
  const projectPath = state?.path;
  if (!projectPath) {
    throw new Error('no project binding');
  }
  await page.evaluate(
    async ({ projectPath }) => {
      const imported = await window.doru.listPersons(projectPath);
      if (imported.length !== 1) throw new Error(`expected 1 imported person, got ${imported.length}`);
      const [ivan] = imported;
      if (ivan?.names[0]?.givenName !== 'Ivan' || ivan.sex !== 'M') {
        throw new Error(`unexpected imported person: ${JSON.stringify(imported)}`);
      }
      await window.doru.addPerson(projectPath, {
        id: 'GED1',
        names: [
          {
            id: 'GEDN1',
            givenName: 'Stub',
            surname: 'Imported',
          },
        ],
        sex: 'U',
        facts: [],
      });
      const after = await window.doru.treeStats(projectPath);
      if (after.persons !== 2) throw new Error(`expected 2 persons, got ${after.persons}`);
    },
    { projectPath },
  );

  // The save action is offered for unsaved projects.
  await expect(page.getByRole('banner').getByRole('button', { name: 'Save' })).toBeVisible();

  await app.close();
});

test('saving an imported project refuses to replace an existing file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-ged-save-e2e-'));
  const gedPath = join(dir, 'Ivanov family.ged');
  const existingPath = join(dir, 'existing.doru');
  writeFileSync(gedPath, GEDCOM, 'utf8');
  writeFileSync(existingPath, 'keep me');
  const heldOpen = openSync(existingPath, 'r+');

  let app: Awaited<ReturnType<typeof launchApp>>['app'] | undefined;
  try {
    const launched = await launchApp({ project: gedPath });
    app = launched.app;
    const { page } = launched;
    await expect(page.getByRole('banner')).toContainText('Ivanov family.ged •');
    const binding = await page.evaluate(() => window.doru.getCurrentProject());
    const projectPath = binding?.path;
    if (!projectPath) {
      throw new Error('no project binding');
    }

    await app.evaluate(({ dialog }, filePath) => {
      const calls: string[] = [];
      (globalThis as Record<string, unknown>)['__saveProjectCalls'] = calls;
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showMessageBox = async (...args: unknown[]) => {
        calls.push(JSON.stringify(args));
        return { response: 0, checkboxChecked: false };
      };
    }, existingPath);

    const result = await page.evaluate((path) => window.doru.saveProject(path), projectPath);
    expect(result).toBeNull();
    expect(readFileSync(existingPath, 'utf8')).toBe('keep me');
    expect(await page.evaluate(() => window.doru.getCurrentProject())).toMatchObject({
      path: projectPath,
      untitled: true,
    });
    await expect(page.getByRole('banner')).toContainText('Ivanov family.ged •');
    const calls = await app.evaluate<string[]>(
      () => (globalThis as { __saveProjectCalls?: string[] }).__saveProjectCalls ?? [],
    );
    expect(calls.some((call) => call.includes('already exists'))).toBe(true);
  } finally {
    closeSync(heldOpen);
    if (app !== undefined) {
      await app.close().catch(() => undefined);
    }
    rmSync(dir, { recursive: true, force: true });
  }
});
