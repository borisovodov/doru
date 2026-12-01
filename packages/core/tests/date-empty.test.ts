import { describe, expect, it } from 'vitest';
import { parse } from '@doru/gedcom';
import { importGedcomDataset } from '../src/import/gedcom';
import { cleanupRepo, makeRepo } from './helpers';

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE',
  '1 DEAT',
  '2 DATE',
  '3 TIME 04:30',
  '1 RESI',
  '2 DATE',
  '3 PHRASE after the war',
  '1 OCCU',
  '2 DATE',
  '3 PHRASE',
  '1 BURI',
  '2 DATE 44 BCE',
  '1 EVEN',
  '2 DATE 1900',
  '2 _DATE2 44 BCE',
  '0 TRLR',
].join('\n');

describe('empty and phrase-only dates', () => {
  it('stores no row for an empty date or a time-only date', () => {
    const parsed = parse(new TextEncoder().encode(GEDCOM));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.value.kind !== 'dataset') {
      return;
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(parsed.value.dataset, fixture.repo);
      const person = fixture.repo.listAllPersons()[0];
      expect(person?.facts.find((fact) => fact.tag === 'BIRT')?.date).toBeUndefined();
      expect(person?.facts.find((fact) => fact.tag === 'DEAT')?.date).toBeUndefined();
      expect(person?.facts.find((fact) => fact.tag === 'RESI')?.date).toEqual({
        id: expect.any(String),
        kind: 'unknown',
        phrase: 'after the war',
      });
      expect(person?.facts.find((fact) => fact.tag === 'OCCU')?.date).toBeUndefined();
      expect(person?.facts.find((fact) => fact.tag === 'BURI')?.date).toBeUndefined();
      expect(person?.facts.find((fact) => fact.tag === 'EVEN')?.date).toBeUndefined();
      const rows = fixture.store.db.prepare('SELECT kind, phrase FROM date').all();
      expect(rows).toEqual([{ kind: 'unknown', phrase: 'after the war' }]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

const BCE_PERIOD = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME A /B/',
  '1 ASSO @I2@',
  '2 ROLE GODP',
  '2 _PERIOD',
  '3 _START 44 BCE',
  '3 _END 1900',
  '0 @I2@ INDI',
  '1 NAME C /D/',
  '0 TRLR',
].join('\n');

describe('epoch association periods', () => {
  it('drops a period with an epoch bound', () => {
    const parsed = parse(new TextEncoder().encode(BCE_PERIOD));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.value.kind !== 'dataset') {
      return;
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(parsed.value.dataset, fixture.repo);
      expect(fixture.repo.listAssociations()[0]?.period).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
