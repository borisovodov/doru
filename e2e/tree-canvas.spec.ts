import { test, expect, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchApp } from './launch';
import { seedFamilyTree } from './seed';

const CARD_WIDTH = 180;

/** Quick-add starts from the person menu, picks a role, then creates a new card. */
async function addRelative(page: Page, relation: 'Child' | 'Spouse' | 'Parent' | 'Sibling'): Promise<void> {
  await page.getByRole('button', { name: 'Add relative', exact: true }).click();
  await page.getByRole('menuitem', { name: relation, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Create new person', exact: true }).click();
}

/** The inline transform of the canvas world layer, including pan and zoom. */
async function canvasTransform(page: Page): Promise<string> {
  return page
    .locator('[data-canvas-item]')
    .first()
    .evaluate((element) => element.parentElement?.style.transform ?? '');
}

/** A card's screen bounding box; fails loudly when the card is not rendered. */
async function cardBox(page: Page, name: string): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.getByRole('group', { name, exact: true }).boundingBox();
  if (box === null) {
    throw new Error(`${name} is not rendered`);
  }
  return box;
}

/** Polls until the card is centered in the canvas at the given zoom width. */
async function expectCenteredAtZoom(page: Page, name: string, expectedWidth: number, timeout = 5_000): Promise<void> {
  const canvas = await page.getByRole('region', { name: 'Family Tree' }).boundingBox();
  if (canvas === null) {
    throw new Error('the tree canvas is not rendered');
  }
  await expect
    .poll(
      async () => {
        const box = await page.getByRole('group', { name, exact: true }).boundingBox();
        if (box === null) {
          return false;
        }
        const centeredX = Math.abs(box.x + box.width / 2 - (canvas.x + canvas.width / 2));
        const centeredY = Math.abs(box.y + box.height / 2 - (canvas.y + canvas.height / 2));
        return Math.abs(box.width - expectedWidth) < 0.5 && centeredX < 2 && centeredY < 2;
      },
      { timeout },
    )
    .toBe(true);
}

/** Whether a card's bounding box lies inside the visible tree canvas. */
async function expectInsideCanvas(page: Page, name: string): Promise<void> {
  await expect
    .poll(async () => {
      const canvas = await page.getByRole('region', { name: 'Family Tree' }).boundingBox();
      const box = await page.getByRole('group', { name, exact: true }).boundingBox();
      return (
        canvas !== null &&
        box !== null &&
        box.x >= canvas.x &&
        box.y >= canvas.y &&
        box.x + box.width <= canvas.x + canvas.width &&
        box.y + box.height <= canvas.y + canvas.height
      );
    })
    .toBe(true);
}

test('canvas editing cycle: add a child and undo', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-canvas-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });

  await seedFamilyTree(page, project);
  await page.reload();
  await expect(page.getByRole('group', { name: 'Ivan Ivanov', exact: true })).toBeVisible({ timeout: 20_000 });
  // The canvas has no chart switcher: ancestors and descendants are always shown.
  await expect(page.getByRole('button', { name: 'Descendants' })).toHaveCount(0);

  // Refocus on Ivan: his ancestors and descendants are always visible.
  await page.getByRole('group', { name: 'Ivan Ivanov', exact: true }).dblclick();
  await page.waitForTimeout(600);

  // Add a child to Ivan via the card toolbar: the new card edits in place.
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  const ibox = await ivan.boundingBox();
  await page.mouse.click(ibox!.x + ibox!.width / 2, ibox!.y + ibox!.height / 2);
  await addRelative(page, 'Child');
  const draftCard = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(draftCard).toBeVisible();
  const draftGroup = page.getByRole('group', { name: 'Add child', exact: true });
  // The editing card grows to fit the name fields and the sex selector.
  await expect
    .poll(async () => draftGroup.evaluate((element) => (element instanceof HTMLElement ? element.offsetHeight : 0)))
    .toBe(92);
  await draftCard.getByRole('textbox', { name: 'Given name' }).fill('TestKid');
  await draftCard.getByRole('button', { name: 'Female', exact: true }).click();
  await expect(draftCard.getByRole('button', { name: 'Female', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await draftCard.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('group', { name: 'TestKid', exact: true })).toBeVisible();

  const kid = await page.evaluate(async (p) => {
    const persons = await window.doru.listPersons(p);
    return persons.find((person) => person.names.some((name) => name.givenName === 'TestKid'));
  }, project);
  expect(kid).toBeDefined();
  expect(kid?.sex).toBe('F');
  expect(kid?.names[0]?.type).toBeUndefined();
  const kidId = kid?.id;
  const afterAdd = await page.evaluate((p) => window.doru.getFamilies(p), project);
  expect(afterAdd.find((family) => family.id === 'F1')?.children).toContain(kidId);

  // One undo removes the added person and the family link.
  await page.keyboard.press('Meta+z');
  await page.waitForTimeout(900);
  const afterUndo = await page.evaluate(async (p) => {
    const [persons, families] = await Promise.all([window.doru.listPersons(p), window.doru.getFamilies(p)]);
    return {
      exists: persons.some((person) => person.names.some((name) => name.givenName === 'TestKid')),
      children: families.find((family) => family.id === 'F1')?.children ?? [],
    };
  }, project);
  expect(afterUndo.exists).toBe(false);
  expect(afterUndo.children).not.toContain(kidId);

  await app.close();
});

test('links an existing person to a card through the search picker', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-link-existing-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    for (const [id, given, surname] of [
      ['I1', 'Ivan', 'Ivanov'],
      ['O1', 'Olga', 'Sokolova'],
    ] as const) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [{ id: `N-${id}`, givenName: given, surname }],
        sex: id === 'I1' ? 'M' : 'F',
        facts: [],
      });
    }
  }, project);
  await page.reload();

  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.click();
  await page.getByRole('button', { name: 'Add relative', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Child', exact: true }).click();
  await expect(page.getByRole('menu', { name: 'Add child', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Choose existing person…', exact: true }).click();

  const search = page.getByRole('textbox', { name: 'Search by name…', exact: true });
  await expect(search).toBeFocused();
  await search.fill('olga');
  await page.getByRole('menuitem', { name: 'Olga Sokolova', exact: true }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Olga Sokolova', exact: true })).toBeVisible();

  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  const linked = families.find((family) => family.children.includes('O1'));
  expect(linked?.partners).toContain('I1');

  // One undo removes the link without deleting either person.
  await page.keyboard.press('Meta+z');
  await expect
    .poll(async () => {
      const after = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
      return after.some((family) => family.children.includes('O1'));
    })
    .toBe(false);
  const persons = await page.evaluate((projectPath) => window.doru.listPersons(projectPath), project);
  expect(persons.some((person) => person.id === 'I1')).toBe(true);
  expect(persons.some((person) => person.id === 'O1')).toBe(true);

  await app.close();
});

test('adds a sibling to the parent family', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-sibling-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  await expect(petr).toBeVisible({ timeout: 20_000 });
  const box = await petr.boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await addRelative(page, 'Sibling');
  const draft = page.getByRole('form', { name: 'Add sibling', exact: true });
  await draft.getByRole('textbox', { name: 'Given name' }).fill('Sibling');
  await draft.getByRole('textbox', { name: 'Surname' }).fill('Ivanov');
  await draft.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('group', { name: 'Sibling Ivanov', exact: true })).toBeVisible();

  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  const sibling = await page.evaluate(async (projectPath) => {
    const persons = await window.doru.listPersons(projectPath);
    return persons.find((person) => person.names.some((name) => name.givenName === 'Sibling'))?.id;
  }, project);
  expect(families.find((family) => family.id === 'F1')?.children).toContain(sibling);
  await app.close();
});

test('the add-spouse draft does not cover the existing spouse card', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-spouse-draft-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  const maria = page.getByRole('group', { name: 'Maria Ivanova', exact: true });
  await expect(maria).toBeVisible({ timeout: 20_000 });

  const box = await ivan.boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await addRelative(page, 'Spouse');
  const draft = page.getByRole('form', { name: 'Add spouse', exact: true });
  await expect(draft).toBeVisible();

  const draftBox = await draft.boundingBox();
  const spouseBox = await maria.boundingBox();
  expect(draftBox).not.toBeNull();
  expect(spouseBox).not.toBeNull();
  const overlaps =
    draftBox!.x < spouseBox!.x + spouseBox!.width &&
    draftBox!.x + draftBox!.width > spouseBox!.x &&
    draftBox!.y < spouseBox!.y + spouseBox!.height &&
    draftBox!.y + draftBox!.height > spouseBox!.y;
  expect(overlaps).toBe(false);
  await app.close();
});

test('child and parent drafts stay clear of existing cards', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-draft-clearance-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();

  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  const maria = page.getByRole('group', { name: 'Maria Ivanova', exact: true });
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  await expect(petr).toBeVisible({ timeout: 20_000 });
  await ivan.dblclick();
  await page.waitForTimeout(600);

  const overlaps = (
    first: { x: number; y: number; width: number; height: number },
    second: { x: number; y: number; width: number; height: number },
  ): boolean =>
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y;

  const ivanBox = await ivan.boundingBox();
  await page.mouse.click(ivanBox!.x + ivanBox!.width / 2, ivanBox!.y + ivanBox!.height / 2);
  await addRelative(page, 'Child');
  const childForm = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(childForm).toBeVisible();
  const childDraft = page.getByRole('group', { name: 'Add child', exact: true });
  const childBox = await childDraft.boundingBox();
  const petrBox = await petr.boundingBox();
  expect(childBox).not.toBeNull();
  expect(petrBox).not.toBeNull();
  expect(overlaps(childBox!, petrBox!)).toBe(false);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await petr.click();
  await addRelative(page, 'Parent');
  const parentForm = page.getByRole('form', { name: 'Add parent', exact: true });
  await expect(parentForm).toBeVisible();
  const parentDraft = page.getByRole('group', { name: 'Add parent', exact: true });
  const parentBox = await parentDraft.boundingBox();
  const ivanAgain = await ivan.boundingBox();
  const mariaBox = await maria.boundingBox();
  expect(parentBox).not.toBeNull();
  expect(ivanAgain).not.toBeNull();
  expect(mariaBox).not.toBeNull();
  expect(overlaps(parentBox!, ivanAgain!)).toBe(false);
  expect(overlaps(parentBox!, mariaBox!)).toBe(false);
  await app.close();
});

test('a child draft keeps a single-parent connector clear', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-single-parent-draft-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'P',
      names: [
        {
          id: 'NP',
          givenName: 'Parent',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addPerson(projectPath, {
      id: 'C',
      names: [
        {
          id: 'NC',
          givenName: 'Child',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['P'], children: ['C'] });
  }, project);
  await page.reload();

  const parent = page.getByRole('group', { name: 'Parent One', exact: true });
  await expect(parent).toBeVisible({ timeout: 20_000 });
  await parent.dblclick();
  await page.waitForTimeout(600);
  await parent.click();
  await addRelative(page, 'Child');
  await expect(page.getByRole('form', { name: 'Add child', exact: true })).toBeVisible();
  const draft = page.getByRole('group', { name: 'Add child', exact: true });
  const draftBox = await draft.boundingBox();
  const parentBox = await parent.boundingBox();
  expect(draftBox).not.toBeNull();
  expect(parentBox).not.toBeNull();
  expect(draftBox!.x > parentBox!.x + parentBox!.width || draftBox!.x + draftBox!.width < parentBox!.x).toBe(true);
  await app.close();
});

test('shows side siblings and spouses and opens a union from its line', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-side-relatives-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    const persons = [
      ['G1', 'Grand', 'Father'],
      ['G2', 'Grand', 'Mother'],
      ['I1', 'Ivan', 'Ivanov'],
      ['I2', 'Sibling', 'Ivanov'],
      ['I3', 'Maria', 'Ivanova'],
      ['I4', 'Petr', 'Ivanov'],
      ['I5', 'Spouse', 'Sidorov'],
    ] as const;
    for (const [id, given, surname] of persons) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [
          {
            id: `N-${id}`,
            givenName: given,
            surname,
          },
        ],
        sex: id === 'G2' || id === 'I3' ? 'F' : 'M',
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['G1', 'G2'], children: ['I1', 'I2'] });
    await window.doru.addFamily(projectPath, { id: 'F2', partners: ['I1', 'I3'], children: ['I4'] });
    await window.doru.addFamily(projectPath, { id: 'F3', partners: ['I2', 'I5'], children: [] });
  }, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.dblclick();
  await page.waitForTimeout(500);

  await expect(page.getByRole('group', { name: 'Maria Ivanova', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Petr Ivanov', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Sibling Ivanov', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Grand Father', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Spouse Sidorov', exact: true })).toHaveCount(0);

  const unionLine = page.getByRole('button', { name: 'Ivan Ivanov & Maria Ivanova', exact: true });
  const point = await unionLine.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(0);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);
  expect(await unionLine.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('none');
  await page.getByRole('button', { name: 'Edit family', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Ivan Ivanov & Maria Ivanova' })).toBeVisible();
  await app.close();
});

test('routes partner lines around side spouses and keeps union clicks distinct', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-partner-route-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    const persons = [
      ['P', 'Pavel', 'Petrov', 'M'],
      ['W1', 'Anna', 'Ivanova', 'F'],
      ['W2', 'Bella', 'Petrova', 'F'],
      ['W3', 'Clara', 'Sidorova', 'F'],
    ] as const;
    for (const [id, given, surname, sex] of persons) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [
          {
            id: `N-${id}`,
            givenName: given,
            surname,
          },
        ],
        sex,
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['P', 'W1'], children: [] });
    await window.doru.addFamily(projectPath, { id: 'F2', partners: ['P', 'W2'], children: [] });
    await window.doru.addFamily(projectPath, { id: 'F3', partners: ['P', 'W3'], children: [] });
  }, project);
  await page.reload();

  const pavel = page.getByRole('group', { name: 'Pavel Petrov', exact: true });
  await expect(pavel).toBeVisible({ timeout: 20_000 });
  await pavel.dblclick();
  await page.waitForTimeout(500);

  const annaUnion = page.getByRole('button', { name: 'Pavel Petrov & Anna Ivanova', exact: true });
  const claraUnion = page.getByRole('button', { name: 'Pavel Petrov & Clara Sidorova', exact: true });
  await expect(annaUnion).toHaveCount(1);
  await expect(claraUnion).toHaveCount(1);

  // The P–W3 route used to run through the P–W1 gap and steal this click.
  const pavelBox = await pavel.boundingBox();
  await page.mouse.click(pavelBox!.x + pavelBox!.width + 8, pavelBox!.y + pavelBox!.height / 2);
  await expect(annaUnion).toHaveAttribute('aria-pressed', 'true');
  await expect(claraUnion).toHaveAttribute('aria-pressed', 'false');

  // The middle of the detour lane belongs to P–W3.
  const point = await claraUnion.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(path.getTotalLength() / 2);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);
  await expect(claraUnion).toHaveAttribute('aria-pressed', 'true');
  await expect(annaUnion).toHaveAttribute('aria-pressed', 'false');
  await app.close();
});

test('asks which union when adding a child to a person with several unions', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-multi-union-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    const persons = [
      ['I1', 'Ivan', 'Ivanov'],
      ['I2', 'Maria', 'Ivanova'],
      ['I3', 'Olga', 'Ivanova'],
      ['K1', 'Child', 'One'],
      ['K2', 'Child', 'Two'],
    ] as const;
    for (const [id, given, surname] of persons) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [
          {
            id: `N-${id}`,
            givenName: given,
            surname,
          },
        ],
        sex: id === 'I2' || id === 'I3' ? 'F' : 'M',
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['I1', 'I2'], children: ['K1'] });
    await window.doru.addFamily(projectPath, { id: 'F2', partners: ['I1', 'I3'], children: ['K2'] });
  }, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.dblclick();
  await page.waitForTimeout(500);
  const box = await ivan.boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.getByRole('button', { name: 'Add relative', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Child', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu', { name: 'Add child', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Create new person', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  const targetMenu = page.getByRole('menu', { name: 'Add child with', exact: true });
  await expect(targetMenu).toBeVisible();
  const maria = targetMenu.getByRole('menuitem', { name: 'Maria Ivanova', exact: true });
  await expect(maria).toBeFocused();

  // Stepping through the menu must not let clicks reach the canvas pane
  // handler and clear the selection.
  await page.getByText('Add child with', { exact: true }).click();
  await expect(targetMenu).toBeVisible();
  await maria.focus();

  // Panning the canvas moves the anchored step panel; it must stay open and
  // keep focus on the chosen row.
  await page.mouse.move(120, 600);
  await page.mouse.wheel(0, 120);
  await expect(targetMenu).toBeVisible();
  await expect(maria).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(targetMenu.getByRole('menuitem', { name: 'Olga Ivanova', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  const draft = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(draft).toBeVisible();
  await draft.getByRole('textbox', { name: 'Given name' }).fill('Third');
  await draft.getByRole('textbox', { name: 'Surname' }).fill('Ivanov');
  await draft.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('group', { name: 'Third Ivanov', exact: true })).toBeVisible();

  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  const children = families.find((family) => family.id === 'F2')?.children ?? [];
  const third = await page.evaluate(async (projectPath) => {
    const persons = await window.doru.listPersons(projectPath);
    return persons.find((person) => person.names.some((name) => name.givenName === 'Third'))?.id;
  }, project);
  expect(children).toContain(third);
  await app.close();
});

test('union toolbar adds a child under the union line and offers only Child for a couple', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-union-child-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    for (const [id, given, surname] of [
      ['A', 'Ada', 'One'],
      ['B', 'Bert', 'One'],
    ] as const) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [
          {
            id: `N-${id}`,
            givenName: given,
            surname,
          },
        ],
        sex: 'U',
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['A', 'B'], children: [] });
  }, project);
  await page.reload();

  const ada = page.getByRole('group', { name: 'Ada One', exact: true });
  const bert = page.getByRole('group', { name: 'Bert One', exact: true });
  await expect(ada).toBeVisible({ timeout: 20_000 });
  await ada.dblclick();
  await page.waitForTimeout(500);

  const adaBox = await ada.boundingBox();
  const bertBox = await bert.boundingBox();
  expect(adaBox).not.toBeNull();
  expect(bertBox).not.toBeNull();
  const unionPoint = {
    x: (adaBox!.x + adaBox!.width / 2 + bertBox!.x + bertBox!.width / 2) / 2,
    y: adaBox!.y + adaBox!.height / 2,
  };
  await page.mouse.click(unionPoint.x, unionPoint.y);

  await page.getByRole('button', { name: 'Add to family', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Child', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Spouse', exact: true })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Child', exact: true }).click();
  await expect(page.getByRole('menu', { name: 'Add child', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Create new person', exact: true }).click();

  const form = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(form).toBeVisible();
  const draft = page.getByRole('group', { name: 'Add child', exact: true });
  const draftBox = await draft.boundingBox();
  expect(draftBox).not.toBeNull();
  // The draft sits under the union point, not under either partner card.
  expect(Math.abs(draftBox!.x + draftBox!.width / 2 - unionPoint.x)).toBeLessThan(3);
  expect(draftBox!.y).toBeGreaterThanOrEqual(adaBox!.y + adaBox!.height);

  await form.getByRole('textbox', { name: 'Given name' }).fill('Kid');
  await form.getByRole('textbox', { name: 'Surname' }).fill('One');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('group', { name: 'Kid One', exact: true })).toBeVisible();

  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  const kidId = await page.evaluate(async (projectPath) => {
    const persons = await window.doru.listPersons(projectPath);
    return persons.find((person) => person.names.some((name) => name.givenName === 'Kid'))?.id;
  }, project);
  expect(families.find((family) => family.id === 'F1')?.children).toContain(kidId);
  await app.close();
});

test('union toolbar links an existing person as a child', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-union-link-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    for (const [id, givenName, surname, sex] of [
      ['A', 'Ada', 'One', 'F'],
      ['B', 'Bert', 'One', 'M'],
      ['N', 'Nina', 'New', 'F'],
    ] as const) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [{ id: `N-${id}`, givenName, surname }],
        sex,
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['A', 'B'], children: [] });
  }, project);
  await page.reload();

  const ada = page.getByRole('group', { name: 'Ada One', exact: true });
  await expect(ada).toBeVisible({ timeout: 20_000 });
  await ada.dblclick();
  await page.waitForTimeout(500);

  const unionLine = page.getByRole('button', { name: 'Bert One & Ada One', exact: true });
  const point = await unionLine.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(path.getTotalLength() / 2);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);

  await page.getByRole('button', { name: 'Add to family', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Child', exact: true }).click();
  await expect(page.getByRole('menu', { name: 'Add child', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Choose existing person…', exact: true }).click();
  const search = page.getByRole('textbox', { name: 'Search by name…', exact: true });
  await expect(search).toBeFocused();
  await search.fill('nina');
  await page.getByRole('menuitem', { name: 'Nina New', exact: true }).click();

  await expect(page.getByRole('menu')).toHaveCount(0);
  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  expect(families.find((family) => family.id === 'F1')?.children).toContain('N');
  await expect(page.getByRole('group', { name: 'Nina New', exact: true })).toBeVisible();
  await app.close();
});

test('union toolbar completes a single-parent family with a spouse', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-union-spouse-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'P',
      names: [
        {
          id: 'NP',
          givenName: 'Parent',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addPerson(projectPath, {
      id: 'C',
      names: [
        {
          id: 'NC',
          givenName: 'Child',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['P'], children: ['C'] });
  }, project);
  await page.reload();

  const parent = page.getByRole('group', { name: 'Parent One', exact: true });
  await expect(parent).toBeVisible({ timeout: 20_000 });
  await parent.dblclick();
  await page.waitForTimeout(500);

  const unionLine = page.getByRole('button', { name: 'Parent One', exact: true });
  const point = await unionLine.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(path.getTotalLength() / 2);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);

  await page.getByRole('button', { name: 'Add to family', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Child', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Spouse', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Spouse', exact: true }).click();
  await expect(page.getByRole('menu', { name: 'Add spouse', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Create new person', exact: true }).click();

  const form = page.getByRole('form', { name: 'Add spouse', exact: true });
  await expect(form).toBeVisible();
  await form.getByRole('textbox', { name: 'Given name' }).fill('Second');
  await form.getByRole('textbox', { name: 'Surname' }).fill('Parent');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('group', { name: 'Second Parent', exact: true })).toBeVisible();

  const families = await page.evaluate((projectPath) => window.doru.getFamilies(projectPath), project);
  const family = families.find((entry) => entry.id === 'F1');
  expect(family?.partners).toHaveLength(2);
  expect(family?.children).toContain('C');
  await app.close();
});

test('a parentless union has no add action, only edit', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-parentless-union-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'C',
      names: [
        {
          id: 'NC',
          givenName: 'Child',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addPerson(projectPath, {
      id: 'S',
      names: [
        {
          id: 'NS',
          givenName: 'Sibling',
          surname: 'One',
        },
      ],
      sex: 'U',
      facts: [],
    });
    await window.doru.addFamily(projectPath, { id: 'F1', partners: [], children: ['C', 'S'] });
  }, project);
  await page.reload();

  const child = page.getByRole('group', { name: 'Child One', exact: true });
  await expect(child).toBeVisible({ timeout: 20_000 });
  const unionLine = page.getByRole('button', { name: 'Child One …', exact: true });
  const point = await unionLine.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(path.getTotalLength() / 2);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);

  await expect(page.getByRole('button', { name: 'Edit family', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to family', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit family', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Child One …' })).toBeVisible();
  await app.close();
});

test('reveals a relative created outside the current view', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-reveal-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.dblclick();
  await page.waitForTimeout(500);
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  const box = await petr.boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await addRelative(page, 'Parent');
  const draft = page.getByRole('form', { name: 'Add parent', exact: true });
  await draft.getByRole('textbox', { name: 'Given name' }).fill('Step');
  await draft.getByRole('textbox', { name: 'Surname' }).fill('Parent');
  await draft.getByRole('button', { name: 'Save' }).click();
  const parent = page.getByRole('group', { name: 'Step Parent', exact: true });
  await expect(parent).toBeVisible();
  await expect(parent).toHaveAttribute('aria-current', 'true');
  await app.close();
});

test('shows one child card with two parent families', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-two-parents-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    const persons = [
      ['A', 'Ada', 'One'],
      ['B', 'Bert', 'One'],
      ['D', 'Dina', 'Two'],
      ['E', 'Emil', 'Two'],
      ['C', 'Child', 'Both'],
    ] as const;
    for (const [id, given, surname] of persons) {
      await window.doru.addPerson(projectPath, {
        id,
        names: [
          {
            id: `N-${id}`,
            givenName: given,
            surname,
          },
        ],
        sex: id === 'A' || id === 'D' ? 'F' : 'M',
        facts: [],
      });
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['A', 'B'], children: ['C'] });
    await window.doru.addFamily(projectPath, { id: 'F2', partners: ['D', 'E'], children: ['C'] });
  }, project);
  await page.reload();
  const child = page.getByRole('group', { name: 'Child Both', exact: true });
  await expect(child).toBeVisible({ timeout: 20_000 });
  await expect(child).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Ada One', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Bert One', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Dina Two', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Emil Two', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bert One & Ada One', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Emil Two & Dina Two', exact: true })).toBeVisible();
  await app.close();
});

test('the People sidebar opens a person without changing focus; the person header focuses the tree', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-sidebar-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivanCard = page.getByRole('group', { name: 'Ivan Ivanov', exact: true, includeHidden: true });
  const petrCard = page.getByRole('group', { name: 'Petr Ivanov', exact: true, includeHidden: true });
  const treeTab = page.getByRole('tab', { name: 'Family Tree' });
  const personTab = page.getByRole('tab', { name: /Ivan Ivanov/ });
  await expect(ivanCard).toBeVisible({ timeout: 20_000 });
  await expect(petrCard).toHaveAttribute('aria-current', 'true');

  // Zoom in first so the focus change must preserve the zoom after the tab
  // switch brings the hidden canvas back.
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect
    .poll(async () => Math.abs(((await ivanCard.boundingBox())?.width ?? 0) - CARD_WIDTH * 1.2) < 0.5)
    .toBe(true);

  // Open the People view and click Ivan in the sidebar list.
  await page.getByRole('button', { name: 'People' }).click();
  const peopleList = page.getByRole('complementary', { name: 'People' }).getByRole('list');
  await expect(peopleList.getByRole('button').first()).toBeVisible();
  await peopleList.getByRole('button', { name: /Ivan Ivanov/ }).click();

  // The person tab opens; the hidden canvas keeps its previous focus.
  await expect(personTab).toHaveAttribute('aria-selected', 'true');
  await expect(ivanCard).not.toHaveAttribute('aria-current', 'true');
  await expect(petrCard).toHaveAttribute('aria-current', 'true');

  // The header action focuses Ivan and activates the tree tab, keeping the person tab open.
  const editor = page.getByRole('region', { name: 'Person editor' });
  await editor.getByRole('button', { name: 'Focus on person', exact: true }).click();
  await expect(treeTab).toHaveAttribute('aria-selected', 'true');
  await expect(ivanCard).toHaveAttribute('aria-current', 'true');
  await expect(personTab).toBeVisible();
  await expectCenteredAtZoom(page, 'Ivan Ivanov', CARD_WIDTH * 1.2);
  await app.close();
});

test('the card toolbar focuses a non-focused card and hides the action on the focused card', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-card-focus-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  const focusButton = page.getByRole('button', { name: 'Focus on person', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await expect(petr).toHaveAttribute('aria-current', 'true');

  // The focused card has no focus action in its toolbar.
  await petr.click();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  await expect(focusButton).toHaveCount(0);

  // A non-focused card offers the action between Add relative and Edit.
  await ivan.click();
  await expect(focusButton).toBeVisible();
  const addRelativeBox = await page.getByRole('button', { name: 'Add relative', exact: true }).boundingBox();
  const focusBox = await focusButton.boundingBox();
  const editBox = await page.getByRole('button', { name: 'Edit', exact: true }).boundingBox();
  expect(addRelativeBox?.x).toBeLessThan(focusBox?.x ?? 0);
  expect(focusBox?.x).toBeLessThan(editBox?.x ?? 0);
  await focusButton.click();
  await expect(ivan).toHaveAttribute('aria-current', 'true');
  await expect(focusButton).toHaveCount(0);
  await app.close();
});

test('the first visible show centers the focused card at the default zoom', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-initial-camera-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.evaluate(async (projectPath) => {
    const addPerson = (id: string, givenName: string, sex: 'M' | 'F') =>
      window.doru.addPerson(projectPath, {
        id,
        names: [{ id: `N-${id}`, givenName, surname: 'Ivanov' }],
        sex,
        facts: [],
      });
    await addPerson('P1', 'Parent', 'M');
    await addPerson('P2', 'Other', 'F');
    const children: string[] = [];
    for (let index = 1; index <= 8; index += 1) {
      const id = `C${index}`;
      children.push(id);
      await addPerson(id, `Child${index}`, index % 2 === 0 ? 'F' : 'M');
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['P1', 'P2'], children });
  }, project);
  await page.reload();
  const focus = page.getByRole('group', { name: 'Child1 Ivanov', exact: true });
  await expect(focus).toBeVisible({ timeout: 20_000 });

  // The wide sibling row would force a whole-tree fit well below maxZoom, but
  // the opening camera shows the focused card centered at zoom 1 instead.
  await expectCenteredAtZoom(page, 'Child1 Ivanov', CARD_WIDTH);
  await app.close();
});

test('a focus change keeps the zoom and centers the focused card', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-focus-center-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await expect(petr).toHaveAttribute('aria-current', 'true');

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => Math.abs(((await ivan.boundingBox())?.width ?? 0) - CARD_WIDTH * 1.2) < 0.5).toBe(true);

  await ivan.click();
  await page.getByRole('button', { name: 'Focus on person', exact: true }).click();
  await expect(ivan).toHaveAttribute('aria-current', 'true');
  await expectCenteredAtZoom(page, 'Ivan Ivanov', CARD_WIDTH * 1.2);

  await petr.click();
  await page.getByRole('button', { name: 'Focus on person', exact: true }).click();
  await expect(petr).toHaveAttribute('aria-current', 'true');
  await expectCenteredAtZoom(page, 'Petr Ivanov', CARD_WIDTH * 1.2);
  await app.close();
});

test('a focus change centers the focus even when an open draft moves', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-focus-draft-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  await expect(petr).toBeVisible({ timeout: 20_000 });

  await petr.click();
  await addRelative(page, 'Child');
  await expect(page.getByRole('form', { name: 'Add child', exact: true })).toBeVisible();
  let zoomedWidth = CARD_WIDTH;
  for (let click = 0; click < 4; click += 1) {
    await page.getByRole('button', { name: 'Zoom in' }).click();
    zoomedWidth = Math.min(CARD_WIDTH * 2, zoomedWidth * 1.2);
    await expect.poll(async () => Math.abs((await cardBox(page, 'Petr Ivanov')).width - zoomedWidth) < 0.5).toBe(true);
  }

  await page.getByRole('group', { name: 'Maria Ivanova', exact: true }).dblclick();
  await expect(page.getByRole('group', { name: 'Maria Ivanova', exact: true })).toHaveAttribute('aria-current', 'true');
  await expectCenteredAtZoom(page, 'Maria Ivanova', zoomedWidth);
  await app.close();
});

test('adding a relative keeps the camera and reveals the selected card', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-add-keeps-camera-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.dblclick();
  await expect(ivan).toHaveAttribute('aria-current', 'true');
  await expectCenteredAtZoom(page, 'Ivan Ivanov', CARD_WIDTH);

  await ivan.click();
  await addRelative(page, 'Child');
  const form = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(form).toBeVisible();
  await form.getByRole('textbox', { name: 'Given name' }).fill('Kid');
  await form.getByRole('textbox', { name: 'Surname' }).fill('Ivanov');
  const transformBefore = await canvasTransform(page);
  const ivanBefore = await cardBox(page, 'Ivan Ivanov');
  await form.getByRole('button', { name: 'Save' }).click();

  const kid = page.getByRole('group', { name: 'Kid Ivanov', exact: true });
  await expect(kid).toBeVisible();
  await expectInsideCanvas(page, 'Kid Ivanov');
  // The new card becomes the selection: the card toolbar anchors to it.
  await expect
    .poll(async () => {
      const overlay = await page.locator('[data-canvas-overlay]').boundingBox();
      const box = await kid.boundingBox();
      return overlay !== null && box !== null && Math.abs(overlay.x + overlay.width / 2 - (box.x + box.width / 2)) < 2;
    })
    .toBe(true);
  expect(await canvasTransform(page)).toBe(transformBefore);
  expect(await cardBox(page, 'Ivan Ivanov')).toEqual(ivanBefore);
  await app.close();
});

test('reveals a linked card that lands offscreen without changing zoom', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-offscreen-reveal-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'N1',
      names: [{ id: 'N-N1', givenName: 'Nina', surname: 'New' }],
      sex: 'F',
      facts: [],
    });
  }, project);
  await page.reload();
  const petr = page.getByRole('group', { name: 'Petr Ivanov', exact: true });
  await expect(petr).toBeVisible({ timeout: 20_000 });
  await expect(petr).toHaveAttribute('aria-current', 'true');

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect
    .poll(async () => Math.abs((await cardBox(page, 'Petr Ivanov')).width - CARD_WIDTH * 1.2) < 0.5)
    .toBe(true);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const zoomedWidth = CARD_WIDTH * 1.44;
  await expect.poll(async () => Math.abs((await cardBox(page, 'Petr Ivanov')).width - zoomedWidth) < 0.5).toBe(true);

  // Pan Petr near the left edge so the new sibling card lands outside the canvas.
  const canvas = await page.getByRole('region', { name: 'Family Tree' }).boundingBox();
  if (canvas === null) {
    throw new Error('the tree canvas is not rendered');
  }
  const petrBox = await cardBox(page, 'Petr Ivanov');
  const shift = petrBox.x + petrBox.width / 2 - (canvas.x + 140);
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height - 40);
  await page.mouse.wheel(shift / 0.5, 0);
  await expect
    .poll(async () => {
      const box = await cardBox(page, 'Petr Ivanov');
      return Math.abs(box.x + box.width / 2 - (canvas.x + 140)) < 3;
    })
    .toBe(true);

  const unionLine = page.getByRole('button', { name: 'Ivan Ivanov & Maria Ivanova', exact: true });
  const point = await unionLine.evaluate((element) => {
    const path = element as SVGPathElement;
    const local = path.getPointAtLength(path.getTotalLength() / 2);
    const matrix = path.getScreenCTM();
    return matrix === null
      ? { x: 0, y: 0 }
      : {
          x: local.x * matrix.a + local.y * matrix.c + matrix.e,
          y: local.x * matrix.b + local.y * matrix.d + matrix.f,
        };
  });
  await page.mouse.click(point.x, point.y);
  await page.getByRole('button', { name: 'Add to family', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Child', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Choose existing person…', exact: true }).click();
  const search = page.getByRole('textbox', { name: 'Search by name…', exact: true });
  await expect(search).toBeFocused();
  const transformBefore = await canvasTransform(page);
  await search.fill('nina');
  await page.getByRole('menuitem', { name: 'Nina New', exact: true }).click();

  const nina = page.getByRole('group', { name: 'Nina New', exact: true });
  await expect(nina).toBeVisible();
  await expectInsideCanvas(page, 'Nina New');
  await expect.poll(async () => (await canvasTransform(page)) !== transformBefore).toBe(true);
  await expect.poll(async () => Math.abs((await cardBox(page, 'Petr Ivanov')).width - zoomedWidth) < 0.5).toBe(true);
  await app.close();
});

test('the Fit button fits the whole tree', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-fit-button-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await ivan.boundingBox())?.width ?? 0).toBeGreaterThan(CARD_WIDTH + 1);
  await page.getByRole('button', { name: 'Fit to screen' }).click();
  await expect.poll(async () => Math.abs(((await ivan.boundingBox())?.width ?? 0) - CARD_WIDTH) < 0.5).toBe(true);
  const fittedIvan = await cardBox(page, 'Ivan Ivanov');
  const fittedPetr = await cardBox(page, 'Petr Ivanov');

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await ivan.boundingBox())?.width ?? 0).toBeGreaterThan(CARD_WIDTH + 1);

  await page.getByRole('button', { name: 'Fit to screen' }).click();
  await expect
    .poll(async () => {
      const box = await cardBox(page, 'Ivan Ivanov');
      return (
        Math.abs(box.width - CARD_WIDTH) < 0.5 &&
        Math.abs(box.x - fittedIvan.x) < 1 &&
        Math.abs(box.y - fittedIvan.y) < 1
      );
    })
    .toBe(true);
  await expect
    .poll(async () => {
      const box = await cardBox(page, 'Petr Ivanov');
      return Math.abs(box.x - fittedPetr.x) < 1 && Math.abs(box.y - fittedPetr.y) < 1;
    })
    .toBe(true);
  await app.close();
});

test('rename on the canvas and delete with undo from the person editor', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-ops-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  await expect(page.getByRole('group', { name: 'Ivan Ivanov', exact: true })).toBeVisible({ timeout: 20_000 });

  const clickCard = async (name: string) => {
    const card = page.getByRole('group', { name, exact: true });
    const box = await card.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.waitForTimeout(250);
  };

  // Rename Petr via the card toolbar: editing now happens in the person tab.
  await clickCard('Petr Ivanov');
  await page.getByRole('button', { name: 'Edit' }).click();
  const editor = page.getByRole('region', { name: 'Person editor' });
  await expect(editor).toBeVisible();
  await editor.getByRole('textbox', { name: 'Given name' }).first().fill('Petya');
  // Leaving the editor autosaves the rename.
  await page.getByRole('tab', { name: 'Family Tree' }).click();
  await expect(page.getByRole('group', { name: 'Petya Ivanov', exact: true })).toBeVisible();

  // Undo the rename.
  await page.keyboard.press('Meta+z');
  await expect(page.getByRole('group', { name: 'Petr Ivanov', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Petya Ivanov', exact: true })).toHaveCount(0);

  // Open Maria from the People sidebar, then focus her from the person header.
  await page.getByRole('button', { name: 'People' }).click();
  const peopleList = page.getByRole('complementary', { name: 'People' }).getByRole('list');
  await peopleList.getByRole('button', { name: /Maria Ivanova/ }).click();
  await page
    .getByRole('region', { name: 'Person editor' })
    .getByRole('button', { name: 'Focus on person', exact: true })
    .click();
  await expect(page.getByRole('group', { name: 'Maria Ivanova', exact: true })).toHaveAttribute('aria-current', 'true');
  await page.waitForTimeout(400);

  // The card toolbar no longer deletes; deletion lives in the person editor.
  await clickCard('Maria Ivanova');
  await expect(page.getByRole('button', { name: 'Delete person' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Link existing' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove from family' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit' }).click();
  const mariaEditor = page.getByRole('region', { name: 'Person editor' });
  await mariaEditor.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Maria Ivanova', exact: true })).toHaveCount(0);
  await page.keyboard.press('Meta+z');
  await page.getByRole('tab', { name: 'Family Tree' }).click();
  await expect(page.getByRole('group', { name: 'Maria Ivanova', exact: true })).toBeVisible();
  await expectCenteredAtZoom(page, 'Maria Ivanova', CARD_WIDTH);

  await app.close();
});

test('the canvas does not emit ResizeObserver loop or attribution warnings', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-canvas-errors-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') {
      warnings.push(message.text());
    }
  });
  await page.addInitScript(() => {
    const target = window as Window & { __resizeObserverErrors?: string[] };
    target.__resizeObserverErrors = [];
    const record = (message: string): void => {
      if (message.includes('ResizeObserver')) {
        target.__resizeObserverErrors?.push(message);
      }
    };
    window.addEventListener('error', (event) => {
      record(event.message);
    });
    window.addEventListener('unhandledrejection', (event) => {
      record(String(event.reason ?? ''));
    });
  });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  // The old attribution warning fired one second after mount.
  await page.waitForTimeout(1_500);

  // Backspace must not remove a selected card from the canvas only.
  await ivan.click();
  await page.keyboard.press('Backspace');
  await expect(ivan).toBeVisible();

  // Zoom, hide the tab, come back: the camera survives a tab switch.
  await page.getByRole('button', { name: 'Zoom in' }).click();
  let zoomed = await ivan.boundingBox();
  // Record the baseline only after the zoom transition has settled.
  await expect
    .poll(async () => {
      const next = await ivan.boundingBox();
      const settled =
        next !== null &&
        zoomed !== null &&
        Math.abs(next.width - zoomed.width) < 0.001 &&
        Math.abs(next.width - 216) < 0.01;
      if (next) {
        zoomed = next;
      }
      return settled;
    })
    .toBe(true);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Family Tree' }).click();
  await expect(ivan).toBeVisible();
  await expect
    .poll(async () => {
      const box = await ivan.boundingBox();
      return box === null ? null : { x: box.x, y: box.y, width: box.width, height: box.height };
    })
    .toEqual(zoomed);
  // Allow deferred warnings from the tab switch to reach the listener.
  await page.waitForTimeout(300);

  const errors = await page.evaluate(
    () => (window as Window & { __resizeObserverErrors?: string[] }).__resizeObserverErrors ?? [],
  );
  expect(errors).toEqual([]);
  expect(warnings.filter((warning) => warning.includes('attribution'))).toEqual([]);
  await app.close();
});

test('a card click tolerates tiny pointer movement and the platform zoom modifier zooms', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-canvas-click-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });

  // A normal click often moves the pointer by a pixel. It must still select
  // the card rather than being swallowed by the canvas pan gesture.
  const box = await ivan.boundingBox();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 1, y);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible();

  // React Flow treated Meta as the zoom modifier on macOS; the canvas keeps
  // that behaviour while Ctrl remains the modifier on other platforms.
  const zoomModifier = process.platform === 'darwin' ? 'Meta' : 'Control';
  const before = await ivan.boundingBox();
  await page.mouse.move(800, 450);
  await page.keyboard.down(zoomModifier);
  await page.mouse.wheel(0, -120);
  await page.keyboard.up(zoomModifier);
  await expect.poll(async () => (await ivan.boundingBox())?.width ?? 0).toBeGreaterThan(before!.width);

  await app.close();
});

test('trackpad panning continues when the pointer is over a card toolbar', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-overlay-wheel-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await seedFamilyTree(page, project);
  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  const box = await ivan.boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  const addRelativeButton = page.getByRole('button', { name: 'Add relative', exact: true });
  await expect(addRelativeButton).toBeVisible();
  const toolbarBox = await addRelativeButton.boundingBox();
  const before = (await ivan.boundingBox())?.y ?? 0;

  // Keep the pointer on the screen-space toolbar while scrolling. The overlay
  // must not swallow the wheel event; the card should still move with the canvas.
  await page.mouse.move(toolbarBox!.x + toolbarBox!.width / 2, toolbarBox!.y + toolbarBox!.height / 2);
  await page.mouse.wheel(0, 160);
  await expect.poll(async () => Math.abs(((await ivan.boundingBox())?.y ?? before) - before)).toBeGreaterThan(1);

  await app.close();
});

test('an empty tree shows an unfilled card that edits in place', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-empty-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });
  await page.reload();
  // The canvas shows the unfilled card; a click turns it into the editor.
  const draft = page.getByRole('group', { name: 'Add the first person', exact: true });
  await expect(draft).toBeVisible();
  await expectCenteredAtZoom(page, 'Add the first person', CARD_WIDTH);
  await draft.click();
  const form = page.getByRole('form', { name: 'Add the first person', exact: true });
  await expect(form).toBeVisible();
  await form.getByRole('textbox', { name: 'Given name' }).fill('Ivan Ivanov');
  await form.getByRole('button', { name: 'Save' }).click();
  // The person lands on the canvas; the draft card is gone.
  await expect(page.getByRole('group', { name: 'Ivan Ivanov', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Add the first person', exact: true })).toHaveCount(0);
  await app.close();
});

test('keeps a remaining draft visible after saving another relative', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-two-drafts-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });

  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'S1',
      names: [
        {
          id: 'N-S1',
          givenName: 'Solo',
          surname: 'Person',
        },
      ],
      sex: 'U',
      facts: [],
    });
  }, project);
  await page.reload();
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setSize(800, 400);
  });
  await page.waitForTimeout(300);

  const solo = page.getByRole('group', { name: 'Solo Person', exact: true });
  await expect(solo).toBeVisible({ timeout: 20_000 });
  await solo.click();
  await addRelative(page, 'Parent');
  const parentForm = page.getByRole('form', { name: 'Add parent', exact: true });
  await expect(parentForm).toBeVisible();
  await addRelative(page, 'Child');
  const childForm = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(childForm).toBeVisible();

  const parentGiven = parentForm.getByRole('textbox', { name: 'Given name' });
  await parentGiven.fill('Parent');
  // On the small test window the second draft may pan the parent form under
  // the tab bar; Enter submits the form without relying on the Save hit area.
  await parentGiven.press('Enter');
  await expect(parentForm).toHaveCount(0);

  const child = page.getByRole('group', { name: 'Add child', exact: true });
  await expect
    .poll(async () => {
      const canvas = await page.getByRole('region', { name: 'Family Tree' }).boundingBox();
      const box = await child.boundingBox();
      return (
        canvas !== null &&
        box !== null &&
        box.x >= canvas.x &&
        box.y >= canvas.y &&
        box.x + box.width <= canvas.x + canvas.width &&
        box.y + box.height <= canvas.y + canvas.height
      );
    })
    .toBe(true);

  await app.close();
});

test('pans a pushed-aside draft form into view', async () => {
  const project = join(mkdtempSync(join(tmpdir(), 'doru-draft-reveal-e2e-')), 'family.doru');
  const { app, page } = await launchApp({ project });

  await page.evaluate(async (projectPath) => {
    const person = (id: string, given: string, sex: 'M' | 'F', birth: number) => ({
      id,
      names: [
        {
          id: `N-${id}`,
          givenName: given,
          surname: 'Ivanov',
        },
      ],
      sex,
      facts: [
        {
          id: `B-${id}`,
          personId: id,
          type: 'BIRT' as const,
          date: { kind: 'exact' as const, component: { year: birth } },
        },
      ],
    });
    await window.doru.addPerson(projectPath, person('I1', 'Ivan', 'M', 1923));
    await window.doru.addPerson(projectPath, person('I2', 'Maria', 'F', 1927));
    const children = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
    for (const [index, id] of children.entries()) {
      await window.doru.addPerson(
        projectPath,
        person(id, `Child${index + 1}`, index % 2 === 0 ? 'M' : 'F', 1950 + index),
      );
    }
    await window.doru.addFamily(projectPath, { id: 'F1', partners: ['I1', 'I2'], children });
  }, project);

  await page.reload();
  const ivan = page.getByRole('group', { name: 'Ivan Ivanov', exact: true });
  await expect(ivan).toBeVisible({ timeout: 20_000 });
  await ivan.click();
  await addRelative(page, 'Child');

  const form = page.getByRole('form', { name: 'Add child', exact: true });
  await expect(form).toBeVisible();
  const draft = page.getByRole('group', { name: 'Add child', exact: true });
  await expect
    .poll(async () => {
      const canvas = await page.getByRole('region', { name: 'Family Tree' }).boundingBox();
      const box = await draft.boundingBox();
      return (
        canvas !== null &&
        box !== null &&
        box.x >= canvas.x &&
        box.y >= canvas.y &&
        box.x + box.width <= canvas.x + canvas.width &&
        box.y + box.height <= canvas.y + canvas.height
      );
    })
    .toBe(true);

  await app.close();
});
