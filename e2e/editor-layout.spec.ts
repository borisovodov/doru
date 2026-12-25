import { test, expect } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchApp, openProject } from './launch';
import { seedFamilyTree } from './seed';

const personSectionNames = [
  'Details',
  'Events',
  'Facts',
  'Contacts',
  'Media',
  'Notes',
  'Source Citations',
  'Tasks',
] as const;

test('entity editors and settings fill the editor and use two columns only when wide', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-e2e-')), 'layout.doru');
  const { app, page } = await launchApp();
  await expect(page.getByRole('region', { name: 'Welcome' })).toBeVisible();

  await openProject(page, project);
  await seedFamilyTree(page, project);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Family Tree' })).toBeVisible();

  const setWindowWidth = async (width: number): Promise<void> => {
    await app.evaluate(({ BrowserWindow }, nextWidth) => {
      BrowserWindow.getAllWindows()[0]?.setSize(nextWidth, 900);
    }, width);
  };

  await page.getByRole('button', { name: 'People' }).click();
  const peopleList = page.getByRole('complementary', { name: 'People' }).getByRole('list');
  await peopleList.getByRole('button').first().click();
  const personEditor = page.getByRole('region', { name: 'Person editor' });
  await expect(personEditor).toBeVisible();

  const boxesOf = async (names: readonly string[]) => {
    const boxes: Array<{ name: string; x: number; y: number; width: number; height: number }> = [];
    for (const name of names) {
      const box = await personEditor.getByRole('region', { name, exact: true }).boundingBox();
      if (box !== null) {
        boxes.push({ name, ...box });
      }
    }
    return boxes;
  };

  await setWindowWidth(2200);
  await expect
    .poll(async () => {
      const pageBox = await personEditor.boundingBox();
      const boxes = await boxesOf(personSectionNames);
      if (pageBox === null || boxes.length !== personSectionNames.length) {
        return false;
      }
      const contentWidth = pageBox.width - 32;
      const expectedColumn = (contentWidth - 24) / 2;
      const columns = new Map<number, typeof boxes>();
      for (const box of boxes) {
        if (Math.abs(box.width - expectedColumn) >= 2) {
          return false;
        }
        const key = Math.round(box.x);
        columns.set(key, [...(columns.get(key) ?? []), box]);
      }
      if (columns.size !== 2) {
        return false;
      }
      let firstTop: number | undefined;
      for (const column of columns.values()) {
        column.sort((left, right) => left.y - right.y);
        const top = column[0]?.y;
        if (top === undefined) {
          return false;
        }
        firstTop ??= top;
        if (Math.abs(top - firstTop) >= 2) {
          return false;
        }
        for (let index = 1; index < column.length; index += 1) {
          const previous = column[index - 1];
          const current = column[index];
          if (previous === undefined || current === undefined) {
            return false;
          }
          const gap = current.y - (previous.y + previous.height);
          if (gap < 12 || gap > 16) {
            return false;
          }
        }
      }
      return true;
    })
    .toBe(true);

  await setWindowWidth(800);
  await expect
    .poll(async () => {
      const pageBox = await personEditor.boundingBox();
      const boxes = await boxesOf(personSectionNames);
      if (pageBox === null || boxes.length !== personSectionNames.length) {
        return false;
      }
      const contentWidth = pageBox.width - 32;
      return boxes.every((box, index) => {
        if (Math.abs(box.x - (pageBox.x + 16)) >= 2 || Math.abs(box.width - contentWidth) >= 2) {
          return false;
        }
        const previous = boxes[index - 1];
        if (previous === undefined) {
          return true;
        }
        const gap = box.y - (previous.y + previous.height);
        return gap >= 12 && gap <= 16;
      });
    })
    .toBe(true);

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const aiHeading = page.getByRole('heading', { name: 'AI Provider' });
  const themeHeading = page.getByRole('heading', { name: 'Theme' });
  const diagnosticsHeading = page.getByRole('heading', { name: 'Diagnostics' });
  await expect(themeHeading).toBeVisible();
  await expect(aiHeading).toBeVisible();

  await setWindowWidth(2200);
  await expect
    .poll(async () => {
      const aiBox = await aiHeading.boundingBox();
      const themeBox = await themeHeading.boundingBox();
      const diagnosticsBox = await diagnosticsHeading.boundingBox();
      if (aiBox === null || themeBox === null || diagnosticsBox === null) {
        return false;
      }
      return Math.abs(aiBox.y - themeBox.y) < 2 && themeBox.x > aiBox.x && diagnosticsBox.y > themeBox.y;
    })
    .toBe(true);

  await setWindowWidth(800);
  await expect
    .poll(async () => {
      const aiBox = await aiHeading.boundingBox();
      const themeBox = await themeHeading.boundingBox();
      const diagnosticsBox = await diagnosticsHeading.boundingBox();
      if (aiBox === null || themeBox === null || diagnosticsBox === null) {
        return false;
      }
      return themeBox.y > aiBox.y && diagnosticsBox.y > themeBox.y;
    })
    .toBe(true);

  await app.close();
});
