import { describe, expect, it } from 'vitest';
import { EVENT_ATTRIBUTE_ENUM_VALUES, parse } from '@doru/gedcom';
import { EVENT_FACT_TYPES, FACT_TYPES, FAMILY_FACT_TYPES, PERSON_FACT_TYPES } from '@doru/domain';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE 1 JAN 1900',
  '2 TYPE Birth certificate',
  '1 EVEN Custom award',
  '2 TYPE Award',
  '1 FACT Height',
  '2 TYPE Height',
  '1 IDNO 123',
  '2 TYPE Passport',
  '1 _MILT 2nd regiment',
  '1 NO MARR',
  '0 TRLR',
].join('\n');

describe('the stored fact type list', () => {
  it('matches the concrete GEDCOM 7 tags minus EVEN, FACT and IDNO', () => {
    const expected = Object.keys(EVENT_ATTRIBUTE_ENUM_VALUES)
      .filter((tag) => tag !== 'EVEN' && tag !== 'FACT' && tag !== 'IDNO')
      .sort();
    expect([...FACT_TYPES].sort()).toEqual(expected);
    expect(FACT_TYPES).toHaveLength(43);
    expect(PERSON_FACT_TYPES).toHaveLength(34);
    expect(FAMILY_FACT_TYPES).toHaveLength(12);
    expect(EVENT_FACT_TYPES).toHaveLength(31);
  });

  it('keeps the person and family lists context-specific', () => {
    expect(PERSON_FACT_TYPES).toContain('BIRT');
    expect(PERSON_FACT_TYPES).not.toContain('MARR');
    expect(FAMILY_FACT_TYPES).toContain('MARR');
    expect(FAMILY_FACT_TYPES).not.toContain('BIRT');
    expect(PERSON_FACT_TYPES).toContain('CENS');
    expect(FAMILY_FACT_TYPES).toContain('CENS');
    expect(PERSON_FACT_TYPES).toContain('RESI');
    expect(FAMILY_FACT_TYPES).toContain('RESI');
  });
});

describe('generic and vendor facts are dropped', () => {
  it('stores only the concrete type and drops every TYPE subtype', () => {
    const parsed = parse(new TextEncoder().encode(GEDCOM));
    if (!parsed.ok || parsed.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(parsed.value.dataset, fixture.service);
      expect(result.droppedFacts).toBe(4);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.facts).toHaveLength(2);
      expect(person.facts[0]).toMatchObject({ type: 'BIRT' });
      expect(person.facts[1]).toMatchObject({ type: 'MARR', negation: true });

      const serialized = buildGedcomDataset(fixture.service);
      const individual = serialized.records.find((record) => record.tag === 'INDI');
      const events = 'events' in individual! ? individual.events : undefined;
      expect(events?.[0]).toMatchObject({
        tag: 'BIRT',
        detail: { date: { value: { year: 1900 } } },
      });
      expect(events?.[0]).not.toHaveProperty('type');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
