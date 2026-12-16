import { describe, expect, it } from 'vitest';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { computePedigree, type PedigreeSource } from '../src';

const person = (id: string): NewRecord<PersonRecord> => ({ id, names: [], sex: 'U', facts: [] });

function makeSource(persons: NewRecord<PersonRecord>[], families: NewRecord<FamilyRecord>[]): PedigreeSource {
  const byId = new Map(persons.map((entry) => [entry.id, entry]));
  return {
    getPerson: (id) => byId.get(id),
    listFamilies: () => families,
  };
}

describe('computePedigree', () => {
  it('walks ancestors through family links', () => {
    const persons = ['child', 'mother', 'father', 'grandma'].map((id) => person(id));
    const source = makeSource(persons, [
      { id: 'F1', partners: ['father', 'mother'], children: ['child'] },
      { id: 'F2', partners: ['grandma'], children: ['mother'] },
    ]);

    const pedigree = computePedigree(source, 'child');
    expect(pedigree?.id).toBe('child');
    const parentIds = pedigree?.parents.map((p) => p.id).sort();
    expect(parentIds).toEqual(['father', 'mother']);
    const mother = pedigree?.parents.find((p) => p.id === 'mother');
    expect(mother?.parents.map((p) => p.id)).toEqual(['grandma']);
  });

  it('returns undefined for an unknown person', () => {
    expect(computePedigree(makeSource([], []), 'missing')).toBeUndefined();
  });
});
