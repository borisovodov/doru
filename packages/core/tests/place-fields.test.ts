import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { buildGedcomDataset } from '../src/export/gedcom';
import { importGedcomDataset } from '../src/import/gedcom';
import { cleanupRepo, makeRepo } from './helpers';

type PlaceCard = { tag: string; payload: string; form?: string };
type EventWithPlace = {
  tag: string;
  detail?: { place?: { payload: string[]; form?: string[] } };
};

function parseDataset(lines: string[]) {
  const result = parse(new TextEncoder().encode(lines.join('\n')));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

describe('place fields', () => {
  it('imports the whole PLAC payload into the place field', () => {
    const fixture = makeRepo();
    try {
      importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 BIRT',
          '2 PLAC Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland',
          '3 FORM Place,Municipality,County,State,Country',
          '0 TRLR',
        ]),
        fixture.repo,
      );

      expect(fixture.repo.listPlaces()).toEqual([
        expect.objectContaining({
          place: 'Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland',
        }),
      ]);
      expect(fixture.repo.listPlaces()[0]).not.toHaveProperty('municipality');
      expect(fixture.repo.listPlaces()[0]).not.toHaveProperty('county');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a place card full FORM instead of only its short NAME', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @L1@ _PLC',
          '1 NAME Tving',
          '1 FORM Tving, Karlskrona, Blekinge län, Sverige',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 BIRT',
          '2 PLAC Tving',
          '0 TRLR',
        ]),
        fixture.repo,
      );

      expect(result.importedPlaces).toBe(1);
      expect(fixture.repo.listPlaces()).toEqual([
        expect.objectContaining({ place: 'Tving, Karlskrona, Blekinge län, Sverige' }),
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('exports an imported-only place verbatim without a FORM', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPlace({
        id: 'PL1',
        place: '  Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland  ',
      });
      const dataset = buildGedcomDataset(fixture.repo);
      const record = dataset.records.find((entry) => entry.tag === '_PLAC') as PlaceCard;
      expect(record.payload).toBe('  Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland  ');
      expect(record.form).toBeUndefined();

      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [],
        facts: [{ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' }],
      });
      const event = buildGedcomDataset(fixture.repo)
        .records.filter((entry) => entry.tag === 'INDI')
        .flatMap((entry) => (entry as { events?: EventWithPlace[] }).events ?? [])
        .find((entry) => entry.tag === 'BIRT');
      expect(event?.detail?.place?.payload).toEqual([
        '  Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland  ',
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('joins structured fields and writes their FORM labels', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPlace({
        id: 'PL1',
        place: 'Golzow',
        municipality: 'Amt Brück',
        county: 'Potsdam Mittelmark',
        state: 'Brandenburg',
        country: 'Deutschland',
      });
      const dataset = buildGedcomDataset(fixture.repo);
      const record = dataset.records.find((entry) => entry.tag === '_PLAC') as PlaceCard;
      expect(record.payload).toBe('Golzow, Amt Brück, Potsdam Mittelmark, Brandenburg, Deutschland');
      expect(record.form).toBe('Place, Municipality, County, State, Country');

      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [],
        facts: [{ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' }],
      });
      const event = buildGedcomDataset(fixture.repo)
        .records.filter((entry) => entry.tag === 'INDI')
        .flatMap((entry) => (entry as { events?: EventWithPlace[] }).events ?? [])
        .find((entry) => entry.tag === 'BIRT');
      expect(event?.detail?.place?.payload).toEqual([
        'Golzow',
        'Amt Brück',
        'Potsdam Mittelmark',
        'Brandenburg',
        'Deutschland',
      ]);
      expect(event?.detail?.place?.form).toEqual(['Place', 'Municipality', 'County', 'State', 'Country']);

      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (serialized.ok) {
        expect(serialized.value).toContain('1 FORM Place, Municipality, County, State, Country');
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('omits FORM when a structured value contains a comma', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPlace({
        id: 'PL1',
        place: 'Golzow',
        municipality: 'Amt Brück, Nord',
        country: 'Deutschland',
      });
      const dataset = buildGedcomDataset(fixture.repo);
      const record = dataset.records.find((entry) => entry.tag === '_PLAC') as PlaceCard;
      expect(record.payload).toBe('Golzow, Amt Brück, Nord, Deutschland');
      expect(record.form).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('ignores place hierarchy links and postal codes on import', () => {
    const fixture = makeRepo();
    try {
      importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @PL1@ _LOC',
          '1 NAME Parent',
          '0 @PL2@ _LOC',
          '1 NAME Child',
          '1 _POST 12345',
          '1 _LOC @PL1@',
          '0 TRLR',
        ]),
        fixture.repo,
      );

      const child = fixture.repo.listPlaces().find((place) => place.place === 'Child')!;
      expect(child).toEqual(expect.objectContaining({ place: 'Child' }));
      expect(child).not.toHaveProperty('hierarchy');
      expect(child).not.toHaveProperty('postalCodes');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
