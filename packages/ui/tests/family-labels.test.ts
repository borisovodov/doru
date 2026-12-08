import { describe, expect, it } from 'vitest';
import type { FamilyRecord, PersonRecord } from '@doru/domain';
import { disambiguateLabels, familyLabel } from '../src/domain/format/format';

const ada: PersonRecord = {
  id: 'person-ada',
  sex: 'F',
  names: [{ id: 'name-ada', given: 'Ada', surname: 'Lovelace' }],
  facts: [],
};

const grace: PersonRecord = {
  id: 'person-grace',
  sex: 'F',
  names: [{ id: 'name-grace', given: 'Grace', surname: 'Hopper' }],
  facts: [],
};

const adaJunior: PersonRecord = {
  id: 'person-ada-junior',
  sex: 'F',
  names: [{ id: 'name-ada-junior', given: 'Ada', surname: 'Lovelace Jr.' }],
  facts: [],
};

const graceJunior: PersonRecord = {
  id: 'person-grace-junior',
  sex: 'F',
  names: [{ id: 'name-grace-junior', given: 'Grace', surname: 'Hopper Jr.' }],
  facts: [],
};

const personById = new Map([ada, grace, adaJunior, graceJunior].map((person) => [person.id, person]));

function union(id: string, children: string[] = []): FamilyRecord {
  return { id, partners: [ada.id, grace.id], children };
}

describe('disambiguateLabels', () => {
  it('distinguishes family labels with the same partners by their children', () => {
    const families = [union('family-a', [adaJunior.id]), union('family-b', [graceJunior.id])];
    const labels = disambiguateLabels(
      families,
      families.map((family) => familyLabel(family, personById)),
      personById,
    );

    expect(labels).toEqual([
      'Ada Lovelace & Grace Hopper · Ada Lovelace Jr.',
      'Ada Lovelace & Grace Hopper · Grace Hopper Jr.',
    ]);
  });

  it('falls back to a stable family id fragment when the families have no children', () => {
    const families = [union('family-1111aaaa'), union('family-2222bbbb')];
    const labels = disambiguateLabels(
      families,
      families.map((family) => familyLabel(family, personById)),
      personById,
    );

    expect(labels).toEqual(['Ada Lovelace & Grace Hopper · family-1', 'Ada Lovelace & Grace Hopper · family-2']);
  });

  it('leaves unique labels unchanged', () => {
    const families = [union('family-only', [adaJunior.id]), { id: 'family-other', partners: [ada.id], children: [] }];
    const labels = disambiguateLabels(
      families,
      families.map((family) => familyLabel(family, personById)),
      personById,
    );

    expect(labels).toEqual(['Ada Lovelace & Grace Hopper', 'Ada Lovelace']);
  });

  it('adds the id fragment when duplicate child suffixes still collide', () => {
    const first = union('family-1111aaaa', [adaJunior.id]);
    const second = union('family-2222bbbb', [adaJunior.id]);
    const labels = disambiguateLabels([first, second], ['Same label', 'Same label'], personById);

    expect(labels).toEqual(['Same label · Ada Lovelace Jr. · family-1', 'Same label · Ada Lovelace Jr. · family-2']);
  });
});
