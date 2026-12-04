import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { buildGedcomDataset } from '../src/export/gedcom';
import { importGedcomDataset } from '../src/import/gedcom';
import { cleanupRepo, makeRepo } from './helpers';

function parseDataset(lines: string[]) {
  const parsed = parse(new TextEncoder().encode([...lines, '0 TRLR', ''].join('\n')));
  if (!parsed.ok || parsed.value.kind !== 'dataset') {
    throw new Error(`fixture failed to parse: ${JSON.stringify(parsed)}`);
  }
  return parsed.value.dataset;
}

function importLines(lines: string[]) {
  const fixture = makeRepo();
  importGedcomDataset(parseDataset(lines), fixture.repo);
  return fixture;
}

const HEADER = ['0 HEAD', '1 GEDC', '2 VERS 7.0'];
const PERSON = ['0 @I1@ INDI', '1 NAME Ivan /Petrov/'];

describe('GEDCOM 7 address mapping', () => {
  it('stores the ADDR payload and drops the deprecated ADR line copies', () => {
    const fixture = importLines([
      ...HEADER,
      ...PERSON,
      '1 RESI',
      '2 ADDR Family History Department',
      '3 CONT 15 East South Temple Street',
      '3 ADR1 Family History Department',
      '3 ADR2 15 East South Temple Street',
      '3 CITY Salt Lake City',
      '3 STAE UT',
      '3 POST 84150',
      '3 CTRY USA',
    ]);
    try {
      expect(fixture.repo.listAddresses()).toMatchObject([
        {
          address: 'Family History Department\n15 East South Temple Street',
          city: 'Salt Lake City',
          state: 'UT',
          postalCode: '84150',
          country: 'USA',
        },
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('folds a legacy structured-only address into the address text', () => {
    const fixture = importLines([
      ...HEADER,
      ...PERSON,
      '1 RESI',
      '2 ADDR',
      '3 ADR1 36 Ferrymead Gardens',
      '3 ADR2 Flat 2',
      '3 CITY Greeford',
      '3 CTRY UK',
    ]);
    try {
      expect(fixture.repo.listAddresses()).toMatchObject([
        {
          address: '36 Ferrymead Gardens\nFlat 2',
          city: 'Greeford',
          country: 'UK',
        },
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a structured-only address without inventing a payload', () => {
    const fixture = importLines([...HEADER, ...PERSON, '1 RESI', '2 ADDR', '3 CITY Amsterdam', '3 CTRY Nederland']);
    try {
      expect(fixture.repo.listAddresses()).toMatchObject([{ city: 'Amsterdam', country: 'Nederland' }]);
      expect(fixture.repo.listAddresses()[0]?.address).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('never writes ADR1-3 back on export', () => {
    const fixture = importLines([
      ...HEADER,
      ...PERSON,
      '1 RESI',
      '2 ADDR Family History Department',
      '3 CONT 15 East South Temple Street',
      '3 ADR1 Family History Department',
      '3 ADR2 15 East South Temple Street',
      '3 CITY Salt Lake City',
      '3 STAE UT',
      '3 POST 84150',
      '3 CTRY USA',
    ]);
    try {
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('ADDR Family History Department');
      expect(serialized.value).toContain('CONT 15 East South Temple Street');
      expect(serialized.value).not.toMatch(/^\d+ ADR[123](?: |$)/m);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
