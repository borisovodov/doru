import { describe, expect, it } from 'vitest';
import { parse, type GedcomDataset } from '@doru/gedcom';
import { createGenealogyService } from '@doru/core';
import { importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function parseDataset(lines: string[]): GedcomDataset {
  const result = parse(new TextEncoder().encode(lines.join('\n')));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

interface MutablePlaceStructure {
  tag?: unknown;
  map?: {
    latitude?: { direction: string; degrees: number } | undefined;
    longitude?: { direction: string; degrees: number } | undefined;
  };
}

function placeStructures(dataset: GedcomDataset): MutablePlaceStructure[] {
  const found: MutablePlaceStructure[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    if (typeof value !== 'object' || value === null) {
      return;
    }
    const record = value as MutablePlaceStructure & Record<string, unknown>;
    if (record.tag === 'PLAC') {
      found.push(record);
    }
    for (const [key, child] of Object.entries(record)) {
      if (key !== 'map') {
        visit(child);
      }
    }
  };
  visit(dataset.records);
  return found;
}

describe('GEDCOM import coordinate accumulation', () => {
  it('merges axes from repeated place occurrences into one complete pair', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset([
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 MAP',
        '4 LATI N55.7558',
        '4 LONG E37.6173',
        '1 DEAT',
        '2 PLAC Moscow',
        '3 MAP',
        '4 LATI S55.7558',
        '4 LONG W37.6173',
        '0 TRLR',
      ]);
      // Simulate wire data where the two occurrences each carry one axis;
      // the parser normally rejects a partial MAP.
      const places = placeStructures(dataset);
      expect(places).toHaveLength(2);
      const firstMap = places[0]!.map!;
      const secondMap = places[1]!.map!;
      places[0]!.map = { latitude: firstMap.latitude };
      places[1]!.map = { longitude: secondMap.longitude };

      const result = importGedcomDataset(dataset, fixture.service);
      const place = fixture.repo.listPlaces()[0]!;
      expect(place).toMatchObject({ place: 'Moscow', latitude: 55.7558, longitude: -37.6173 });
      expect(result.droppedStructures).toBe(0);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops a lone coordinate axis without writing a partial pair', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset([
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 MAP',
        '4 LATI N55.7558',
        '4 LONG E37.6173',
        '0 TRLR',
      ]);
      const [place] = placeStructures(dataset);
      delete place!.map!.longitude;

      const result = importGedcomDataset(dataset, fixture.service);
      const stored = fixture.repo.listPlaces()[0]!;
      expect(stored.place).toBe('Moscow');
      expect(stored).not.toHaveProperty('latitude');
      expect(stored).not.toHaveProperty('longitude');
      expect(result.droppedStructures).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops out-of-range and non-finite coordinate values before the facade', () => {
    for (const [latitude, longitude] of [
      [
        { direction: 'N', degrees: 91 },
        { direction: 'E', degrees: 37.6173 },
      ],
      [
        { direction: 'N', degrees: Number.NaN },
        { direction: 'E', degrees: 37.6173 },
      ],
      [
        { direction: 'N', degrees: 55.7558 },
        { direction: 'E', degrees: Number.POSITIVE_INFINITY },
      ],
    ] as const) {
      const fixture = makeRepo();
      try {
        const dataset = parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 BIRT',
          '2 PLAC Moscow',
          '3 MAP',
          '4 LATI N55.7558',
          '4 LONG E37.6173',
          '0 TRLR',
        ]);
        const [place] = placeStructures(dataset);
        place!.map = { latitude: { ...latitude }, longitude: { ...longitude } };

        const result = importGedcomDataset(dataset, fixture.service);
        const stored = fixture.repo.listPlaces()[0]!;
        expect(stored.place).toBe('Moscow');
        expect(stored).not.toHaveProperty('latitude');
        expect(stored).not.toHaveProperty('longitude');
        expect(result.droppedStructures).toBe(1);
      } finally {
        cleanupRepo(fixture);
      }
    }
  });
});

describe('GEDCOM import drops unrepresentable fragments', () => {
  it('drops a local media file without a prepared path but keeps an external URL', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @O1@ OBJE',
          '1 FILE photos/missing.jpg',
          '0 @O2@ OBJE',
          '1 FILE https://example.com/portrait.avif',
          '1 TITL Remote',
          '0 TRLR',
        ]),
        fixture.service,
      );
      expect(result.importedMedia).toBe(1);
      expect(result.droppedStructures).toBe(1);
      expect(fixture.repo.listAllMedia()).toEqual([
        expect.objectContaining({ path: 'https://example.com/portrait.avif', title: 'Remote' }),
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops nameless repositories, empty notes, contacts and tasks', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @R1@ REPO',
          '1 ADDR 1 Archive Lane',
          '0 @S1@ SOUR',
          '1 TITL @T1@',
          '1 REPO @R1@',
          '0 @T1@ TITL Unreachable',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 NOTE',
          '1 EMAIL',
          '1 _TODO',
          '0 TRLR',
        ]),
        fixture.service,
      );
      expect(fixture.repo.listRepositories()).toEqual([]);
      expect(fixture.repo.listSources()[0]?.repositoryId).toBeUndefined();
      expect(fixture.repo.listNotes()).toEqual([]);
      expect(fixture.repo.listAllContacts()).toEqual([]);
      expect(fixture.repo.listTasks()).toEqual([]);
      expect(result.droppedStructures).toBeGreaterThanOrEqual(4);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops an address whose fields are all empty and hoists nothing invalid', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 ADDR',
          '2 CITY   ',
          '0 TRLR',
        ]),
        fixture.service,
      );
      expect(fixture.repo.listAddresses()).toEqual([]);
      expect(result.droppedStructures).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('hoists notes from an empty direct address onto the person without a RESI fact', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 ADDR',
          '2 NOTE Person address note',
          '0 TRLR',
        ]),
        fixture.service,
      );
      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.facts).toEqual([]);
      expect(fixture.repo.listAddresses()).toEqual([]);
      expect(fixture.repo.listNotesFor('person', person.id).map((note) => note.text)).toEqual(['Person address note']);
      expect(result.droppedStructures).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops an unknown adoption marker and an empty place with counters', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 BIRT',
          '2 DATE 1900',
          '2 PLAC',
          '1 ADOP',
          '2 FAMC @F1@',
          '3 ADOP _X',
          '0 @F1@ FAM',
          '1 HUSB @I1@',
          '0 TRLR',
        ]),
        fixture.service,
      );
      const person = fixture.repo.listAllPersons()[0]!;
      const adoption = person.facts.find((fact) => fact.type === 'ADOP')!;
      expect(adoption.eventFamilyId).toBe(fixture.repo.listFamilies()[0]!.id);
      expect(adoption.adoptedBy).toBeUndefined();
      expect(person.facts.find((fact) => fact.type === 'BIRT')?.placeId).toBeUndefined();
      expect(fixture.repo.listPlaces()).toEqual([]);
      expect(result.droppedStructures).toBe(2);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('GEDCOM import validation counters', () => {
  it('drops invalid dates and non-standard citation quality with counters', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(
        parseDataset([
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 BIRT',
          '2 DATE 31 NOV 1900',
          '1 DEAT',
          '2 DATE 31 NOV 1901',
          '1 BURI',
          '2 DATE 44 BCE',
          '0 @S1@ SOUR',
          '1 TITL Register',
          '0 @I2@ INDI',
          '1 NAME Anna /Ivanova/',
          '1 BIRT',
          '2 SOUR @S1@',
          '3 QUAY 4',
          '0 TRLR',
        ]),
        fixture.service,
      );
      const ivan = fixture.repo.listAllPersons().find((person) => person.names[0]?.givenName === 'Ivan')!;
      expect(ivan.facts.map((fact) => fact.date)).toEqual([undefined, undefined, undefined]);
      expect(result.droppedStructures).toBeGreaterThanOrEqual(4);
      const anna = fixture.repo.listAllPersons().find((person) => person.names[0]?.givenName === 'Anna')!;
      const citation = fixture.repo.listCitationRecordsFor('fact', anna.facts[0]!.id)[0]!;
      expect(citation.quality).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops broken family and person links with counters instead of failing the facade', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset([
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 FAMC @F_MISSING@',
        '0 @F1@ FAM',
        '1 HUSB @I1@',
        '0 TRLR',
      ]);
      const family = dataset.records.find((record) => record.tag === 'FAM') as unknown as {
        wife?: { partner: string };
        children?: Array<{ child: string }>;
      };
      family.wife = { partner: '@I_MISSING@' };
      family.children = [{ child: '@I_ALSO_MISSING@' }];
      const person = dataset.records.find((record) => record.tag === 'INDI') as unknown as {
        childFamilies?: Array<{ family: string }>;
      };
      person.childFamilies = [{ family: '@F_MISSING@' }];
      const result = importGedcomDataset(dataset, fixture.service);
      expect(fixture.repo.listAllPersons()).toHaveLength(1);
      const storedFamily = fixture.repo.listFamilies()[0]!;
      expect(storedFamily.partners).toEqual([fixture.repo.listAllPersons()[0]!.id]);
      expect(storedFamily.children).toEqual([]);
      expect(result.droppedStructures).toBeGreaterThanOrEqual(3);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports a nameless person and writes through the facade hook without undo', () => {
    const fixture = makeRepo();
    try {
      let writes = 0;
      const service = createGenealogyService(fixture.store, { onWrite: () => (writes += 1) });
      importGedcomDataset(
        parseDataset(['0 HEAD', '1 GEDC', '2 VERS 7.0', '0 @I1@ INDI', '1 SEX M', '0 TRLR']),
        service,
      );
      const persons = fixture.repo.listAllPersons();
      expect(persons).toHaveLength(1);
      expect(persons[0]?.names).toEqual([]);
      expect(persons[0]?.sex).toBe('M');
      expect(writes).toBe(1);
      expect(service.undo()).toEqual({ canUndo: false, canRedo: false });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
