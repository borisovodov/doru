import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom551, serializeGedcom70, type GedcomDataset } from '@doru/gedcom';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function parseDataset(text: string): GedcomDataset {
  const result = parse(new TextEncoder().encode(text));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE 1 JAN 1900',
  '2 PLAC Tula',
  '2 AGNC registry',
  '2 RELI orthodox',
  '2 CAUS none',
  '2 _PRI',
  '2 _FLGS',
  '3 __PRIVATE Private',
  '3 __PREFERRED Preferred',
  '2 _PPFX near',
  '2 _EVN 7',
  '2 _LENGTH 52 cm',
  '2 _WEIGHT 3.4 kg',
  '2 _FNA Y',
  '2 _DESCRIPTION Y',
  '2 _COR',
  '3 _LAD 55',
  '3 _LOD 37',
  '2 _SENT {individual} was born',
  '2 QUAY 3',
  '1 BURI',
  '2 CEME Central',
  '0 TRLR',
].join('\n');

const VENDOR_TAGS = [
  '_FLGS',
  '_PRI',
  '_PPFX',
  '_EVN',
  '_LENGTH',
  '_WEIGHT',
  'CEME',
  '_CEME',
  '_FNA',
  '_DESCRIPTION',
  '_COR',
  '_SENT',
  'QUAY',
];

const SDATE_70 = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE 1 JAN 1900',
  '2 SDATE 1899',
  '0 TRLR',
].join('\n');

const SDATE_551 = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 5.5.1',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE 1 JAN 1900',
  '2 _SDATE 1899',
  '0 TRLR',
].join('\n');

const SDATE_ONLY_70 = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 SDATE 1899',
  '0 TRLR',
].join('\n');

const SDATE_ONLY_551 = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 5.5.1',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 _SDATE 1899',
  '0 TRLR',
].join('\n');

describe('event-level vendor fields', () => {
  it('drops the SDATE sorting hint in both directions', () => {
    const fixtures = [
      [SDATE_70, true],
      [SDATE_551, true],
      [SDATE_ONLY_70, false],
      [SDATE_ONLY_551, false],
    ] as const;
    for (const [text, hasDate] of fixtures) {
      const fixture = makeRepo();
      try {
        importGedcomDataset(parseDataset(text), fixture.service);
        const birth = fixture.repo.listAllPersons()[0]!.facts.find((fact) => fact.type === 'BIRT')!;
        expect(birth.date !== undefined).toBe(hasDate);
        expect(birth).not.toHaveProperty('sortDate');
        const dataset = buildGedcomDataset(fixture.service);
        for (const serialize of [serializeGedcom70, serializeGedcom551]) {
          const serialized = serialize(dataset);
          expect(serialized.ok).toBe(true);
          if (!serialized.ok) {
            continue;
          }
          expect(serialized.value).not.toMatch(/^\d+ (?:SDATE|_SDATE)(?: |$)/m);
        }
      } finally {
        cleanupRepo(fixture);
      }
    }
  });

  it('keeps the standard event detail and drops every vendor-only field', () => {
    const fixture = makeRepo();
    try {
      importGedcomDataset(parseDataset(GEDCOM), fixture.service);
      const facts = fixture.repo.listAllPersons()[0]!.facts;
      const birth = facts.find((fact) => fact.type === 'BIRT')!;
      expect(birth.date).toMatchObject({ kind: 'exact', component: { year: 1900 } });
      expect(birth.placeId).toBeDefined();
      expect(birth.agency).toBe('registry');
      expect(birth.religiousAffiliation).toBe('orthodox');
      expect(birth.cause).toBe('none');
      expect(birth.adoptedBy).toBeUndefined();
      expect(birth.eventFamilyId).toBeUndefined();
      // The parser still models these fields; the tree just does not store them.
      const dataset = parseDataset(GEDCOM);
      const record = dataset.records.find((entry) => entry.tag === 'INDI')!;
      const events = 'events' in record ? record.events : undefined;
      const event = events?.find((entry) => entry.tag === 'BIRT');
      expect(event?.detail).toMatchObject({
        placePrefix: 'near',
        eventNumber: '7',
        birthLength: '52 cm',
        birthWeight: '3.4 kg',
        fna: true,
        descriptionAware: true,
        sentence: '{individual} was born',
      });
      expect(event?.detail?.map).toBeDefined();
      expect(event?.detail?.primary).toBe(true);
      expect(event?.detail?.factFlags).toEqual(['PRIVATE', 'PREFERRED']);
      expect(event?.detail?.quality).toBe('3');

      for (const serialize of [serializeGedcom70, serializeGedcom551]) {
        const serialized = serialize(buildGedcomDataset(fixture.service));
        expect(serialized.ok).toBe(true);
        if (!serialized.ok) {
          continue;
        }
        expect(serialized.value).toContain('AGNC registry');
        expect(serialized.value).toContain('RELI orthodox');
        expect(serialized.value).toContain('CAUS none');
        for (const tag of VENDOR_TAGS) {
          expect(serialized.value).not.toMatch(new RegExp(`^\\d+ ${tag}(?: |$)`, 'm'));
        }
      }
    } finally {
      cleanupRepo(fixture);
    }
  });
});
