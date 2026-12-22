// Captures the store screenshots in distribution/metadata/screenshots and the
// README/website screenshot from a built desktop app. Build first, then run:
//   npm run build && node scripts/capture-screenshots.ts
// The app runs against throwaway temp dirs (isolated DORU_USER_DATA, seeded
// tree file), forces the English locale and explicit themes, and renders at
// 2x so the screenshots are deterministic and contain no user data.
/// <reference path="../apps/desktop/src/renderer/src/doru.d.ts" />

import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = resolve(root, 'apps/desktop');
const storeDir = resolve(root, 'distribution/metadata/screenshots');
const readmeShot = resolve(root, 'assets/screenshot.png');
const websiteShot = resolve(root, 'apps/website/public/screenshot.png');

/** Store screenshots are 1600x900 logical windows rendered at 2x (3200x1800). */
const STORE_SIZE = { width: 1600, height: 900 } as const;
/** The README/website screenshot uses the app's default logical window size. */
const SITE_SIZE = { width: 1280, height: 800 } as const;

interface ThemeFile {
  dark?: Record<string, string>;
  light?: Record<string, string>;
}

const DEFAULT_THEME = JSON.parse(readFileSync(resolve(root, 'themes', 'doru.json'), 'utf8')) as ThemeFile;

function themeCanvasColor(theme: 'dark' | 'light'): string {
  const color = DEFAULT_THEME[theme]?.['bg-canvas'];
  if (color === undefined) {
    throw new Error(`default theme is missing ${theme}.bg-canvas`);
  }
  return color;
}

const DEMO_PROVIDER_SETTINGS = {
  ai: {
    provider: 'ollama',
    providers: {
      ollama: {
        baseUrl: 'http://localhost:11434/v1',
        model: 'llama3.2',
      },
    },
  },
};

/**
 * The sample agent conversation rendered in the chat panel. The chat store is
 * plain JSONL in <userData>/sessions/<projectKeyHash>/, keyed by the exact
 * project path the app opens.
 */
const DEMO_CONVERSATION: Array<{
  type: 'user' | 'assistant';
  content: string;
  steps?: Array<Record<string, unknown>>;
}> = [
  { type: 'user', content: "Who were Petr's parents?" },
  {
    type: 'assistant',
    content:
      'His parents were **Ivan Ivanov** (1923–1998) and **Maria Ivanova** (1926–2004).\n\nPetr also had a sister, **Anna**.',
    steps: [{ type: 'toolCall', name: 'get_person', arguments: { id: 'I3' } }],
  },
  { type: 'user', content: 'What do we know about him?' },
  {
    type: 'assistant',
    content: 'Petr Ivanov was born in 1950 and died in 2018. He worked as a **railway engineer**.',
    steps: [{ type: 'toolCall', name: 'get_person', arguments: { id: 'I3' } }],
  },
  { type: 'user', content: 'Any sources?' },
  {
    type: 'assistant',
    content: 'His birth is cited to the *Parish Register* of St. Nicholas Church, page 12.',
  },
  { type: 'user', content: 'Did he have children?' },
  {
    type: 'assistant',
    content: 'Yes — two children with his wife **Elena Petrova**: **Sergei** (born 1975) and **Olga** (born 1978).',
    steps: [{ type: 'toolCall', name: 'get_person', arguments: { id: 'I3' } }],
  },
];

async function main() {
  mkdirSync(storeDir, { recursive: true });

  const userData = mkdtempSync(join(tmpdir(), 'doru-shots-data-'));
  const project = join(mkdtempSync(join(tmpdir(), 'doru-shots-')), 'Ivanov Family.doru');
  seedDemoProfile(userData, project);

  const app = await launchApp(userData, project);
  try {
    const page = await app.firstWindow();
    await captureProjectScreenshots(app, page, project);
  } finally {
    await app.close();
  }

  // Welcome screen (no open project) with a few recent projects.
  const welcomeData = mkdtempSync(join(tmpdir(), 'doru-shots-data-'));
  seedRecentProjects(welcomeData);
  const welcomeApp = await launchApp(welcomeData);
  try {
    const welcomePage = await welcomeApp.firstWindow();
    await welcomePage.getByRole('region', { name: 'Welcome' }).waitFor({ state: 'visible', timeout: 30_000 });
    await resizeWindow(welcomeApp, welcomePage, STORE_SIZE);
    await setTheme(welcomeApp, welcomePage, 'dark');
    await settle(welcomePage);
    await welcomePage.screenshot({ path: join(storeDir, 'welcome.png') });
  } finally {
    await welcomeApp.close();
  }

  console.log(`Screenshots written to ${storeDir} and ${readmeShot}`);
}

function seedDemoProfile(userData: string, project: string): void {
  writeFileSync(join(userData, 'settings.json'), `${JSON.stringify(DEMO_PROVIDER_SETTINGS, null, 2)}\n`);

  const hash = createHash('sha256').update(project).digest('hex').slice(0, 16);
  const dir = join(userData, 'sessions', hash);
  mkdirSync(dir, { recursive: true });
  const sessionId = 'demo-chat';
  const timestamp = 1760000000000;
  const index = {
    sessions: [{ id: sessionId, title: "Petr's family", createdAt: timestamp, updatedAt: timestamp }],
  };
  writeFileSync(join(dir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  const transcript = DEMO_CONVERSATION.map((line) => JSON.stringify(line)).join('\n');
  writeFileSync(join(dir, `${sessionId}.jsonl`), `${transcript}\n`);
}

function seedRecentProjects(userData: string): void {
  const recent = [
    {
      path: '/Users/ivan/Documents/Genealogy/Ivanov Family.doru',
      lastOpenedAt: '2026-12-15T10:24:00.000Z',
    },
    {
      path: '/Users/ivan/Documents/Genealogy/Petrov Family.doru',
      lastOpenedAt: '2026-12-12T18:05:00.000Z',
    },
    {
      path: '/Users/ivan/Documents/Genealogy/Smirnov Family.doru',
      lastOpenedAt: '2026-12-08T09:42:00.000Z',
    },
  ];
  writeFileSync(join(userData, 'recent.json'), `${JSON.stringify(recent, null, 2)}\n`);
}

function launchApp(userData: string, project?: string): Promise<ElectronApplication> {
  const args = ['.', '--lang=en-US', '--force-device-scale-factor=2'];
  if (project !== undefined) {
    args.push(project);
  }
  return electron.launch({
    args,
    cwd: appDir,
    env: { ...process.env, DORU_USER_DATA: userData },
  });
}

async function resizeWindow(
  app: ElectronApplication,
  page: Page,
  size: { width: number; height: number },
): Promise<void> {
  await app.evaluate(({ BrowserWindow }, { width, height }) => {
    BrowserWindow.getAllWindows()[0]?.setContentSize(width, height);
  }, size);
  await page.waitForFunction(({ width, height }) => window.innerWidth === width && window.innerHeight === height, size);
}

async function setTheme(app: ElectronApplication, page: Page, theme: 'dark' | 'light'): Promise<void> {
  await app.evaluate(({ nativeTheme }, value) => {
    nativeTheme.themeSource = value;
  }, theme);
  // Wait until the renderer has applied the default Dóru palette for the mode.
  await page.waitForFunction(
    (expected) => getComputedStyle(document.documentElement).getPropertyValue('--doru-bg-canvas').trim() === expected,
    themeCanvasColor(theme),
  );
}

async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(500);
}

async function captureProjectScreenshots(app: ElectronApplication, page: Page, project: string) {
  await page.getByRole('main').waitFor({ state: 'visible', timeout: 30_000 });
  await resizeWindow(app, page, STORE_SIZE);
  await setTheme(app, page, 'dark');

  // Store screenshots use the English base language; --lang=en-US makes the
  // renderer locale deterministic regardless of the machine's OS locale.
  const language = await page.evaluate(() => navigator.language);
  if (language !== 'en-US') {
    throw new Error(`expected en-US renderer locale, got ${language}`);
  }

  // Seed a three-generation family through the public tree APIs so the
  // screenshots show a real-looking tree and person record.
  await page.evaluate(async (projectPath) => {
    const addPerson = async (id: string, nameId: string, givenName: string, surname: string, sex: 'M' | 'F') => {
      await window.doru.addPerson(projectPath, {
        id,
        names: [{ id: nameId, givenName, surname }],
        sex,
        facts: [],
      });
    };
    const addFact = async (
      id: string,
      personId: string,
      type: 'BIRT' | 'DEAT' | 'OCCU',
      year?: number,
      value?: string,
      placeId?: string,
    ) => {
      await window.doru.addFact(projectPath, {
        id,
        personId,
        type,
        ...(year === undefined ? {} : { date: { kind: 'exact', component: { year } } }),
        ...(value === undefined ? {} : { value }),
        ...(placeId === undefined ? {} : { placeId }),
      });
    };

    await window.doru.addPlace(projectPath, { id: 'PL1', place: 'Moscow', country: 'Russia' });

    await addPerson('I1', 'N1', 'Ivan', 'Ivanov', 'M');
    await addPerson('I2', 'N2', 'Maria', 'Ivanova', 'F');
    await addPerson('I3', 'N3', 'Petr', 'Ivanov', 'M');
    await addPerson('I4', 'N4', 'Anna', 'Ivanova', 'F');
    await addPerson('I5', 'N5', 'Elena', 'Petrova', 'F');
    await addPerson('I6', 'N6', 'Sergei', 'Ivanov', 'M');
    await addPerson('I7', 'N7', 'Olga', 'Ivanova', 'F');

    await addFact('B1', 'I1', 'BIRT', 1923);
    await addFact('D1', 'I1', 'DEAT', 1998);
    await addFact('B2', 'I2', 'BIRT', 1926);
    await addFact('D2', 'I2', 'DEAT', 2004);
    await addFact('B3', 'I3', 'BIRT', 1950, undefined, 'PL1');
    await addFact('D3', 'I3', 'DEAT', 2018);
    await addFact('O1', 'I3', 'OCCU', undefined, 'Railway engineer');
    await addFact('B4', 'I4', 'BIRT', 1953);
    await addFact('B5', 'I5', 'BIRT', 1952);
    await addFact('D5', 'I5', 'DEAT', 2020);
    await addFact('B6', 'I6', 'BIRT', 1975);
    await addFact('B7', 'I7', 'BIRT', 1978);

    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['I1', 'I2'], children: ['I3', 'I4'] });
    await window.doru.addFamily(projectPath, { id: 'F2', partners: ['I3', 'I5'], children: ['I6', 'I7'] });

    await window.doru.addNote(projectPath, {
      id: 'NO1',
      text: 'Birth record found in the parish register.',
      targetType: 'person',
      targetId: 'I3',
    });
    await window.doru.addSource(
      projectPath,
      { id: 'S1', title: 'Parish Register', author: 'St. Nicholas Church' },
      'person',
      'I3',
      { page: 'p. 12', quality: 3 },
    );
    await window.doru.addTask(projectPath, {
      id: 'T1',
      text: 'Order birth record',
      targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'I3' }],
    });
  }, project);

  // Reload so the renderer reads the seeded tree and sample chat session.
  await page.reload();
  await page.getByRole('region', { name: 'Family Tree' }).waitFor({ state: 'visible', timeout: 20_000 });
  const chatLog = page.getByRole('log', { name: 'Agent Chat' });
  await chatLog.waitFor({ state: 'visible', timeout: 20_000 });
  await chatLog.getByRole('article', { name: 'Assistant' }).first().waitFor({ state: 'visible' });

  // Open Petr's editor from the People sidebar: this also focuses the tree on
  // him, giving both the editor and the canvas a full three-generation view.
  const activityBar = page.getByRole('navigation', { name: 'Activity bar' });
  await activityBar.getByRole('button', { name: 'People', exact: true }).click();
  const peopleList = page.getByRole('complementary', { name: 'People' }).getByRole('list');
  await peopleList.getByRole('button', { name: /Petr Ivanov/ }).click();
  await page.getByRole('region', { name: 'Person editor' }).waitFor({ state: 'visible' });

  // Open tabs of different entity types so the tab bar shows the workbench's
  // people, families, sources, places and tasks alongside the tree.
  await activityBar.getByRole('button', { name: 'Families', exact: true }).click();
  const familiesList = page.getByRole('complementary', { name: 'Families' }).getByRole('list');
  await familiesList.getByRole('button', { name: /Ivan Ivanov & Maria Ivanova/ }).click();
  await page.getByRole('tab', { name: /Ivan Ivanov & Maria Ivanova/ }).waitFor({ state: 'visible' });

  await activityBar.getByRole('button', { name: 'Sources', exact: true }).click();
  const sourcesList = page.getByRole('complementary', { name: 'Sources' }).getByRole('list');
  await sourcesList.getByRole('button', { name: /Parish Register/ }).click();
  await page.getByRole('tab', { name: 'Parish Register' }).waitFor({ state: 'visible' });

  await activityBar.getByRole('button', { name: 'Places', exact: true }).click();
  const placesList = page.getByRole('complementary', { name: 'Places' }).getByRole('list');
  await placesList.getByRole('button', { name: /Moscow, Russia/ }).click();
  await page.getByRole('tab', { name: 'Moscow, Russia' }).waitFor({ state: 'visible' });

  await activityBar.getByRole('button', { name: 'Tasks', exact: true }).click();
  const tasksList = page.getByRole('complementary', { name: 'Tasks' }).getByRole('list');
  await tasksList.getByRole('button', { name: /Order birth record/ }).click();
  await page.getByRole('tab', { name: 'Order birth record' }).waitFor({ state: 'visible' });

  // People sidebar with the tree and the other open tabs.
  await activityBar.getByRole('button', { name: 'People', exact: true }).click();
  await page.getByRole('tab', { name: 'Family Tree' }).click();
  await page.getByRole('region', { name: 'Family Tree' }).waitFor({ state: 'visible' });
  await fitAndZoom(page, 1.1);
  await settle(page);
  await page.screenshot({ path: join(storeDir, 'people.png') });

  // Person editor tab.
  await page.getByRole('tab', { name: 'Petr Ivanov' }).click();
  await page.getByRole('region', { name: 'Person editor' }).waitFor({ state: 'visible' });
  await settle(page);
  await page.screenshot({ path: join(storeDir, 'person.png') });

  // Full-width canvas with the tab bar and the sample agent chat.
  await activityBar.getByRole('button', { name: 'Family Tree', exact: true }).click();
  await page.getByRole('region', { name: 'Family Tree' }).waitFor({ state: 'visible' });
  await fitAndZoom(page, 1.1);
  await settle(page);
  await page.screenshot({ path: join(storeDir, 'tree.png') });

  // README/website screenshot: light theme, default window size, full-width
  // canvas focused on Petr.
  await resizeWindow(app, page, SITE_SIZE);
  await setTheme(app, page, 'light');
  await fitAndZoom(page, 1.1);
  await settle(page);
  await page.screenshot({ path: readmeShot, scale: 'css' });
  copyFileSync(readmeShot, websiteShot);
}

/** Resets the canvas viewport to fit the tree, then zooms around the center. */
async function fitAndZoom(page: Page, targetZoom: number): Promise<void> {
  await page.getByRole('button', { name: 'Fit to screen', exact: true }).click();
  await page.waitForTimeout(350);
  if (targetZoom === 1) {
    return;
  }
  // Use the canvas pinch/wheel zoom path to reach an arbitrary scale; the
  // Zoom in button only offers fixed 1.2x steps.
  await page.evaluate((zoom) => {
    const root = document.querySelector<HTMLElement>('[data-canvas-root]');
    if (!root) {
      throw new Error('tree canvas is not mounted');
    }
    const rect = root.getBoundingClientRect();
    const wheelFactor = navigator.userAgent.includes('Mac') ? 10 : 1;
    root.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: -Math.log2(zoom) / (0.002 * wheelFactor),
        deltaMode: 0,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    );
  }, targetZoom);
  await page.waitForTimeout(150);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
