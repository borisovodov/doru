import type { Page } from '@playwright/test';

/**
 * Seeds the small family that the old GEDCOM fixture used to import:
 * Ivan (I1) + Maria (I2), their child Petr (I3), in family F1.
 * Uses the public tree APIs, so it exercises the same IPC paths as the UI.
 */
export async function seedFamilyTree(page: Page, project: string): Promise<void> {
  await page.evaluate(async (projectPath) => {
    await window.doru.addPerson(projectPath, {
      id: 'I1',
      names: [
        {
          id: 'N1',
          pieces: [
            { id: 'N1-GIVN', kind: 'GIVN', value: 'Ivan', position: 0 },
            { id: 'N1-SURN', kind: 'SURN', value: 'Ivanov', position: 1 },
          ],
        },
      ],
      sex: 'M',
      facts: [{ id: 'B1', personId: 'I1', tag: 'BIRT', date: { kind: 'exact', component: { year: 1923 } } }],
    });
    await window.doru.addPerson(projectPath, {
      id: 'I2',
      names: [
        {
          id: 'N2',
          pieces: [
            { id: 'N2-GIVN', kind: 'GIVN', value: 'Maria', position: 0 },
            { id: 'N2-SURN', kind: 'SURN', value: 'Ivanova', position: 1 },
          ],
        },
      ],
      sex: 'F',
      facts: [],
    });
    await window.doru.addPerson(projectPath, {
      id: 'I3',
      names: [
        {
          id: 'N3',
          pieces: [
            { id: 'N3-GIVN', kind: 'GIVN', value: 'Petr', position: 0 },
            { id: 'N3-SURN', kind: 'SURN', value: 'Ivanov', position: 1 },
          ],
        },
      ],
      sex: 'M',
      facts: [],
    });
    await window.doru.addFamily(projectPath, {
      id: 'F1',
      partners: ['I1', 'I2'],
      children: ['I3'],
    });
  }, project);
}
