import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom551, serializeGedcom70 } from '@doru/gedcom';
import type { IndividualRecord } from '@doru/gedcom';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { placeName, type DateValue, type FactRecord, type PersonRecord, type SourceRecord } from '@doru/domain';
import type { NewRecord } from '@doru/domain';
import { cleanupRepo, makeRepo, nameField } from './helpers';

describe('buildGedcomDataset', () => {
  it('never writes GEDCOM identifiers back on export', () => {
    const parsed = parse(
      new TextEncoder().encode(
        [
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 UID 4b4f6e2e-0000-4000-8000-000000000001',
          '1 EXID 123',
          '2 TYPE https://example.com',
          '1 REFN local-1',
          '2 TYPE register',
          '1 _UID 4b4f6e2e-0000-4000-8000-000000000002',
          '1 AFN 123',
          '1 RFN 456',
          '1 RIN 789',
          '1 SOUR @S1@',
          '2 REFN citation-ref',
          '0 @S1@ SOUR',
          '1 TITL Parish register',
          '1 REFN source-ref',
          '0 @L1@ _LOC',
          '1 NAME Tula',
          '1 _GOV RU-TUL',
          '0 TRLR',
        ].join('\n'),
      ),
    );
    if (!parsed.ok || parsed.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(parsed.value.dataset, fixture.service);
      const dataset = buildGedcomDataset(fixture.service);
      for (const serialize of [serializeGedcom70, serializeGedcom551]) {
        const serialized = serialize(dataset);
        expect(serialized.ok).toBe(true);
        if (!serialized.ok) {
          continue;
        }
        expect(serialized.value).not.toMatch(/^[0-9]+ (?:UID|EXID|REFN|_UID|AFN|RFN|RIN|_GOV)(?: |\r?$)/m);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('skips place rows with no place text or structured fields', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPlace({ id: 'PL1', place: '' });
      repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' }],
      });

      const serialized = serializeGedcom70(buildGedcomDataset(service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).not.toMatch(/^\d+ (?:PLAC|_LOC|_PLAC)(?: |$)/m);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps an adoption phrase when no adopting parent is selected', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertFamily({ id: 'F1', partners: [], children: ['P1'] });
      repo.updatePerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          {
            id: 'ADOP1',
            personId: 'P1',
            type: 'ADOP',
            eventFamilyId: 'F1',
            adoptionPhrase: 'raised together',
          },
        ],
      });
      const text = serializeGedcom70(buildGedcomDataset(service));
      expect(text.ok).toBe(true);
      if (!text.ok) {
        return;
      }
      expect(text.value).toContain('raised together');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('skips media links whose media has no path', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertMedia({ id: 'M1', path: '', title: 'Fileless', targetType: 'person', targetId: 'P1' });

      const dataset = buildGedcomDataset(service);
      expect(dataset.records.some((record) => record.tag === 'OBJE')).toBe(false);
      expect(serializeGedcom70(dataset).ok).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not export media links attached to a name', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({
        id: 'P1',
        sex: 'U',
        facts: [],
        names: [{ id: 'N1', givenName: 'Ivan' }],
      });
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg' });
      repo.addMediaLink('M1', { id: 'ML1', mediaId: 'M1', targetType: 'name', targetId: 'N1' });

      const dataset = buildGedcomDataset(service);
      const person = dataset.records.find((record): record is IndividualRecord => record.tag === 'INDI');
      expect(person?.names?.[0]?.media).toBeUndefined();
      expect(dataset.records.some((record) => record.tag === 'OBJE')).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not export notes or citations attached to a name', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({
        id: 'P1',
        sex: 'U',
        facts: [],
        names: [{ id: 'N1', givenName: 'Ivan' }],
      });
      repo.insertSource({ id: 'S1', title: 'Parish register' });
      repo.insertNote({ id: 'NN1', text: 'name note', targetType: 'name', targetId: 'N1' });
      repo.addSourceCitation('S1', 'name', 'N1');

      const dataset = buildGedcomDataset(service);
      const person = dataset.records.find((record): record is IndividualRecord => record.tag === 'INDI');
      expect(person?.names?.[0]).not.toHaveProperty('notes');
      expect(person?.names?.[0]).not.toHaveProperty('citations');
      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (serialized.ok) {
        expect(serialized.value).not.toContain('name note');
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('exports every note inline and never emits SNOTE records', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertNote({ id: 'NN1', text: 'inline note', targetType: 'person', targetId: 'P1' });
      const dataset = buildGedcomDataset(service);

      expect(dataset.records.some((record) => record.tag === 'SNOTE')).toBe(false);
      const person = dataset.records.find((record) => record.tag === 'INDI');
      expect(person).toEqual(expect.objectContaining({ notes: [{ tag: 'NOTE', payload: 'inline note' }] }));
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('exports notes on sub-targets through their enclosing NOTE slot', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPlace({ id: 'PL2', place: 'Russia' });
      repo.insertPlace({ id: 'PL1', place: 'Moscow' });
      repo.insertAddress({ id: 'AD1', address: '1 Main Street' });
      repo.insertPerson({
        id: 'P1',
        sex: 'U',
        facts: [],
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
          },
        ],
      });
      repo.insertRepository({ id: 'R1', name: 'Archive', addressId: 'AD1' });
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg' });

      const notes = [{ targetType: 'media', targetId: 'M1', text: 'media note' }];
      for (const note of notes) {
        repo.insertNote({
          id: `N_${note.targetId}`,
          text: note.text,
          targetType: note.targetType,
          targetId: note.targetId,
        });
      }
      repo.insertNote({
        id: 'N_address_only',
        text: 'address note not exported',
        targetType: 'address',
        targetId: 'AD1',
      });

      const dataset = buildGedcomDataset(service);
      const person = dataset.records.find((record): record is IndividualRecord => record.tag === 'INDI');
      const name = person?.names?.[0];
      expect(name).not.toHaveProperty('translations');
      expect(name).not.toHaveProperty('phonetic');
      expect(name).not.toHaveProperty('romanized');
      expect(name).not.toHaveProperty('language');
      expect(name).not.toHaveProperty('hebrewName');
      expect((name?.extensions ?? []).some((extension) => extension.tag === '_LANG')).toBe(false);

      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      for (const note of notes) {
        expect(serialized.value).toContain(note.text);
      }
      expect(serialized.value).not.toContain('address note not exported');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips persons, facts, dates, families, sources, citations and notes', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const source: NewRecord<SourceRecord> = { id: 'S1', title: 'Parish register', author: 'Church' };
      const person: NewRecord<PersonRecord> = {
        id: 'P1',
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
            nickname: 'Vanya',
            surname: 'Petrov',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: 'B1',
            personId: 'P1',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1923, month: 'MAR', day: 12 } },
            placeId: 'PL1',
          },
          { id: 'D1', personId: 'P1', type: 'DEAT', date: { kind: 'after', component: { year: 1990 } } },
          { id: 'O1', personId: 'P1', type: 'OCCU', value: 'Engineer' },
          { id: 'X1', personId: 'P1', type: 'RESI', value: 'Moscow' },
        ],
      };
      const spouse: NewRecord<PersonRecord> = {
        id: 'P2',
        names: [
          {
            id: 'N2',
            givenName: 'Maria',
          },
        ],
        sex: 'F',
        facts: [],
      };
      repo.insertPlace({ id: 'PL1', place: 'Moscow, Russia' });
      repo.insertPerson(person);
      repo.insertPerson(spouse);
      repo.insertFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });
      repo.insertSource(source);
      repo.addSourceCitation('S1', 'fact', 'B1');
      repo.insertNote({ id: 'NN1', text: 'inline note', targetType: 'person', targetId: 'P1' });
      repo.addSourceCitation('S1', 'note', 'NN1');

      const dataset = buildGedcomDataset(service);
      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const reparsed = parse(new TextEncoder().encode(serialized.value));
      expect(reparsed.ok).toBe(true);
      if (!reparsed.ok || reparsed.value.kind !== 'dataset') {
        return;
      }

      const target = makeRepo();
      try {
        importGedcomDataset(reparsed.value.dataset, target.service);
        const persons = target.repo.listAllPersons();
        expect(persons).toHaveLength(2);
        const ivan = persons.find((entry) => nameField(entry.names[0]!, 'GIVN') === 'Ivan');
        expect(ivan?.sex).toBe('M');
        expect(ivan?.names[0]).toEqual(
          expect.objectContaining({
            givenName: 'Ivan',
            surname: 'Petrov',
            nickname: 'Vanya',
          }),
        );
        expect(ivan?.facts.find((fact) => fact.type === 'BIRT')?.date).toEqual({
          id: expect.any(String),
          kind: 'exact',
          component: { year: 1923, month: 'MAR', day: 12 },
        });
        expect(placeName(target.repo.getPlace(ivan?.facts.find((fact) => fact.type === 'BIRT')?.placeId ?? ''))).toBe(
          'Moscow, Russia',
        );
        expect(ivan?.facts.find((fact) => fact.type === 'DEAT')?.date).toEqual({
          id: expect.any(String),
          kind: 'after',
          component: { year: 1990 },
        });
        expect(ivan?.facts.find((fact) => fact.type === 'OCCU')?.value).toBe('Engineer');
        expect(ivan?.facts.find((fact) => fact.type === 'RESI')?.value).toBe('Moscow');

        const families = target.repo.listFamilies();
        expect(families).toHaveLength(1);
        expect(families[0]?.partners).toEqual([
          persons.find((entry) => nameField(entry.names[0]!, 'GIVN') === 'Ivan')?.id,
          persons.find((entry) => nameField(entry.names[0]!, 'GIVN') === 'Maria')?.id,
        ]);

        expect(target.repo.listSources()).toEqual([
          expect.objectContaining({ title: 'Parish register', author: 'Church' }),
        ]);
        const notes = target.repo.listNotesFor('person', ivan?.id ?? '');
        expect(notes).toEqual([expect.objectContaining({ text: 'inline note' })]);
        expect(target.repo.listCitationRecordsFor('note', notes[0]!.id)).toEqual([]);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('writes one citation text and no vendor templates', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      });
      repo.insertSource({ id: 'S1', title: 'Parish register', text: 'source transcript' });
      repo.insertCitation({
        id: 'C1',
        sourceId: 'S1',
        targetType: 'fact',
        targetId: 'F1',
        page: 'p. 5',
        text: 'extract',
      });

      const dataset = buildGedcomDataset(service);
      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('1 TEXT source transcript');
      expect(serialized.value).toContain('4 TEXT extract');
      expect(serialized.value).not.toContain('_TMPLT');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('assigns fresh xrefs to every record', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      repo.insertFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });
      repo.insertSource({ id: 'S1', title: 'Book' });

      const dataset = buildGedcomDataset(service);
      const xrefs = dataset.records.map((record) => record.xref).filter((xref) => xref !== undefined);
      expect(xrefs.sort()).toEqual(['@F1@', '@I1@', '@I2@', '@S1@']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('generates unique media xrefs', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      repo.insertMedia({ id: 'A', path: 'media/a.jpg' });
      repo.insertMedia({ id: 'B', path: 'media/b.jpg' });

      const dataset = buildGedcomDataset(service);
      const xrefs = dataset.records.filter((record) => record.tag === 'OBJE').map((record) => record.xref);
      expect(xrefs).toHaveLength(2);
      expect(new Set(xrefs).size).toBe(2);
      expect(xrefs.sort()).toEqual(['@O1@', '@O2@']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips calendar, modifier and range dates', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const facts: FactRecord[] = [
        {
          id: 'J1',
          personId: 'P1',
          type: 'BIRT',
          date: { kind: 'exact', calendar: 'julian', component: { year: 1826, month: 'JAN', day: 3 } },
        },
        {
          id: 'A1',
          personId: 'P1',
          type: 'CHR',
          date: { kind: 'calculated', component: { year: 1826 } },
        },
        {
          id: 'R1',
          personId: 'P1',
          type: 'RESI',
          date: { kind: 'range', component: { year: 1900 }, end: { year: 1905 } },
        },
        {
          id: 'T1',
          personId: 'P1',
          type: 'BURI',
          date: { kind: 'after', component: { year: 1945 } },
        },
      ];
      repo.insertPerson({
        id: 'P1',
        names: [
          {
            id: 'N1',
            givenName: 'A',
          },
        ],
        sex: 'U',
        facts,
      });

      const dataset = buildGedcomDataset(service);
      const serialized = serializeGedcom70(dataset);
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const reparsed = parse(new TextEncoder().encode(serialized.value));
      if (!reparsed.ok || reparsed.value.kind !== 'dataset') {
        throw new Error('reparse failed');
      }
      const target = makeRepo();
      try {
        importGedcomDataset(reparsed.value.dataset, target.service);
        const person = target.repo.listAllPersons()[0];
        expect(person?.facts.find((fact) => fact.type === 'BIRT')?.date).toEqual({
          id: expect.any(String),
          kind: 'exact',
          calendar: 'julian',
          component: { year: 1826, month: 'JAN', day: 3 },
        });
        expect(person?.facts.find((fact) => fact.type === 'CHR')?.date).toEqual({
          id: expect.any(String),
          kind: 'calculated',
          component: { year: 1826 },
        });
        expect(person?.facts.find((fact) => fact.type === 'RESI')?.date).toEqual({
          id: expect.any(String),
          kind: 'range',
          component: { year: 1900 },
          end: { year: 1905 },
        });
        expect(person?.facts.find((fact) => fact.type === 'BURI')?.date).toEqual({
          id: expect.any(String),
          kind: 'after',
          component: { year: 1945 },
        });
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('writes the shared calendar on both range bounds', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          {
            id: 'R1',
            personId: 'P1',
            type: 'RESI',
            date: { kind: 'range', calendar: 'julian', component: { year: 1900 }, end: { year: 1910 } },
          },
        ],
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('BET JULIAN 1900 AND JULIAN 1910');
      expect(serialized.value.match(/JULIAN /g)).toHaveLength(2);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips a non-Gregorian source publication date', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertSource({
        id: 'S1',
        title: 'Book',
        publication: 'Archive',
        publicationDate: {
          kind: 'exact',
          calendar: 'hebrew',
          component: { year: 5780, month: 'TSH', day: 1 },
        },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('1 PUBL Archive');
      expect(serialized.value).toContain('2 DATE HEBREW 1 TSH 5780');

      const parsed = parse(new TextEncoder().encode(serialized.value));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      const source = parsed.value.dataset.records.find(
        (record): record is import('@doru/gedcom').SourceRecord => record.tag === 'SOUR',
      );
      expect(source).toMatchObject({ tag: 'SOUR', publication: 'Archive' });
      expect(source?.publicationDetails?.date?.value).toEqual({
        kind: 'date',
        calendar: 'HEBREW',
        day: 1,
        month: 'TSH',
        year: 5780,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('writes PUBL when the publication text is missing', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertSource({
        id: 'S1',
        title: 'Book',
        publicationDate: { kind: 'exact', component: { year: 2016 } },
        publicationPlace: 'Lehi, UT',
      });
      fixture.repo.insertSource({
        id: 'S2',
        title: 'Place only',
        publicationPlace: 'Paris',
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('1 PUBL\n2 DATE 2016\n2 PLAC Lehi, UT');
      expect(text).toContain('1 PUBL\n2 PLAC Paris');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not write a bare PUBL for an unserializable publication date', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertSource({
        id: 'S1',
        title: 'Yearless',
        publicationDate: { kind: 'exact', component: { month: 'JAN', day: 5 } },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).not.toContain('1 PUBL');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips partial, qualified and range source publication dates', () => {
    const fixture = makeRepo();
    try {
      const dates: Array<[string, DateValue]> = [
        ['partial', { kind: 'exact', component: { year: 2016 } }],
        ['qualified', { kind: 'about', component: { year: 1900 } }],
        ['range', { kind: 'range', component: { year: 1935 }, end: { year: 2014 } }],
      ];
      for (const [id, date] of dates) {
        fixture.repo.insertSource({ id, title: id, publication: id, publicationDate: date });
      }

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 DATE 2016');
      expect(text).toContain('2 DATE ABT 1900');
      expect(text).toContain('2 DATE BET 1935 AND 2014');
      expect(text).not.toContain('3 PHRASE');

      const parsed = parse(new TextEncoder().encode(serialized.value));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      const sources = parsed.value.dataset.records.filter(
        (record): record is import('@doru/gedcom').SourceRecord => record.tag === 'SOUR',
      );
      const byPublication = new Map(sources.map((source) => [source.publication, source.publicationDetails?.date]));
      expect(byPublication.get('partial')?.value).toEqual({
        kind: 'date',
        calendar: 'GREGORIAN',
        year: 2016,
      });
      expect(byPublication.get('qualified')?.value).toEqual({
        kind: 'approx',
        modifier: 'ABT',
        date: { calendar: 'GREGORIAN', year: 1900 },
      });
      expect(byPublication.get('range')?.value).toEqual({
        kind: 'range',
        start: { calendar: 'GREGORIAN', year: 1935 },
        end: { calendar: 'GREGORIAN', year: 2014 },
      });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
