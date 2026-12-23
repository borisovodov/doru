import { describe, expect, it } from 'vitest';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { disambiguateLabels, familyLabel } from '../src/domain/labels';

function person(id: string, given: string, surname: string): NewRecord<PersonRecord> {
  return {
    id,
    sex: 'F',
    names: [
      {
        id: `name-${id}`,
        givenName: given,
        surname,
      },
    ],
    facts: [],
  };
}

const ada = person('ada', 'Ada', 'Lovelace');
const grace = person('grace', 'Grace', 'Hopper');
const adaJunior = person('ada-junior', 'Ada', 'Lovelace Jr.');
const graceJunior = person('grace-junior', 'Grace', 'Hopper Jr.');

const personById = new Map([ada, grace, adaJunior, graceJunior].map((person) => [person.id, person]));

function union(id: string, children: string[] = []): NewRecord<FamilyRecord> {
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

  it('falls back to a numeric suffix when the families have no children', () => {
    const families = [union('family-1111aaaa'), union('family-2222bbbb')];
    const labels = disambiguateLabels(
      families,
      families.map((family) => familyLabel(family, personById)),
      personById,
    );

    expect(labels).toEqual(['Ada Lovelace & Grace Hopper · 1', 'Ada Lovelace & Grace Hopper · 2']);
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

  it('adds a numeric suffix when duplicate child suffixes still collide', () => {
    const first = union('family-1111aaaa', [adaJunior.id]);
    const second = union('family-2222bbbb', [adaJunior.id]);
    const labels = disambiguateLabels([first, second], ['Same label', 'Same label'], personById);

    expect(labels).toEqual(['Same label · Ada Lovelace Jr. · 1', 'Same label · Ada Lovelace Jr. · 2']);
  });

  it('never leaks a record id into a label', () => {
    const families = [union('secret-family-id-1'), union('secret-family-id-2')];
    const labels = disambiguateLabels(
      families,
      families.map((family) => familyLabel(family, personById)),
      personById,
    );
    for (const label of labels) {
      expect(label).not.toContain('secret-family-id');
    }
  });
});
