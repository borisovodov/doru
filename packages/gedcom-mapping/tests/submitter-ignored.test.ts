import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '1 SUBM @U1@',
  '0 @U1@ SUBM',
  '1 NAME Researcher',
  '1 ADDR 1 Archive Lane',
  '1 EMAIL researcher@example.org',
  '0 @R1@ REPO',
  '1 NAME State Archive',
  '1 _SUBM @U1@',
  '0 @S1@ SOUR',
  '1 TITL Parish register',
  '1 _SUBM @U1@',
  '0 @O1@ OBJE',
  '1 FILE photos/a.jpg',
  '1 _SUBM @U1@',
  '0 @N1@ SNOTE Shared note',
  '1 _SUBM @U1@',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 SUBM @U1@',
  '1 ANCI @U1@',
  '1 DESI @U1@',
  '1 SNOTE @N1@',
  '0 @I2@ INDI',
  '1 NAME Maria /Petrova/',
  '0 @F1@ FAM',
  '1 HUSB @I1@',
  '1 WIFE @I2@',
  '1 SUBM @U1@',
  '0 TRLR',
].join('\n');

function parseDataset(text: string) {
  const result = parse(new TextEncoder().encode(text));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

describe('submitter removal', () => {
  it('ignores every GEDCOM submitter structure on import', () => {
    const fixture = makeRepo();
    try {
      importGedcomDataset(parseDataset(GEDCOM), fixture.service, new Map([['photos/a.jpg', 'media/a.avif']]));

      expect(fixture.repo.listAllPersons()).toHaveLength(2);
      expect(fixture.repo.listFamilies()).toHaveLength(1);
      expect(fixture.repo.listRepositories()).toHaveLength(1);
      expect(fixture.repo.listSources()).toHaveLength(1);
      expect(fixture.repo.listAllMedia()).toHaveLength(1);

      const tables = fixture.store.db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'submitter%'")
        .all() as unknown as Array<{ name: string }>;
      expect(tables).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('never writes a submitter structure on export', () => {
    const fixture = makeRepo();
    try {
      importGedcomDataset(parseDataset(GEDCOM), fixture.service, new Map([['photos/a.jpg', 'media/a.avif']]));
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).not.toContain('SUBM');
      expect(serialized.value).not.toContain('ANCI');
      expect(serialized.value).not.toContain('DESI');
      expect(serialized.value).not.toContain('_SUBM');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
