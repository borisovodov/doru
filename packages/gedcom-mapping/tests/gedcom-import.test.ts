import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70, type IndividualRecord } from '@doru/gedcom';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { placeName } from '@doru/domain';
import { cleanupRepo, makeRepo, nameField } from './helpers';

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '1 SOUR TEST',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '2 GIVN Ivan',
  '2 SURN Petrov',
  '1 SEX M',
  '1 BIRT',
  '2 DATE 12 MAR 1923',
  '2 PLAC Moscow, Russia',
  '2 SOUR @S1@',
  '3 PAGE p. 5',
  '1 DEAT',
  '2 DATE AFT 1990',
  '1 OCCU Engineer',
  '1 NOTE inline note about Ivan',
  '1 SNOTE @N1@',
  '1 FAMC @F1@',
  '1 FAMS @F1@',
  '0 @I2@ INDI',
  '1 NAME Maria /Sidorova/',
  '2 SPFX de',
  '1 SEX F',
  '1 BIRT',
  '2 DATE @#DJULIAN@ 3 JAN 1826',
  '1 FAMS @F1@',
  '0 @I3@ INDI',
  '1 NAME Petr /Petrov/',
  '1 SEX M',
  '1 FAMC @F1@',
  '0 @F1@ FAM',
  '1 HUSB @I1@',
  '1 WIFE @I2@',
  '1 CHIL @I3@',
  '1 MARR',
  '2 DATE BET 1945 AND 1947',
  '2 PLAC Tomsk',
  '2 SOUR @S1@',
  '0 @S1@ SOUR',
  '1 TITL Parish register',
  '1 AUTH Church',
  '0 @N1@ SNOTE Shared note text',
  '1 MIME text/plain',
  '0 TRLR',
].join('\n');

const MEDIA = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '0 @O1@ OBJE',
  '1 FILE photos/a.jpg',
  '1 TITL Portrait',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 OBJE @O1@',
  '2 CROP',
  '3 TOP 10',
  '0 TRLR',
].join('\n');

function parseDataset(text = GEDCOM) {
  const result = parse(new TextEncoder().encode(text));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error(`fixture failed to parse: ${JSON.stringify(result)}`);
  }
  return result.value.dataset;
}

describe('importGedcomDataset dropped counters', () => {
  it('does not count HEAD, SCHMA or raw extension records as dropped tree records', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '1 SCHMA',
        '2 TAG _RAW https://example.org/raw',
        '0 _RAW value',
        '0 TRLR',
      ].join('\n');
      const result = importGedcomDataset(parseDataset(text), fixture.service);
      expect(result.droppedStructures).toBe(0);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('imported source and citation subset', () => {
  it('keeps the mapped core and drops the vendor tail, source data events and unmapped standard fields', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @N1@ SNOTE shared data note',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '1 AUTH Church',
        '1 ABBR PR',
        '1 PUBL Tver',
        '2 PLAC Tver',
        '2 DATE 1920',
        '1 DATA',
        '2 AGNC Archive',
        '2 NOTE data note one',
        '2 NOTE data note two',
        '2 NOTE @N1@',
        '2 EVEN CENS',
        '3 DATE 1897',
        '1 MEDI book',
        '1 _URL https://example.org',
        '1 _ACC 2025-01-01',
        '1 _CONF high',
        '1 QUAY 3',
        '1 _SUBQ PR, p. 1',
        '1 _BIBL Parish register. Tver.',
        '1 TEXT transcript',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 SEX M',
        '1 BIRT',
        '2 DATE 12 MAR 1890',
        '2 SOUR @S1@',
        '3 PAGE p. 5',
        '3 QUAY 2',
        '3 EVEN BIRT',
        '4 ROLE WITN',
        '3 DATA',
        '4 DATE 2020',
        '4 TEXT citation extract',
        '4 WWW https://example.org/c',
        '3 _CONF high',
        '3 NAME citation name',
        '3 _QUAL',
        '4 _SOUR P',
        '4 _INFO I',
        '4 _EVID E',
        '3 _CREF C1',
        '3 _ABBR PR',
        '3 _FOOT footnote',
        '3 _VERI Y',
        '3 _QUAY 0x98',
        '3 _RINI me',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      const source = fixture.repo.listSources()[0]!;
      expect(source).toMatchObject({
        title: 'Parish register',
        abbreviation: 'PR',
        author: 'Church',
        publication: 'Tver',
        publicationPlace: 'Tver',
        agency: 'Archive',
        text: 'transcript',
      });
      expect(source.publicationDate).toMatchObject({ kind: 'exact', component: { year: 1920 } });
      for (const field of [
        'medium',
        'url',
        'accessDate',
        'confidence',
        'certainty',
        'subsequentCitationFormat',
        'bibliography',
        'dataNote',
        'dataEvents',
      ]) {
        expect(source).not.toHaveProperty(field);
      }
      expect(
        fixture.repo
          .listNotesFor('source', source.id)
          .map((note) => note.text)
          .sort(),
      ).toEqual(['data note one', 'data note two', 'shared data note']);

      const citation = fixture.repo.listAllCitations()[0]!;
      expect(citation).toMatchObject({ page: 'p. 5', quality: 2, text: 'citation extract' });
      // `event`, `role`, `phrase` and `date` are standard GEDCOM 7 fields, not
      // vendor fields; `description` is the 5.5.1 free-text form. They are
      // deliberately outside the simplified citation table.
      for (const field of [
        'description',
        'confidence',
        'event',
        'role',
        'phrase',
        'www',
        'name',
        'qualityAssessment',
        'reference',
        'abbreviation',
        'footnote',
        'verified',
        'assessment',
        'foundBy',
        'date',
      ]) {
        expect(citation).not.toHaveProperty(field);
      }

      expect(
        fixture.store.db
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'source_data_event'")
          .get(),
      ).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports the source publication date as a full date value', () => {
    const text = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @S1@ SOUR',
      '1 TITL Empty publication',
      '1 PUBL',
      '2 DATE BET 1935 AND 2014',
      '0 @S2@ SOUR',
      '1 TITL Hebrew publication',
      '1 PUBL B',
      '2 DATE HEBREW 5780',
      '0 @S3@ SOUR',
      '1 TITL Phrase publication',
      '1 PUBL C',
      '2 DATE',
      '3 PHRASE after the war',
      '0 TRLR',
    ].join('\n');
    const fixture = makeRepo();
    try {
      importGedcomDataset(parseDataset(text), fixture.service);
      const sources = fixture.repo.listSources();
      expect(sources.find((source) => source.title === 'Empty publication')?.publicationDate).toEqual({
        id: expect.any(String),
        kind: 'range',
        component: { year: 1935 },
        end: { year: 2014 },
      });
      expect(sources.find((source) => source.title === 'Hebrew publication')?.publicationDate).toEqual({
        id: expect.any(String),
        kind: 'exact',
        calendar: 'hebrew',
        component: { year: 5780 },
      });
      expect(sources.find((source) => source.title === 'Phrase publication')?.publicationDate).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('vendor TITL records', () => {
  it('flattens an Ancestris title record into the citing source', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Parish books of Tver',
        '1 AUTH @I1@',
        '1 PUBL Archive Press',
        '1 ABBR PB',
        '1 REPO @R1@',
        '1 CALN F-123',
        '0 @R1@ REPO',
        '1 NAME State Archive',
        '0 @I1@ INDI',
        '1 NAME John /Doe/',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '1 TEXT source extract',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      const source = fixture.repo.listSources()[0]!;
      expect(source).toMatchObject({
        title: 'Parish books of Tver',
        author: 'John Doe',
        publication: 'Archive Press',
        abbreviation: 'PB',
        text: 'source extract',
      });
      expect(source.repositoryId).toBe(fixture.repo.listRepositories()[0]!.id);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('resolves a title author with the same piece reconstruction as the person name', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Parish books',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME John William /Doe/',
        '2 GIVN John',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('John William Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('includes the vendor patronymic in a title author display', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Parish books',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '2 _PATN Ivanovich',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('Ivan Ivanovich Petrov');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a patronymic in a title author display', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Parish books',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME Ivan Ivanovich /Petrov/',
        '2 _PATN Ivanovich',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('Ivan Ivanovich Petrov');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a patronymic in a title author display with explicit GIVN', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Parish books',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME Ivan Ivanovich /Petrov/',
        '2 GIVN Ivan',
        '2 _PATN Ivanovich',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('Ivan Ivanovich Petrov');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the source own fields, text authors, and the first repository', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Vendor title',
        '1 AUTH Anne Author',
        '1 PUBL Vendor Press',
        '1 ABBR VT',
        '0 @R1@ REPO',
        '1 NAME State Archive',
        '0 @R2@ REPO',
        '1 NAME Other Archive',
        '0 @S1@ SOUR',
        '1 TITL Own title',
        '1 AUTH Own Author',
        '1 TITL @T1@',
        '1 REPO @R1@',
        '2 CALN A-1',
        '1 REPO @R2@',
        '2 CALN A-2',
        '0 @S2@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      const source = fixture.repo.listSources().find((entry) => entry.title === 'Own title')!;
      expect(source).toMatchObject({ title: 'Own title', author: 'Own Author' });
      expect(source.repositoryId).toBe(
        fixture.repo.listRepositories().find((entry) => entry.name === 'State Archive')!.id,
      );
      expect(fixture.repo.listSources().find((entry) => entry.title === 'Vendor title')).toMatchObject({
        title: 'Vendor title',
        author: 'Anne Author',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('resolves a vendor author pointer whose person has only structured name pieces', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Structured author',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME',
        '2 GIVN John',
        '2 SPFX van',
        '2 SURN Doe',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('John van Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a surname prefix already present in the name payload', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Prefix fallback',
        '1 AUTH @I1@',
        '0 @I1@ INDI',
        '1 NAME John /van Doe/',
        '2 SPFX van',
        '0 @S1@ SOUR',
        '1 TITL @T1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()[0]?.author).toBe('John van Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('ignores unreferenced title records and dangling title repository pointers', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @T1@ TITL Unreferenced title',
        '0 @T2@ TITL Bad repository title',
        '1 REPO @I1@',
        '0 @I1@ INDI',
        '1 NAME John /Doe/',
        '0 @S1@ SOUR',
        '1 TITL @T2@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      expect(fixture.repo.listSources()).toEqual([expect.objectContaining({ title: 'Bad repository title' })]);
      expect(fixture.repo.listSources()[0]?.repositoryId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('importGedcomDataset validation', () => {
  it('drops an impossible imported date but keeps the fact', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 DATE 31 NOV 1900',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);
      const person = fixture.repo.listPersons()[0]!;
      expect(person.facts).toHaveLength(1);
      expect(person.facts[0]).toMatchObject({ type: 'BIRT' });
      expect(person.facts[0]?.date).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rolls the whole import back when the file contains a parent cycle', () => {
    const fixture = makeRepo();
    try {
      const cyclic = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME A /One/',
        '1 FAMS @F1@',
        '1 FAMC @F2@',
        '0 @I2@ INDI',
        '1 NAME B /Two/',
        '1 FAMS @F2@',
        '1 FAMC @F1@',
        '0 @F1@ FAM',
        '1 HUSB @I1@',
        '1 CHIL @I2@',
        '0 @F2@ FAM',
        '1 HUSB @I2@',
        '1 CHIL @I1@',
        '0 TRLR',
      ].join('\n');
      expect(() => importGedcomDataset(parseDataset(cyclic), fixture.service)).toThrow(/parent cycle/);
      expect(fixture.repo.countPersons()).toBe(0);
      expect(fixture.repo.listFamilies()).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

const MEDIA_WITHOUT_FILE = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 5.5.1',
  '1 CHAR UTF-8',
  '0 @O1@ OBJE',
  '1 FORM jpg',
  '1 BLOB raw-bytes',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 OBJE @O1@',
  '0 TRLR',
].join('\n');

describe('importGedcomDataset media', () => {
  it('skips OBJE records without a non-empty FILE instead of failing the import', () => {
    const fixture = makeRepo();
    try {
      const result = importGedcomDataset(parseDataset(MEDIA_WITHOUT_FILE), fixture.service);
      expect(result.importedMedia).toBe(0);
      expect(fixture.repo.listAllMedia()).toEqual([]);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(nameField(person.names[0]!, 'GIVN')).toBe('Ivan');
      expect(fixture.repo.listAttachmentsFor('person', person.id).mediaLinks).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports OBJE records and links with the prepared project paths', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset(MEDIA);
      const result = importGedcomDataset(dataset, fixture.service, new Map([['photos/a.jpg', 'media/prepared.avif']]));
      expect(result.importedMedia).toBe(1);
      const media = fixture.repo.listAllMedia();
      expect(media).toHaveLength(1);
      expect(media[0]).toMatchObject({ title: 'Portrait' });
      expect(media[0]?.path).toBe('media/prepared.avif');

      const person = fixture.repo.listAllPersons()[0]!;
      const links = fixture.repo.listAttachmentsFor('person', person.id).mediaLinks;
      expect(links).toHaveLength(1);
      expect(links[0]?.link.crop).toEqual({ top: 10 });
      expect(links[0]?.link.createdAt).toBe(links[0]?.link.updatedAt);
      expect(links[0]?.link.createdAt).toEqual(expect.any(Number));
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('collapses repeated OBJE pointers to the same media card on one target', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset(
        [
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @O1@ OBJE',
          '1 FILE photos/a.jpg',
          '1 TITL Portrait',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 OBJE @O1@',
          '1 OBJE @O1@',
          '0 TRLR',
        ].join('\n'),
      );
      importGedcomDataset(dataset, fixture.service, new Map([['photos/a.jpg', 'media/prepared.avif']]));

      const person = fixture.repo.listAllPersons()[0]!;
      const links = fixture.repo.listAttachmentsFor('person', person.id).mediaLinks;
      expect(links).toHaveLength(1);
      expect(links[0]?.media.path).toBe('media/prepared.avif');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps an external URL retained by the host with its media attachments', () => {
    const fixture = makeRepo();
    try {
      const url = 'https://example.com/missing.jpg';
      const dataset = parseDataset(
        [
          '0 HEAD',
          '1 GEDC',
          '2 VERS 7.0',
          '0 @O1@ OBJE',
          `1 FILE ${url}`,
          '1 NOTE Retained note',
          '0 @I1@ INDI',
          '1 NAME Ivan /Petrov/',
          '1 OBJE @O1@',
          '0 TRLR',
        ].join('\n'),
      );
      const result = importGedcomDataset(dataset, fixture.service, new Map([[url, url]]), {
        requirePreparedMedia: true,
      });
      expect(result.importedMedia).toBe(1);
      const media = fixture.repo.listAllMedia()[0]!;
      expect(media.path).toBe(url);
      expect(fixture.repo.listNotesFor('media', media.id).map((note) => note.text)).toEqual(['Retained note']);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(fixture.repo.listAttachmentsFor('person', person.id).mediaLinks).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('skips media the host did not prepare when required', () => {
    const fixture = makeRepo();
    try {
      const dataset = parseDataset(MEDIA);
      const result = importGedcomDataset(dataset, fixture.service, new Map(), { requirePreparedMedia: true });
      expect(result.importedMedia).toBe(0);
      expect(fixture.repo.listAllMedia()).toEqual([]);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(fixture.repo.listAttachmentsFor('person', person.id).mediaLinks).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
describe('importGedcomDataset duplicate note references', () => {
  it('copies a shared note once per target when it is referenced twice', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 SNOTE @N1@',
        '1 SNOTE @N1@',
        '0 @N1@ SNOTE Shared note text',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      const person = fixture.repo.listAllPersons()[0]!;
      const notes = fixture.repo.listNotesFor('person', person.id);
      expect(notes).toHaveLength(1);
      expect(notes[0]?.text).toBe('Shared note text');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('copies a shared note to every target that references it', () => {
    const fixture = makeRepo();
    try {
      const text = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 SNOTE @N1@',
        '0 @I2@ INDI',
        '1 NAME Maria /Petrova/',
        '1 SNOTE @N1@',
        '0 @N1@ SNOTE Shared note text',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(text), fixture.service);

      const [first, second] = fixture.repo.listAllPersons();
      const firstNotes = fixture.repo.listNotesFor('person', first!.id);
      const secondNotes = fixture.repo.listNotesFor('person', second!.id);
      expect(firstNotes.map((note) => note.text)).toEqual(['Shared note text']);
      expect(secondNotes.map((note) => note.text)).toEqual(['Shared note text']);
      expect(firstNotes[0]?.id).not.toBe(secondNotes[0]?.id);
      expect(fixture.repo.listNotes()).toHaveLength(2);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('importGedcomDataset', () => {
  it('maps persons, names, facts, dates, families, sources, citations and notes', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const result = importGedcomDataset(parseDataset(), service);
      expect(result).toEqual({
        importedPersons: 3,
        importedFamilies: 1,
        importedSources: 1,
        importedPlaces: 2,
        importedMedia: 0,
        totalPersons: 3,
        droppedStructures: 0,
        droppedFacts: 0,
      });

      const persons = repo.listAllPersons();
      expect(persons).toHaveLength(3);
      const ivan = persons.find((person) => nameField(person.names[0]!, 'GIVN') === 'Ivan');
      expect(ivan?.sex).toBe('M');
      expect(ivan?.names).toEqual([
        expect.objectContaining({
          givenName: 'Ivan',
          surname: 'Petrov',
        }),
      ]);
      const birth = ivan?.facts.find((fact) => fact.type === 'BIRT');
      expect(birth?.date).toEqual({
        id: expect.any(String),
        kind: 'exact',
        component: { year: 1923, month: 'MAR', day: 12 },
      });
      expect(placeName(repo.getPlace(birth?.placeId ?? ''))).toBe('Moscow, Russia');
      const death = ivan?.facts.find((fact) => fact.type === 'DEAT');
      expect(death?.date).toEqual({ id: expect.any(String), kind: 'after', component: { year: 1990 } });
      const occupation = ivan?.facts.find((fact) => fact.type === 'OCCU');
      expect(occupation?.value).toBe('Engineer');

      const maria = persons.find((person) => nameField(person.names[0]!, 'GIVN') === 'Maria');
      expect(maria?.names[0]).toEqual(
        expect.objectContaining({
          givenName: 'Maria',
          surname: 'Sidorova',
          surnamePrefix: 'de',
        }),
      );
      expect(maria?.facts.find((fact) => fact.type === 'BIRT')?.date).toEqual({
        id: expect.any(String),
        kind: 'exact',
        calendar: 'julian',
        component: { year: 1826, month: 'JAN', day: 3 },
      });

      const families = repo.listFamilies();
      expect(families).toHaveLength(1);
      const family = families[0];
      const child = persons.find((person) => nameField(person.names[0]!, 'GIVN') === 'Petr');
      expect(family?.partners).toEqual([ivan?.id, maria?.id]);
      expect(family?.children).toEqual([child?.id]);
      const marriage = repo.listFactsForFamily(family?.id ?? '').find((fact) => fact.type === 'MARR');
      expect(marriage?.date).toEqual({
        id: expect.any(String),
        kind: 'range',
        component: { year: 1945 },
        end: { year: 1947 },
      });
      expect(placeName(repo.getPlace(marriage?.placeId ?? ''))).toBe('Tomsk');

      const sources = repo.listSources();
      expect(sources).toEqual([expect.objectContaining({ title: 'Parish register', author: 'Church' })]);

      const birthCitations = repo.listCitationsFor('fact', birth?.id ?? '');
      expect(birthCitations).toHaveLength(1);
      expect(birthCitations[0]?.source.title).toBe('Parish register');

      const notes = repo.listNotesFor('person', ivan?.id ?? '');
      const texts = notes.map((note) => note.text);
      expect(texts).toContain('inline note about Ivan');
      expect(texts).toContain('Shared note text');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the first citation text and drops extra texts, templates and citation media', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 SOUR @S1@',
        '3 PAGE p. 5',
        '3 DATA',
        '4 TEXT first text',
        '5 MIME text/plain',
        '5 LANG en',
        '4 TEXT second text',
        '3 _TMPLT',
        '4 FIELD',
        '5 NAME Page',
        '5 VALUE p. 5',
        '3 OBJE @O1@',
        '0 @O1@ OBJE',
        '1 FILE https://example.com/page.jpg',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '1 _TMPLT',
        '2 TID 0',
        '2 FIELD',
        '3 NAME Footnote',
        '3 VALUE Parish register',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const person = repo.listAllPersons()[0]!;
      const birth = repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT')!;
      const citation = repo.listCitationRecordsFor('fact', birth.id)[0]!;
      const source = repo.listSources()[0]!;

      expect(citation.text).toBe('first text');
      expect(citation.createdAt).toBe(citation.updatedAt);
      expect(citation.createdAt).toEqual(expect.any(Number));
      expect(citation).not.toHaveProperty('texts');
      expect(citation).not.toHaveProperty('templateFields');
      expect(source).not.toHaveProperty('templateFields');
      expect(repo.listMediaLinksFor('citation', citation.id)).toEqual([]);
      expect(repo.listMediaLinksFor('source', source.id)).toEqual([]);
      // The media record itself still enters the library; only the citation
      // link is dropped, so it stays as an unattached card.
      expect(repo.listAllMedia()).toHaveLength(1);
      expect(repo.listAllMedia()[0]?.links).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops non-standard and extension QUAY values but keeps the citations', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 SOUR @S1@',
        '3 PAGE p. 4',
        '3 QUAY 4',
        '2 SOUR @S1@',
        '3 PAGE p. 5',
        '3 QUAY _HIGH',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const person = repo.listAllPersons()[0]!;
      const birth = repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT')!;
      const citations = repo.listCitationRecordsFor('fact', birth.id);
      expect(citations).toHaveLength(2);
      expect(citations.map((citation) => citation.quality)).toEqual([undefined, undefined]);

      const serialized = serializeGedcom70(buildGedcomDataset(service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value.split('\n').filter((line) => /^\d+ QUAY /.test(line))).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the first source text and drops extra texts and metadata', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '1 TEXT first source text',
        '2 MIME text/plain',
        '2 LANG en',
        '1 TEXT second source text',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const source = repo.listSources()[0]!;
      expect(source.text).toBe('first source text');
      expect(source).not.toHaveProperty('texts');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps approximate and period dates and drops text-only dates', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '1 SOUR TEST',
      '0 @I1@ INDI',
      '1 NAME A /B/',
      '1 BIRT',
      '2 DATE ABT 1900',
      '3 PHRASE from the register',
      '1 DEAT',
      '2 DATE FROM 1945 TO 1946',
      '1 RESI',
      '2 DATE (during the war)',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const person = fixture.repo.listAllPersons()[0];
      expect(person?.facts.find((fact) => fact.type === 'BIRT')?.date).toEqual({
        id: expect.any(String),
        kind: 'about',
        component: { year: 1900 },
      });
      expect(person?.facts.find((fact) => fact.type === 'DEAT')?.date).toEqual({
        id: expect.any(String),
        kind: 'period',
        component: { year: 1945 },
        end: { year: 1946 },
      });
      expect(person?.facts.find((fact) => fact.type === 'RESI')?.date).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('normalizes one-sided range calendars to a single date calendar', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '1 SOUR TEST',
      '0 @I1@ INDI',
      '1 NAME A /B/',
      '1 BIRT',
      '2 DATE BET @#DJULIAN@ 1900 AND 1910',
      '1 DEAT',
      '2 DATE FROM 1873 TO @#DHEBREW@ 1878',
      '1 RESI',
      '2 DATE BET @#DJULIAN@ 1700 AND @#DGREGORIAN@ 1750',
      '1 CHR',
      '2 DATE BET @#DGREGORIAN@ 1800 AND @#DHEBREW@ 1810',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const person = fixture.repo.listAllPersons()[0];
      expect(person?.facts.find((fact) => fact.type === 'BIRT')?.date).toEqual({
        id: expect.any(String),
        kind: 'range',
        calendar: 'julian',
        component: { year: 1900 },
        end: { year: 1910 },
      });
      expect(person?.facts.find((fact) => fact.type === 'DEAT')?.date).toEqual({
        id: expect.any(String),
        kind: 'period',
        calendar: 'hebrew',
        component: { year: 1873 },
        end: { year: 1878 },
      });
      expect(person?.facts.find((fact) => fact.type === 'RESI')?.date).toEqual({
        id: expect.any(String),
        kind: 'range',
        calendar: 'julian',
        component: { year: 1700 },
        end: { year: 1750 },
      });
      expect(person?.facts.find((fact) => fact.type === 'CHR')?.date).toEqual({
        id: expect.any(String),
        kind: 'range',
        component: { year: 1800 },
        end: { year: 1810 },
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports a shared note linked before the individual references it and drops its citation', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @N1@ SNOTE Shared note text',
      '1 SOUR @S1@',
      '0 @S1@ SOUR',
      '1 TITL Parish register',
      '0 @I1@ INDI',
      '1 NAME Ivan /Petrov/',
      '1 FAMC @F1@',
      '1 NOTE @N1@',
      '0 @F1@ FAM',
      '1 CHIL @I1@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const note = fixture.repo.listNotes().find((entry) => entry.text === 'Shared note text')!;
      expect(fixture.repo.listCitationRecordsFor('note', note.id)).toEqual([]);
      const person = fixture.repo.listAllPersons()[0]!;
      expect(fixture.repo.listNotesFor('person', person.id).map((entry) => entry.id)).toEqual([note.id]);
      expect(note).toMatchObject({ targetType: 'person', targetId: person.id });
      const childLink = fixture.repo.listFamilies()[0]?.childLinks?.[0];
      expect(childLink).toBeDefined();
      expect(fixture.repo.listNotesFor('family_child', childLink!.id)).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps place-card citations that point at a later source and drops note citations', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @PL1@ _PLAC Moscow',
      '1 SOUR @S1@',
      '0 @R1@ REPO',
      '1 NAME State Archive',
      '1 NOTE Archive note',
      '2 SOUR @S1@',
      '0 @S1@ SOUR',
      '1 TITL Parish register',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const source = fixture.repo.listSources()[0]!;
      const place = fixture.repo.listPlaces()[0]!;
      expect(fixture.repo.listCitationRecordsFor('place', place.id).map((entry) => entry.sourceId)).toEqual([
        source.id,
      ]);
      const repository = fixture.repo.listRepositories()[0]!;
      const note = fixture.repo.listNotesFor('repository', repository.id)[0]!;
      expect(fixture.repo.listCitationRecordsFor('note', note.id)).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports place cards but drops the hierarchy links', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @PL1@ _PLAC Parent',
      '0 @PL2@ _PLAC Child',
      '1 _LOC @PL1@',
      '2 TYPE POLI',
      '2 DATE FROM 1900 TO 1910',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const parent = fixture.repo.listPlaces().find((place) => place.place === 'Parent')!;
      const child = fixture.repo.listPlaces().find((place) => place.place === 'Child')!;
      expect(parent.place).toBe('Parent');
      expect(child.place).toBe('Child');
      expect(child).not.toHaveProperty('hierarchy');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops the Legacy _VERI place flag on import and export', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 _VERI Y',
        '0 @PL1@ _PLAC Tula',
        '1 _VERI Y',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const places = repo.listPlaces();
      expect(places.map((place) => place.place).sort()).toEqual(['Moscow', 'Tula']);
      for (const place of places) {
        expect(place).not.toHaveProperty('verified');
      }

      const serialized = serializeGedcom70(buildGedcomDataset(service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value.split('\n').filter((line) => line.includes('_VERI'))).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not create a place for an empty PLAC payload', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC',
        '0 TRLR',
      ].join('\n');
      const result = importGedcomDataset(parseDataset(gedcom), service);

      expect(result.droppedStructures).toBe(1);
      expect(repo.listPlaces()).toEqual([]);
      const person = repo.listAllPersons()[0]!;
      expect(repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT')?.placeId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges coordinates and attachments from repeated place occurrences', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 SOUR @S1@',
        '3 NOTE first note',
        '1 DEAT',
        '2 PLAC Moscow',
        '3 MAP',
        '4 LATI N55.7558',
        '4 LONG E37.6173',
        '3 SOUR @S1@',
        '3 NOTE first note',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const places = repo.listPlaces();
      expect(places).toHaveLength(1);
      const place = places[0]!;
      expect(place).toMatchObject({ place: 'Moscow', latitude: 55.7558, longitude: 37.6173 });
      expect(repo.listCitationRecordsFor('place', place.id)).toHaveLength(1);
      expect(repo.listNotesFor('place', place.id).map((note) => note.text)).toEqual(['first note']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('dedupes repeated shared-note references in place citations and notes', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @N1@ SNOTE shared place note',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 SOUR @S1@',
        '4 NOTE @N1@',
        '4 NOTE @N1@',
        '3 NOTE @N1@',
        '3 NOTE @N1@',
        '1 DEAT',
        '2 PLAC Moscow',
        '3 SOUR @S1@',
        '4 NOTE @N1@',
        '4 NOTE @S1@',
        '3 NOTE @N1@',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const places = repo.listPlaces();
      expect(places).toHaveLength(1);
      const place = places[0]!;
      const citations = repo.listCitationRecordsFor('place', place.id);
      expect(citations).toHaveLength(1);
      expect(repo.listNotesFor('citation', citations[0]!.id).map((note) => note.text)).toEqual(['shared place note']);
      expect(repo.listNotesFor('place', place.id).map((note) => note.text)).toEqual(['shared place note']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges event place data into a shared _LOC card', () => {
    const fixture = makeRepo();
    try {
      const { repo, service } = fixture;
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @PL1@ _LOC',
        '1 NAME Moscow',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 PLAC Moscow',
        '3 _LOC @PL1@',
        '3 MAP',
        '4 LATI N55.7558',
        '4 LONG E37.6173',
        '3 SOUR @S1@',
        '3 NOTE event note',
        '0 @S1@ SOUR',
        '1 TITL Parish register',
        '0 TRLR',
      ].join('\n');
      importGedcomDataset(parseDataset(gedcom), service);

      const places = repo.listPlaces();
      expect(places).toHaveLength(1);
      const place = places[0]!;
      expect(place).toMatchObject({ place: 'Moscow', latitude: 55.7558, longitude: 37.6173 });
      expect(repo.listCitationRecordsFor('place', place.id)).toHaveLength(1);
      expect(repo.listNotesFor('place', place.id).map((note) => note.text)).toEqual(['event note']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps person-side FAMC details without a reciprocal CHIL row', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Child /Petrov/',
      '1 FAMC @F1@',
      '2 PEDI ADOPTED',
      '2 STAT CHALLENGED',
      '2 NOTE One-sided link note',
      '0 @I2@ INDI',
      '1 NAME Parent /Petrov/',
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      const child = fixture.repo.listAllPersons().find((person) => nameField(person.names[0]!, 'GIVN') === 'Child')!;
      const link = family.childLinks?.[0];
      expect(family.children).toEqual([child.id]);
      expect(link).toMatchObject({
        childId: child.id,
        parent1Relation: 'adopted',
        parent2Relation: 'adopted',
      });
      expect(fixture.repo.listNotesFor('family_child', link!.id)).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('normalizes PEDI and vendor relations into the two parent slots', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Parent /One/',
      '0 @I2@ INDI',
      '1 NAME Birth /Child/',
      '1 FAMC @F1@',
      '2 PEDI BIRTH',
      '0 @I3@ INDI',
      '1 NAME Empty /Child/',
      '1 FAMC @F1@',
      '0 @I4@ INDI',
      '1 NAME Sealed /Child/',
      '1 FAMC @F1@',
      '2 PEDI SEALING',
      '0 @I5@ INDI',
      '1 NAME Guardian /Child/',
      '1 FAMC @F1@',
      '2 PEDI OTHER',
      '3 PHRASE guardian',
      '0 @I6@ INDI',
      '1 NAME Step /Child/',
      '1 FAMC @F1@',
      '2 PEDI OTHER',
      '3 PHRASE step',
      '0 @I7@ INDI',
      '1 NAME Vendor /Child/',
      '1 FAMC @F1@',
      '2 _FREL Natural',
      '2 _MREL Adopted',
      '0 @I8@ INDI',
      '1 NAME VendorGuardian /Child/',
      '1 FAMC @F1@',
      '2 _FREL Guardian',
      '0 @I9@ INDI',
      '1 NAME Mft /Child/',
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 CHIL @I2@',
      '1 CHIL @I3@',
      '1 CHIL @I4@',
      '1 CHIL @I5@',
      '1 CHIL @I6@',
      '1 CHIL @I7@',
      '1 CHIL @I8@',
      '1 CHIL @I9@',
      '2 PEDI adopted',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      const personId = (given: string): string =>
        fixture.repo.listAllPersons().find((person) => nameField(person.names[0]!, 'GIVN') === given)!.id;
      const linkFor = (given: string) => family.childLinks?.find((link) => link.childId === personId(given));

      expect(linkFor('Birth')).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'birth' });
      expect(linkFor('Empty')).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'birth' });
      expect(linkFor('Sealed')).toMatchObject({ parent1Relation: undefined, parent2Relation: undefined });
      expect(linkFor('Guardian')).toMatchObject({ parent1Relation: undefined, parent2Relation: undefined });
      expect(linkFor('Step')).toMatchObject({ parent1Relation: 'step', parent2Relation: 'step' });
      expect(linkFor('Vendor')).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'adopted' });
      expect(linkFor('VendorGuardian')).toMatchObject({ parent1Relation: undefined, parent2Relation: 'birth' });
      expect(linkFor('Mft')).toMatchObject({ parent1Relation: 'adopted', parent2Relation: 'adopted' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rekeys imported parent relations to the derived partner order', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Female /Husband/',
      '1 SEX F',
      '0 @I2@ INDI',
      '1 NAME Male /Wife/',
      '1 SEX M',
      '0 @I3@ INDI',
      '1 NAME Child /One/',
      '1 FAMC @F1@',
      '2 _FREL Natural',
      '2 _MREL Adopted',
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 WIFE @I2@',
      '1 CHIL @I3@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      const partnerNames = family.partnerLinks?.map((link) =>
        nameField(fixture.repo.getPerson(link.personId)!.names[0]!, 'GIVN'),
      );
      expect(partnerNames).toEqual(['Male', 'Female']);
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('resolves parent-qualified FAM.CHIL PEDI entries separately', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Father /One/',
      '1 SEX M',
      '0 @I2@ INDI',
      '1 NAME Mother /One/',
      '1 SEX F',
      '0 @I3@ INDI',
      '1 NAME Child /One/',
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 WIFE @I2@',
      '1 CHIL @I3@',
      '2 PEDI BIRTH',
      '3 _PARENT @I1@',
      '2 PEDI ADOPTED',
      '3 _PARENT @I2@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'adopted',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps a WIFE-qualified PEDI to the only canonical parent slot', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Wife /One/',
      '1 SEX F',
      '0 @I2@ INDI',
      '1 NAME Child /One/',
      '0 @F1@ FAM',
      '1 WIFE @I1@',
      '1 CHIL @I2@',
      '2 PEDI ADOPTED',
      '3 _PARENT @I1@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('lets explicit _MREL override a wife-qualified PEDI in a WIFE-only family', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Wife /One/',
      '1 SEX F',
      '0 @I2@ INDI',
      '1 NAME Child /One/',
      '1 FAMC @F1@',
      '2 _MREL Natural',
      '0 @F1@ FAM',
      '1 WIFE @I1@',
      '1 CHIL @I2@',
      '2 PEDI ADOPTED',
      '3 _PARENT @I1@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps an explicit _MREL to the only canonical slot in a WIFE-only family', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Wife /One/',
      '1 SEX F',
      '0 @I2@ INDI',
      '1 NAME Child /One/',
      '1 FAMC @F1@',
      '2 _MREL Adopted',
      '0 @F1@ FAM',
      '1 WIFE @I1@',
      '1 CHIL @I2@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rekeys a FAMC-only child link by its source parents', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME Female /Husband/',
      '1 SEX F',
      '0 @I2@ INDI',
      '1 NAME Male /Wife/',
      '1 SEX M',
      '0 @I3@ INDI',
      '1 NAME Child /One/',
      '1 FAMC @F1@',
      '2 PEDI ADOPTED',
      '2 _FREL Natural',
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 WIFE @I2@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const family = fixture.repo.listFamilies()[0]!;
      expect(family.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops task dates that are not complete exact instants', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 _TODO Invalid date',
      '1 _TCDT 2026-02-31',
      '0 _TODO Leap date',
      '1 _TCDT 2024-02-29',
      '0 _TODO Encoded date',
      '1 _TCDT V02C0000S01140220120000000E01000000000000000T',
      '0 _TODO Second encoded date',
      '1 _TCDT V05T00S000115082011000000000000LE000100000000000000000000LT',
      '0 _TODO Zoned date',
      '1 _TCDT 2026-01-02T03:04:05Z',
      '0 _TODO Offset date',
      '1 _TCDT 2026-01-02T03:04:05+05:30',
      '0 _TODO Fraction date',
      '1 _TCDT 2026-01-02T03:04:05.500',
      '0 _TODO Ancient date',
      '1 _TCDT V05T00S000101010099',
      '0 _TODO Expanded UTC date',
      '1 _TCDT 9999-12-31T23:59:00-00:01',
      '0 _TODO Early UTC date',
      '1 _TCDT 0000-01-01T00:00:00+14:00',
      '0 @I1@ INDI',
      '1 NAME Task /Owner/',
      '1 _TODO UTC task',
      '2 DATE 1 JAN 1900',
      '3 TIME 12:00:00.500Z',
      '1 _TODO BCE task',
      '2 DATE 1 JAN 1200 BCE',
      '1 _TODO Interpreted task',
      '2 DATE Friday, INT 2 JAN 2026 (after the holidays)',
      '1 _TODO Phrase task',
      '2 DATE 3 JAN 2026 (from the register)',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const individual = result.value.dataset.records.find((entry): entry is IndividualRecord => entry.tag === 'INDI')!;
    expect(individual.todos?.find((task) => task.payload === 'BCE task')?.date?.value).toMatchObject({
      kind: 'date',
      epoch: 'BCE',
    });
    expect(individual.todos?.find((task) => task.payload === 'Interpreted task')?.date?.interpreted).toBe(true);
    expect(individual.todos?.find((task) => task.payload === 'Phrase task')?.date?.interpreted).toBeUndefined();

    const fixture = makeRepo();
    try {
      importGedcomDataset(result.value.dataset, fixture.service);
      const invalid = fixture.repo.listTasks().find((task) => task.text === 'Invalid date')!;
      const leap = fixture.repo.listTasks().find((task) => task.text === 'Leap date')!;
      const encoded = fixture.repo.listTasks().find((task) => task.text === 'Encoded date')!;
      const secondEncoded = fixture.repo.listTasks().find((task) => task.text === 'Second encoded date')!;
      const utc = fixture.repo.listTasks().find((task) => task.text === 'UTC task')!;
      const zoned = fixture.repo.listTasks().find((task) => task.text === 'Zoned date')!;
      const offset = fixture.repo.listTasks().find((task) => task.text === 'Offset date')!;
      const fraction = fixture.repo.listTasks().find((task) => task.text === 'Fraction date')!;
      const ancient = fixture.repo.listTasks().find((task) => task.text === 'Ancient date')!;
      const bce = fixture.repo.listTasks().find((task) => task.text === 'BCE task')!;
      const interpreted = fixture.repo.listTasks().find((task) => task.text === 'Interpreted task')!;
      const phrase = fixture.repo.listTasks().find((task) => task.text === 'Phrase task')!;
      const expanded = fixture.repo.listTasks().find((task) => task.text === 'Expanded UTC date')!;
      const early = fixture.repo.listTasks().find((task) => task.text === 'Early UTC date')!;
      expect(invalid.createdAt).toBeTypeOf('number');
      const fallback = invalid.createdAt;
      expect(bce.createdAt).toBe(fallback);
      expect(interpreted.createdAt).toBe(fallback);
      expect(phrase.createdAt).toBe(new Date(2026, 0, 3).getTime());
      expect(expanded.createdAt).toBe(fallback);
      expect(early.createdAt).toBe(fallback);
      expect(leap.createdAt).toBe(new Date(2024, 1, 29).getTime());
      expect(encoded.createdAt).toBe(new Date(2012, 1, 14).getTime());
      expect(secondEncoded.createdAt).toBe(new Date(2011, 7, 15).getTime());
      expect(utc.createdAt).toBe(Date.UTC(1900, 0, 1, 12, 0, 0, 500));
      expect(zoned.createdAt).toBe(Date.UTC(2026, 0, 2, 3, 4, 5));
      expect(offset.createdAt).toBe(Date.UTC(2026, 0, 1, 21, 34, 5));
      expect(fraction.createdAt).toBe(new Date(2026, 0, 2, 3, 4, 5, 500).getTime());
      const ancientInstant = new Date(0);
      ancientInstant.setFullYear(99, 0, 1);
      ancientInstant.setHours(0, 0, 0, 0);
      expect(ancient.createdAt).toBe(ancientInstant.getTime());
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not import a disproven FAMC link', () => {
    const gedcom = [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      '1 NAME P1 /Example/',
      '1 FAMS @F1@',
      '1 FAMC @F2@',
      '2 STAT DISPROVEN',
      '2 NOTE Disproven link',
      '0 @I2@ INDI',
      '1 NAME P2 /Example/',
      '1 FAMS @F2@',
      '1 FAMC @F1@',
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 CHIL @I2@',
      '0 @F2@ FAM',
      '1 HUSB @I2@',
      '0 TRLR',
    ].join('\n');
    const result = parse(new TextEncoder().encode(gedcom));
    if (!result.ok || result.value.kind !== 'dataset') {
      throw new Error('fixture failed to parse');
    }
    const fixture = makeRepo();
    try {
      const imported = importGedcomDataset(result.value.dataset, fixture.service);
      const p1 = fixture.repo.listAllPersons().find((person) => nameField(person.names[0]!, 'GIVN') === 'P1')!;
      const families = fixture.repo.listFamilies();
      expect(families.some((family) => family.childLinks?.some((link) => link.childId === p1.id))).toBe(false);
      expect(families.some((family) => family.children.includes(p1.id))).toBe(false);
      expect(imported.droppedStructures).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('importGedcomDataset media splitting', () => {
  it('splits multi-file OBJE records and duplicates metadata, links and evidence', () => {
    const fixture = makeRepo();
    try {
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @S1@ SOUR',
        '1 TITL Source',
        '0 @O1@ OBJE',
        '1 FILE photos/a.jpg',
        '2 FORM image/jpeg',
        '2 TITL Front',
        '1 FILE audio/b.mp3',
        '2 FORM audio/mp3',
        '2 TITL Sound',
        '1 NOTE Shared media note',
        '1 SOUR @S1@',
        '0 @I1@ INDI',
        '1 NAME One /Test/',
        '1 OBJE @O1@',
        '2 SOUR @S1@',
        '3 PAGE link page',
        '0 @I2@ INDI',
        '1 NAME Two /Test/',
        '1 OBJE @O1@',
        '0 TRLR',
      ].join('\n');
      const result = parse(new TextEncoder().encode(gedcom));
      if (!result.ok || result.value.kind !== 'dataset') {
        throw new Error('fixture failed to parse');
      }
      const imported = importGedcomDataset(
        result.value.dataset,
        fixture.service,
        new Map([
          ['photos/a.jpg', 'media/front.avif'],
          ['audio/b.mp3', 'media/sound.bin'],
        ]),
      );
      expect(imported.importedMedia).toBe(2);

      const media = fixture.repo.listAllMedia().sort((a, b) => a.path.localeCompare(b.path));
      expect(media).toHaveLength(2);
      expect(media.map((entry) => entry.path)).toEqual(['media/front.avif', 'media/sound.bin']);
      expect(media.map((entry) => entry.title)).toEqual(['Front', 'Sound']);

      for (const entry of media) {
        expect(fixture.repo.listNotesFor('media', entry.id).map((note) => note.text)).toEqual(['Shared media note']);
        expect(fixture.repo.listCitationRecordsFor('media', entry.id)).toHaveLength(1);
      }

      const persons = fixture.repo.listAllPersons();
      let totalLinks = 0;
      for (const person of persons) {
        const links = fixture.repo.listAttachmentsFor('person', person.id).mediaLinks;
        expect(links).toHaveLength(2);
        totalLinks += links.length;
        for (const entry of links) {
          expect(fixture.repo.listCitationRecordsFor('media_link', entry.link.id)).toEqual([]);
        }
      }
      expect(totalLinks).toBe(4);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
