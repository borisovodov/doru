import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom551, serializeGedcom70 } from '@doru/gedcom';
import type { GedcomDataset } from '@doru/gedcom';
import { namePayload } from '@doru/domain';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo, nameFieldValues } from './helpers';

const enc = (text: string): Uint8Array => new TextEncoder().encode(text);

function datasetOf(text: string): GedcomDataset {
  const parsed = parse(enc(text));
  if (!parsed.ok) {
    throw new Error(parsed.error.message);
  }
  if (parsed.value.kind !== 'dataset') {
    throw new Error('expected a plain GEDCOM dataset');
  }
  return parsed.value.dataset;
}

const HEAD_70 = ['0 HEAD', '1 GEDC', '2 VERS 7.0', '1 CHAR UTF-8', '0 @S1@ SOUR', '1 TITL Parish register'];

const HEAD_551 = ['0 HEAD', '1 GEDC', '2 VERS 5.5.1', '1 CHAR UTF-8'];

describe('GEDCOM name pieces import', () => {
  it('imports every piece kind and normalizes the vendor second-given fields', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Dr. Ivan /von Petrov/ Jr.',
        '2 NPFX Dr.',
        '2 GIVN Ivan',
        '2 GIVN Johann',
        '2 NICK Vanya',
        '2 SPFX von',
        '2 SURN Petrov',
        '2 NSFX Jr.',
        '2 TITL Professor',
        '2 SECG Elisabeth',
        '2 _SECG Maria',
        '2 MIDDLE Olga',
        '2 _MIDN Anna',
        '2 _MARNM Mary /Smith/',
        '2 _AKA Johnny',
        '2 _AKAN Johnny /Doe/',
        '1 NAME John /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Nickname',
        '1 NAME Jan /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Name Variation',
        '1 NAME Ivan /Sidorov/',
        '2 TYPE MARRIED',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.names).toHaveLength(7);
      const name = person.names[0]!;
      expect(name.type).toBeUndefined();
      expect(name).not.toHaveProperty('title');
      expect(nameFieldValues(name, 'NPFX')).toEqual(['Dr.']);
      expect(name).toMatchObject({
        namePrefix: 'Dr.',
        givenName: 'Ivan',
        middleName: 'Johann Elisabeth Maria Olga Anna',
        nickname: 'Vanya',
        surnamePrefix: 'von',
        surname: 'Petrov',
        nameSuffix: 'Jr.',
      });
      expect(namePayload(name)).toBe('Dr. Ivan Johann Elisabeth Maria Olga Anna von Petrov Jr.');

      // Names are unordered; the store returns the canonical order: type rank,
      // then payload.
      expect(person.names.map((entry) => entry.type)).toEqual([
        undefined,
        'married',
        'married',
        'aka',
        'aka',
        'aka',
        'aka',
      ]);
      const married = person.names.filter((entry) => entry.type === 'married');
      const marriedVendor = married.find((entry) => entry.surname === 'Smith')!;
      expect(marriedVendor).toMatchObject({ type: 'married' });
      expect(nameFieldValues(marriedVendor, 'GIVN')).toEqual(['Mary']);
      expect(nameFieldValues(marriedVendor, 'SURN')).toEqual(['Smith']);
      const aka = person.names.filter((entry) => entry.type === 'aka');
      const akaPlain = aka.find((entry) => entry.surname === undefined)!;
      const akaVendor = aka.find((entry) => entry.givenName === 'Johnny' && entry.surname === 'Doe')!;
      expect(akaPlain).toMatchObject({ type: 'aka' });
      expect(nameFieldValues(akaPlain, 'GIVN')).toEqual(['Johnny']);
      expect(akaVendor).toMatchObject({ type: 'aka' });
      expect(nameFieldValues(akaVendor, 'GIVN')).toEqual(['Johnny']);
      expect(nameFieldValues(akaVendor, 'SURN')).toEqual(['Doe']);
      expect(person.names.find((entry) => entry.givenName === 'John' && entry.surname === 'Doe')?.type).toBe('aka');
      expect(person.names.find((entry) => entry.givenName === 'Jan' && entry.surname === 'Doe')?.type).toBe('aka');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps alternative names even when they repeat the main name fields', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Anna /Petrova/',
        '2 _MARNM Petrova',
        '2 _AKA Anna',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((name) => name.type)).toEqual([undefined, 'married', 'aka']);
      expect(names.find((name) => name.type === 'married')).toMatchObject({ surname: 'Petrova' });
      expect(names.find((name) => name.type === 'aka')).toMatchObject({ givenName: 'Anna' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps an existing BIRTH name and leaves the untyped name untyped', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Anna /Ivanova/',
        '1 NAME Maria /Ivanova/',
        '2 TYPE BIRTH',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((entry) => entry.type)).toEqual([undefined, 'birth']);
      expect(names[0]).toMatchObject({ givenName: 'Anna' });
      expect(names[1]).toMatchObject({ givenName: 'Maria', type: 'birth' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('ignores _PRIM when a typed BIRTH name exists', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Anna /Ivanova/',
        '2 _PRIM Y',
        '1 NAME Maria /Ivanova/',
        '2 TYPE BIRTH',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((entry) => entry.type)).toEqual([undefined, 'birth']);
      expect(names[0]).toMatchObject({ givenName: 'Anna' });
      expect(names[1]).toMatchObject({ givenName: 'Maria', type: 'birth' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('leaves several untyped names untyped and ignores _PRIM', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Anna /Ivanova/',
        '1 NAME Maria /Ivanova/',
        '2 _PRIM Y',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((entry) => entry.type)).toEqual([undefined, undefined]);
      expect(names[0]).toMatchObject({ givenName: 'Anna' });
      expect(names[1]).toMatchObject({ givenName: 'Maria' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops media, notes and citations under NAME because a name is not a target', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @O1@ OBJE',
        '1 FILE photos/scan.jpg',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '2 NOTE a name note',
        '2 SOUR @S1@',
        '2 OBJE @O1@',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const person = fixture.repo.listAllPersons()[0]!;
      const name = person.names[0]!;

      expect(fixture.repo.listMediaLinksFor('name', name.id)).toEqual([]);
      expect(fixture.repo.listNotesFor('name', name.id)).toEqual([]);
      expect(fixture.repo.listCitationRecordsFor('name', name.id)).toEqual([]);
      expect(fixture.repo.listNotesFor('person', person.id)).toEqual([]);
      expect(fixture.repo.listCitationRecordsFor('person', person.id)).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a patronymic already present in the payload', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Ivan Ivanovich /Petrov/',
        '2 _PATN Ivanovich',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({ givenName: 'Ivan', patronymic: 'Ivanovich' });
      expect(name.middleName).toBeUndefined();
      expect(namePayload(name)).toBe('Ivan Ivanovich Petrov');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it.each(['_PATR', '_PATN'])('strips a patronymic repeated in the NAME payload with explicit GIVN (%s)', (tag) => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_551,
        '0 @I1@ INDI',
        '1 NAME Иван Иванович /Иванов/',
        '2 GIVN Иван',
        '2 SURN Иванов',
        `2 ${tag} Иванович`,
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        givenName: 'Иван',
        patronymic: 'Иванович',
        surname: 'Иванов',
      });
      expect(name.middleName).toBeUndefined();
      expect(namePayload(name)).toBe('Иван Иванович Иванов');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves payload names when the explicit GIVN matches the patronymic', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME John Michael Ali /Khan/',
        '2 GIVN Ali',
        '2 _PATN Ali',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        givenName: 'John Michael',
        middleName: 'Ali',
        patronymic: 'Ali',
        surname: 'Khan',
      });
      expect(namePayload(name)).toBe('John Michael Ali Ali Khan');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a sole given name when the payload has a title prefix', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Dr. Ali /Khan/',
        '2 NPFX Dr.',
        '2 _PATN Ali',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({ namePrefix: 'Dr.', givenName: 'Ali', patronymic: 'Ali', surname: 'Khan' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a sole given name when the title prefix casing differs from the payload', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME DR. Ali /Khan/',
        '2 NPFX Dr.',
        '2 _PATN Ali',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({ namePrefix: 'Dr.', givenName: 'Ali', patronymic: 'Ali', surname: 'Khan' });
      expect(name.middleName).toBeUndefined();
      expect(namePayload(name)).toBe('Dr. Ali Ali Khan');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('strips a repeated patronymic when the title prefix casing differs from the payload', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME DR. Ivan Ivanovich /Petrov/',
        '2 NPFX Dr.',
        '2 GIVN Ivan',
        '2 SURN Petrov',
        '2 _PATN Ivanovich',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        namePrefix: 'Dr.',
        givenName: 'Ivan',
        patronymic: 'Ivanovich',
        surname: 'Petrov',
      });
      expect(name.middleName).toBeUndefined();
      expect(namePayload(name)).toBe('Dr. Ivan Ivanovich Petrov');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it.each(['DR.', 'Dr.'])('preserves uncovered payload names before a matched title prefix (%s)', (prefixInPayload) => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        `1 NAME John ${prefixInPayload} Michael /Doe/`,
        '2 NPFX Dr.',
        '2 GIVN John',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        namePrefix: 'Dr.',
        givenName: 'John',
        middleName: 'Michael',
        surname: 'Doe',
      });
      expect(namePayload(name)).toBe('Dr. John Michael Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it.each([
    ['with explicit GIVN', '2 GIVN John'],
    ['without explicit GIVN', undefined],
  ])('strips a repeated patronymic containing a slash (%s)', (_, givnLine) => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME John Ali\u2215B /Doe/',
        ...(givnLine === undefined ? [] : [givnLine]),
        '2 _PATN Ali/B',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        givenName: 'John',
        patronymic: 'Ali/B',
        surname: 'Doe',
      });
      expect(name.middleName).toBeUndefined();
      expect(namePayload(name)).toBe('John Ali/B Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('strips a repeated patronymic with a raw slash and no explicit pieces', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [...HEAD_70, '0 @I1@ INDI', '1 NAME John Ali/B', '2 _PATN Ali/B', '0 TRLR', ''].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({ givenName: 'John', patronymic: 'Ali/B' });
      expect(name.middleName).toBeUndefined();
      expect(name.surname).toBeUndefined();
      expect(namePayload(name)).toBe('John Ali/B');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a vendor middle name that repeats the patronymic', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME John Ali /Doe/',
        '2 MIDDLE Ali',
        '2 _PATN Ali',
        '1 NAME Peter /Doe/',
        '2 _MIDN Ali',
        '2 _PATN Ali',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      const john = names.find((name) => name.givenName === 'John')!;
      const peter = names.find((name) => name.givenName === 'Peter')!;

      expect(john).toMatchObject({ givenName: 'John', patronymic: 'Ali', surname: 'Doe' });
      expect(john.middleName).toBeUndefined();
      expect(namePayload(john)).toBe('John Ali Doe');
      expect(peter).toMatchObject({ givenName: 'Peter', patronymic: 'Ali', surname: 'Doe' });
      expect(peter.middleName).toBeUndefined();
      expect(namePayload(peter)).toBe('Peter Ali Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a vendor middle name rejected from a conflicting payload', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME John William /Doe/',
        '2 GIVN Jonathan',
        '2 MIDDLE William',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;

      expect(name).toMatchObject({
        givenName: 'Jonathan',
        middleName: 'William',
        surname: 'Doe',
      });
      expect(namePayload(name)).toBe('Jonathan William Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops removed vendor name fields but keeps middle and patronymic', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '2 GIVN Ivan',
        '2 _MIDN Petrovich',
        '2 _PATR Ivanovich',
        '2 _SHON Vanya',
        '2 _KB_NAME Iwan Petrow',
        '2 _USED Vanya',
        '2 _PGVN Vanya',
        '2 _RUFNAME Vanya',
        '2 TITL Professor',
        '2 DATE 1900',
        '2 _PRIM Y',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const person = fixture.repo.listAllPersons()[0]!;
      const name = person.names[0]!;
      expect(name).toMatchObject({
        givenName: 'Ivan',
        middleName: 'Petrovich',
        patronymic: 'Ivanovich',
      });
      expect(name.type).toBeUndefined();
      for (const removed of ['shortName', 'nameAsRecorded', 'givenNameUsed', 'date', 'primary', 'callName', 'title']) {
        expect(name).not.toHaveProperty(removed);
      }

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 GIVN Ivan');
      expect(text).toContain('2 GIVN Petrovich');
      expect(text).toContain('2 _PATN Ivanovich');
      for (const tag of ['_SHON', '_KB_NAME', '_USED', '_PGVN', '_RUFNAME', '_DATE', '_PRIM', '_PATR']) {
        expect(text).not.toMatch(new RegExp(`^\\d+ ${tag}\\b`, 'm'));
      }
      expect(text).not.toMatch(/^2 TITL\b/m);
      expect(text).not.toContain('2 DATE 1900');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the payload only when pieces are absent, with no-slash names as given names', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Plato',
        '1 NAME Ivan //',
        '1 NAME /Petrov/',
        '1 NAME John Doe',
        '1 NAME A/B/C/D',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      const byPayload = (payload: string) => names.find((name) => namePayload(name) === payload)!;
      expect(nameFieldValues(byPayload('Plato'), 'GIVN')).toEqual(['Plato']);
      expect(nameFieldValues(byPayload('Plato'), 'SURN')).toEqual([]);
      expect(nameFieldValues(byPayload('Ivan'), 'GIVN')).toEqual(['Ivan']);
      expect(nameFieldValues(byPayload('Petrov'), 'SURN')).toEqual(['Petrov']);
      expect(nameFieldValues(byPayload('John Doe'), 'GIVN')).toEqual(['John Doe']);
      expect(nameFieldValues(byPayload('A/B/C/D'), 'GIVN')).toEqual(['A/B/C/D']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('fills only the payload tokens that explicit pieces do not cover', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Dr. John William /Doe/',
        '2 NPFX Dr.',
        '2 GIVN John',
        '1 NAME /de la Cruz/',
        '2 SURN Cruz',
        '1 NAME Ivan /Petrov/',
        '2 GIVN',
        '1 NAME Maria /Ivanova/',
        '2 GIVN Maria',
        '2 SURN Ivanova',
        '1 NAME Maria, Elisabeth /Ivanova/',
        '2 GIVN Maria, Elisabeth',
        '2 SURN Ivanova',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      const byPayload = (payload: string) => names.find((name) => namePayload(name) === payload)!;

      // A partial given name keeps the uncovered payload tokens.
      expect(nameFieldValues(byPayload('Dr. John William Doe'), 'NPFX')).toEqual(['Dr.']);
      expect(nameFieldValues(byPayload('Dr. John William Doe'), 'GIVN')).toEqual(['John', 'William']);
      expect(nameFieldValues(byPayload('Dr. John William Doe'), 'SURN')).toEqual(['Doe']);

      // A particle before the explicit surname stays before it.
      expect(nameFieldValues(byPayload('de la Cruz'), 'GIVN')).toEqual([]);
      expect(nameFieldValues(byPayload('de la Cruz'), 'SURN')).toEqual(['de la Cruz']);

      // An empty explicit piece is not coverage: the payload fills the kind.
      expect(nameFieldValues(byPayload('Ivan Petrov'), 'GIVN')).toEqual(['Ivan']);
      expect(nameFieldValues(byPayload('Ivan Petrov'), 'SURN')).toEqual(['Petrov']);

      // Complete pieces do not duplicate the payload tokens.
      expect(nameFieldValues(byPayload('Maria Ivanova'), 'GIVN')).toEqual(['Maria']);
      expect(nameFieldValues(byPayload('Maria Ivanova'), 'SURN')).toEqual(['Ivanova']);

      // 7.0 keeps a comma inside one literal piece; it is still complete.
      expect(nameFieldValues(byPayload('Maria, Elisabeth Ivanova'), 'GIVN')).toEqual(['Maria, Elisabeth']);
      expect(nameFieldValues(byPayload('Maria, Elisabeth Ivanova'), 'SURN')).toEqual(['Ivanova']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not duplicate a vendor second-given value already present in the payload', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Henry Newton /Gresham/',
        '2 _MIDN Newton',
        '1 NAME Henry /Gresham/',
        '2 _MIDN Newton',
        '1 NAME Anne /Doe/',
        '2 GIVN Anne',
        '2 _MIDN Mary Anne',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      // Both first names rebuild the same payload; only the stored
      // given/middle split differs, so find them by their fields.
      const henryPlain = names.find((name) => name.givenName === 'Henry Newton')!;
      expect(nameFieldValues(henryPlain, 'GIVN')).toEqual(['Henry Newton']);
      expect(namePayload(henryPlain)).toBe('Henry Newton Gresham');
      const henryMiddle = names.find((name) => name.middleName === 'Newton')!;
      expect(nameFieldValues(henryMiddle, 'GIVN')).toEqual(['Henry', 'Newton']);
      // A partially repeated vendor value is a distinct middle name: keep it
      // whole instead of deleting the repeated word.
      const anne = names.find((name) => name.givenName === 'Anne')!;
      expect(nameFieldValues(anne, 'GIVN')).toEqual(['Anne', 'Mary Anne']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('matches a complete prefix-plus-given sequence before falling back to payload text', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [...HEAD_70, '0 @I1@ INDI', '1 NAME Dr. A A /Doe/', '2 NPFX Dr. A', '2 GIVN A', '0 TRLR', ''].join(
        '\n',
      );
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(nameFieldValues(name, 'NPFX')).toEqual(['Dr. A']);
      expect(nameFieldValues(name, 'GIVN')).toEqual(['A']);
      expect(nameFieldValues(name, 'SURN')).toEqual(['Doe']);
      expect(namePayload(name)).toBe('Dr. A A Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps 7.0 OTHER phrases to the remaining types and aka without storing the phrase', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '2 TYPE OTHER',
        '3 PHRASE Professional',
        '1 NAME Anna /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Other',
        '1 NAME Johnny /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Nickname',
        '1 NAME Maria /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Name Variation',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((name) => name.type)).toEqual(['aka', 'aka', 'aka', 'professional']);
      expect(names.find((name) => name.givenName === 'Ivan')?.type).toBe('professional');
      for (const name of names) {
        expect(name).not.toHaveProperty('typePhrase');
      }

      const target = makeRepo();
      try {
        const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
        expect(serialized.ok).toBe(true);
        if (!serialized.ok) {
          return;
        }
        const text = serialized.value.replaceAll('\r\n', '\n');
        expect(text).toContain('2 TYPE AKA');
        expect(text).toContain('2 TYPE PROFESSIONAL');
        expect(text).not.toContain('PHRASE');
        importGedcomDataset(datasetOf(serialized.value), target.service);
        expect(target.repo.listAllPersons()[0]!.names.map((name) => name.type)).toEqual([
          'aka',
          'aka',
          'aka',
          'professional',
        ]);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps removed Dóru-only types to aka and keeps religious', () => {
    const fixture70 = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_70,
        '0 @I1@ INDI',
        '1 NAME Anna /Ivanova/',
        '2 TYPE OTHER',
        '3 PHRASE Adoptive',
        '1 NAME Anna /Ivanova/',
        '2 TYPE OTHER',
        '3 PHRASE Double-barrelled',
        '1 NAME Anna /Ivanova/',
        '2 TYPE OTHER',
        '3 PHRASE Family',
        '1 NAME Anna /Ivanova/',
        '2 TYPE OTHER',
        '3 PHRASE Formal',
        '1 NAME Anna /Ivanova/',
        '2 TYPE OTHER',
        '3 PHRASE Religious name',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture70.service);
      expect(fixture70.repo.listAllPersons()[0]!.names.map((name) => name.type)).toEqual([
        'aka',
        'aka',
        'aka',
        'aka',
        'religious',
      ]);
    } finally {
      cleanupRepo(fixture70);
    }

    const fixture551 = makeRepo();
    try {
      const GEDCOM = [
        ...HEAD_551,
        '0 @I1@ INDI',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Adoptive',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Double-barrelled Name',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Family',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Formal name',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Professional',
        '1 NAME Anna /Ivanova/',
        '2 TYPE Religious',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture551.service);
      expect(fixture551.repo.listAllPersons()[0]!.names.map((name) => name.type)).toEqual([
        'aka',
        'aka',
        'aka',
        'aka',
        'professional',
        'religious',
      ]);
    } finally {
      cleanupRepo(fixture551);
    }
  });

  it('keeps the payload out of a conflict: explicit pieces win', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [...HEAD_70, '0 @I1@ INDI', '1 NAME 山田 /太郎/', '2 GIVN 太郎', '2 SURN 山田', '0 TRLR', ''].join(
        '\n',
      );
      importGedcomDataset(datasetOf(GEDCOM), fixture.service);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(nameFieldValues(name, 'GIVN')).toEqual(['太郎']);
      expect(nameFieldValues(name, 'SURN')).toEqual(['山田']);
      expect(namePayload(name)).toBe('太郎 山田');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('splits comma-separated pieces in 5.5.1 but keeps them literal in 7.0', () => {
    const body = [
      '0 @I1@ INDI',
      '1 NAME Maria /Ivanova/',
      '2 GIVN Maria, Elisabeth',
      '2 NICK Masha, Mashka',
      '2 SURN Ivanova, Petrova',
      '0 TRLR',
      '',
    ];
    const fixture = makeRepo();
    try {
      importGedcomDataset(datasetOf([...HEAD_70, ...body].join('\n')), fixture.service);
      const seven = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(nameFieldValues(seven, 'GIVN')).toEqual(['Maria, Elisabeth']);
      expect(nameFieldValues(seven, 'NICK')).toEqual(['Masha, Mashka']);
      expect(nameFieldValues(seven, 'SURN')).toEqual(['Ivanova, Petrova']);
    } finally {
      cleanupRepo(fixture);
    }

    const fixture551 = makeRepo();
    try {
      importGedcomDataset(datasetOf([...HEAD_551, ...body].join('\n')), fixture551.service);
      const five = fixture551.repo.listAllPersons()[0]!.names[0]!;
      expect(nameFieldValues(five, 'GIVN')).toEqual(['Maria', 'Elisabeth']);
      expect(nameFieldValues(five, 'NICK')).toEqual(['Masha Mashka']);
      expect(nameFieldValues(five, 'SURN')).toEqual(['Ivanova Petrova']);
    } finally {
      cleanupRepo(fixture551);
    }
  });
});

describe('GEDCOM name pieces export', () => {
  function kitchenTree(): ReturnType<typeof makeRepo> {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            type: 'birth',
            namePrefix: 'Dr.',
            givenName: 'Ivan',
            middleName: 'Johann',
            nickname: 'Vanya',
            surnamePrefix: 'von',
            surname: 'Petrov',
            nameSuffix: 'Jr.',
            patronymic: 'Ivanovich',
          },
          {
            id: 'N2',
            type: 'aka',
            givenName: 'Johnny',
          },
          {
            id: 'N3',
            type: 'aka',
            givenName: 'John',
          },
          {
            id: 'N4',
            type: 'religious',
            givenName: 'Anna',
          },
          {
            id: 'N5',
            type: 'married',
            givenName: 'Maria',
          },
          {
            id: 'N6',
            type: 'professional',
            givenName: 'Ivan',
          },
          {
            id: 'N7',
            type: 'aka',
            givenName: 'Johnny',
            surname: 'Doe',
          },
        ],
        facts: [],
      });
      return fixture;
    } catch (error) {
      cleanupRepo(fixture);
      throw error;
    }
  }

  it('rebuilds the payload and the pieces, with no SECG, _FULL, _MARNM or _AKA', () => {
    const fixture = kitchenTree();
    try {
      const dataset = buildGedcomDataset(fixture.service);
      const seven = serializeGedcom70(dataset);
      expect(seven.ok).toBe(true);
      if (!seven.ok) {
        return;
      }
      const text = seven.value.replaceAll('\r\n', '\n');
      expect(text).toContain('1 NAME Dr. Ivan Johann/von Petrov/Jr.');
      expect(text).toContain('2 GIVN Ivan');
      expect(text).toContain('2 GIVN Johann');
      expect(text).not.toContain('2 GIVN Ivan, Johann');
      expect(text).toContain('2 NICK Vanya');
      expect(text).toContain('2 SPFX von');
      expect(text).toContain('2 SURN Petrov');
      expect(text).toContain('2 NSFX Jr.');
      expect(text).toContain('2 _PATN Ivanovich');
      expect(text).toContain('2 TYPE OTHER\n3 PHRASE Religious');
      expect(text).toContain('2 TYPE MARRIED');
      expect(text).toContain('2 TYPE PROFESSIONAL');
      expect(text).toContain('2 TYPE AKA');
      for (const tag of ['SECG', '_SECG', '_FULL', '_MARNM', '_AKA', '_AKAN', '_RUFNAME']) {
        expect(text).not.toMatch(new RegExp(`^\\d+ ${tag}\\b`, 'm'));
      }
      expect(text).not.toMatch(/^2 TITL\b/m);

      const five = serializeGedcom551(dataset);
      expect(five.ok).toBe(true);
      if (!five.ok) {
        return;
      }
      const text551 = five.value.replaceAll('\r\n', '\n');
      expect(text551).toContain('2 GIVN Ivan, Johann');
      expect(text551).toContain('2 NICK Vanya');
      expect(text551).toContain('2 TYPE Religious');
      expect(text551).toContain('2 TYPE married');
      expect(text551).toContain('2 TYPE professional');
      expect(text551).toContain('2 TYPE aka');
      for (const tag of ['SECG', '_SECG', '_FULL', '_MARNM', '_AKA', '_AKAN', '_RUFNAME']) {
        expect(text551).not.toMatch(new RegExp(`^\\d+ ${tag}\\b`, 'm'));
      }
      expect(text551).not.toMatch(/^2 TITL\b/m);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not treat prototype keys and unknown values as name types', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          { id: 'N1', type: 'constructor', givenName: 'Ivan' },
          { id: 'N2', type: ' BIRTH ', givenName: 'Anna' },
        ],
        facts: [],
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 TYPE BIRTH');
      expect(text).not.toContain('2 TYPE OTHER');
      expect(text).not.toContain('3 PHRASE constructor');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips professional and religious names through 5.5.1', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            type: 'professional',
            givenName: 'Ivan',
          },
          {
            id: 'N2',
            type: 'religious',
            givenName: 'Anna',
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom551(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 TYPE professional');
      expect(text).toContain('2 TYPE Religious');
      expect(text).not.toContain('2 _PRIM Y');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.service);
        const names = target.repo.listAllPersons()[0]!.names;
        expect(names.map((name) => name.type)).toEqual(['professional', 'religious']);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('writes and round-trips the religious name type', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [{ id: 'N1', type: 'religious', givenName: 'Anna' }],
        facts: [],
      });
      const dataset = buildGedcomDataset(fixture.service);
      const seven = serializeGedcom70(dataset);
      expect(seven.ok).toBe(true);
      if (!seven.ok) {
        return;
      }
      const text = seven.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 TYPE OTHER\n3 PHRASE Religious');

      const five = serializeGedcom551(dataset);
      expect(five.ok).toBe(true);
      if (!five.ok) {
        return;
      }
      const text551 = five.value.replaceAll('\r\n', '\n');
      expect(text551).toContain('2 TYPE Religious');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(seven.value), target.service);
        expect(target.repo.listAllPersons()[0]!.names.map((name) => name.type)).toEqual(['religious']);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('writes the displayable default name before a payload-empty name', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          { id: 'N1', nickname: 'Masha' },
          { id: 'N2', type: 'birth', givenName: 'Anna', surname: 'Ivanova' },
        ],
        facts: [],
      });
      const dataset = buildGedcomDataset(fixture.service);
      const indi = dataset.records.find((record) => record.tag === 'INDI');
      if (indi?.tag !== 'INDI') {
        throw new Error('expected an INDI record');
      }
      expect(indi.names?.map((name) => name.payload.given)).toEqual(['Anna', undefined]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a slash inside a surname out of the NAME delimiter syntax', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            givenName: 'John',
            surname: 'A/B',
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('1 NAME John/A\u2215B/');
      expect(text).toContain('2 SURN A/B');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.service);
        const name = target.repo.listAllPersons()[0]!.names[0]!;
        expect(nameFieldValues(name, 'GIVN')).toEqual(['John']);
        expect(nameFieldValues(name, 'SURN')).toEqual(['A/B']);
        expect(namePayload(name)).toBe('John A/B');
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('matches a slash-containing prefix in the sanitized payload on re-import', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            namePrefix: 'A/B',
            givenName: 'John',
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 NPFX A/B');
      expect(text).toContain('1 NAME A\u2215B John//');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.service);
        const name = target.repo.listAllPersons()[0]!.names[0]!;
        expect(nameFieldValues(name, 'NPFX')).toEqual(['A/B']);
        expect(nameFieldValues(name, 'GIVN')).toEqual(['John']);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips the name pieces through export and import', () => {
    const fixture = kitchenTree();
    try {
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.service);
        const names = target.repo.listAllPersons()[0]!.names;
        expect(names.map((name) => name.type)).toEqual([
          'birth',
          'married',
          'aka',
          'aka',
          'aka',
          'professional',
          'religious',
        ]);
        expect(nameFieldValues(names[0]!, 'GIVN')).toEqual(['Ivan', 'Johann']);
        expect(nameFieldValues(names[0]!, 'NICK')).toEqual(['Vanya']);
        expect(nameFieldValues(names[0]!, 'NPFX')).toEqual(['Dr.']);
        expect(nameFieldValues(names[0]!, 'SPFX')).toEqual(['von']);
        expect(nameFieldValues(names[0]!, 'SURN')).toEqual(['Petrov']);
        expect(nameFieldValues(names[0]!, 'NSFX')).toEqual(['Jr.']);
        expect(names[0]?.patronymic).toBe('Ivanovich');
        expect(names[1]?.type).toBe('married');
        const john = names.find((name) => name.givenName === 'John' && name.surname === undefined)!;
        const johnny = names.find((name) => name.givenName === 'Johnny' && name.surname === undefined)!;
        const johnnyDoe = names.find((name) => name.givenName === 'Johnny' && name.surname === 'Doe')!;
        expect(john.type).toBe('aka');
        expect(johnny.type).toBe('aka');
        expect(johnnyDoe.type).toBe('aka');
        expect(names.find((name) => name.type === 'professional')?.givenName).toBe('Ivan');
        expect(names.find((name) => name.type === 'religious')?.givenName).toBe('Anna');
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips a given name that equals the patronymic', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        facts: [],
        names: [
          {
            id: 'N1',
            givenName: 'Ali',
            middleName: 'Hassan',
            patronymic: 'Ali',
            surname: 'Khan',
          },
        ],
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.service);
        const name = target.repo.listAllPersons()[0]!.names[0]!;
        expect(name).toMatchObject({
          givenName: 'Ali',
          middleName: 'Hassan',
          patronymic: 'Ali',
          surname: 'Khan',
        });
        expect(namePayload(name)).toBe('Ali Hassan Ali Khan');
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });
});
