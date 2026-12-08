import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom551, serializeGedcom70 } from '@doru/gedcom';
import type { GedcomDataset } from '@doru/gedcom';
import { namePayload, namePieceValues } from '@doru/domain';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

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
        '2 NOTE a name note',
        '2 SOUR @S1@',
        '1 NAME John /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Nickname',
        '1 NAME Johnny /Doe/',
        '2 TYPE OTHER',
        '3 PHRASE Name Variation',
        '1 NAME Ivan /Sidorov/',
        '2 TYPE MARRIED',
        '0 TRLR',
        '',
      ].join('\n');
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);

      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.names).toHaveLength(7);
      const [name] = person.names;
      expect(name?.primary).toBe(true);
      expect(name?.type).toBe('birth');
      expect(name?.title).toBe('Professor');
      expect(namePieceValues(name!, 'NPFX')).toEqual(['Dr.']);
      expect(namePieceValues(name!, 'GIVN')).toEqual(['Ivan', 'Johann', 'Elisabeth', 'Maria', 'Olga', 'Anna']);
      expect(namePieceValues(name!, 'NICK')).toEqual(['Vanya']);
      expect(namePieceValues(name!, 'SPFX')).toEqual(['von']);
      expect(namePieceValues(name!, 'SURN')).toEqual(['Petrov']);
      expect(namePieceValues(name!, 'NSFX')).toEqual(['Jr.']);
      expect(namePayload(name!)).toBe('Dr. Ivan Johann Elisabeth Maria Olga Anna von Petrov Jr.');
      expect(fixture.repo.listNotesFor('name', name!.id).map((note) => note.text)).toEqual(['a name note']);
      expect(fixture.repo.listCitationRecordsFor('name', name!.id)).toHaveLength(1);

      const [nickname, variation, married, marriedVendor, aka, akaVendor] = person.names.slice(1);
      expect(nickname).toMatchObject({ type: 'nick' });
      expect(variation).toMatchObject({ type: 'variation' });
      expect(married).toMatchObject({ type: 'married' });
      expect(nickname?.primary).toBeUndefined();
      expect(marriedVendor).toMatchObject({ type: 'married' });
      expect(namePieceValues(marriedVendor!, 'GIVN')).toEqual(['Mary']);
      expect(namePieceValues(marriedVendor!, 'SURN')).toEqual(['Smith']);
      expect(aka).toMatchObject({ type: 'aka' });
      expect(namePieceValues(aka!, 'GIVN')).toEqual(['Johnny']);
      expect(akaVendor).toMatchObject({ type: 'aka' });
      expect(namePieceValues(akaVendor!, 'GIVN')).toEqual(['Johnny']);
      expect(namePieceValues(akaVendor!, 'SURN')).toEqual(['Doe']);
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
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(namePieceValues(names[0]!, 'GIVN')).toEqual(['Plato']);
      expect(namePieceValues(names[0]!, 'SURN')).toEqual([]);
      expect(namePieceValues(names[1]!, 'GIVN')).toEqual(['Ivan']);
      expect(namePieceValues(names[2]!, 'SURN')).toEqual(['Petrov']);
      expect(namePieceValues(names[3]!, 'GIVN')).toEqual(['John Doe']);
      expect(namePieceValues(names[4]!, 'GIVN')).toEqual(['A/B/C/D']);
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
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const names = fixture.repo.listAllPersons()[0]!.names;

      // A partial given name keeps the uncovered payload tokens.
      expect(namePieceValues(names[0]!, 'NPFX')).toEqual(['Dr.']);
      expect(namePieceValues(names[0]!, 'GIVN')).toEqual(['John', 'William']);
      expect(namePieceValues(names[0]!, 'SURN')).toEqual(['Doe']);

      // A particle before the explicit surname stays before it.
      expect(namePieceValues(names[1]!, 'GIVN')).toEqual([]);
      expect(namePieceValues(names[1]!, 'SURN')).toEqual(['de la', 'Cruz']);
      expect(namePayload(names[1]!)).toBe('de la Cruz');

      // An empty explicit piece is not coverage: the payload fills the kind.
      expect(namePieceValues(names[2]!, 'GIVN')).toEqual(['Ivan']);
      expect(namePieceValues(names[2]!, 'SURN')).toEqual(['Petrov']);

      // Complete pieces do not duplicate the payload tokens.
      expect(namePieceValues(names[3]!, 'GIVN')).toEqual(['Maria']);
      expect(namePieceValues(names[3]!, 'SURN')).toEqual(['Ivanova']);

      // 7.0 keeps a comma inside one literal piece; it is still complete.
      expect(namePieceValues(names[4]!, 'GIVN')).toEqual(['Maria, Elisabeth']);
      expect(namePieceValues(names[4]!, 'SURN')).toEqual(['Ivanova']);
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
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(namePieceValues(names[0]!, 'GIVN')).toEqual(['Henry Newton']);
      expect(namePayload(names[0]!)).toBe('Henry Newton Gresham');
      expect(namePieceValues(names[1]!, 'GIVN')).toEqual(['Henry', 'Newton']);
      // A partially repeated vendor value is a distinct middle name: keep it
      // whole instead of deleting the repeated word.
      expect(namePieceValues(names[2]!, 'GIVN')).toEqual(['Anne', 'Mary Anne']);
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
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(namePieceValues(name, 'NPFX')).toEqual(['Dr. A']);
      expect(namePieceValues(name, 'GIVN')).toEqual(['A']);
      expect(namePieceValues(name, 'SURN')).toEqual(['Doe']);
      expect(namePayload(name)).toBe('Dr. A A Doe');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves explicit 7.0 OTHER phrases instead of collapsing them to internal types', () => {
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
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const names = fixture.repo.listAllPersons()[0]!.names;
      expect(names.map((name) => name.type)).toEqual(['other', 'other', 'nick', 'variation']);
      expect(names[0]).toMatchObject({ type: 'other', typePhrase: 'Professional' });
      expect(names[1]).toMatchObject({ type: 'other', typePhrase: 'Other' });

      const target = makeRepo();
      try {
        const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
        expect(serialized.ok).toBe(true);
        if (!serialized.ok) {
          return;
        }
        const text = serialized.value.replaceAll('\r\n', '\n');
        expect(text).toContain('2 TYPE OTHER\n3 PHRASE Professional');
        expect(text).toContain('2 TYPE OTHER\n3 PHRASE Other');
        importGedcomDataset(datasetOf(serialized.value), target.repo);
        const roundTripped = target.repo.listAllPersons()[0]!.names;
        expect(roundTripped[0]).toMatchObject({ type: 'other', typePhrase: 'Professional' });
        expect(roundTripped[1]).toMatchObject({ type: 'other', typePhrase: 'Other' });
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the payload out of a conflict: explicit pieces win', () => {
    const fixture = makeRepo();
    try {
      const GEDCOM = [...HEAD_70, '0 @I1@ INDI', '1 NAME 山田 /太郎/', '2 GIVN 太郎', '2 SURN 山田', '0 TRLR', ''].join(
        '\n',
      );
      importGedcomDataset(datasetOf(GEDCOM), fixture.repo);
      const name = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(namePieceValues(name, 'GIVN')).toEqual(['太郎']);
      expect(namePieceValues(name, 'SURN')).toEqual(['山田']);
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
      importGedcomDataset(datasetOf([...HEAD_70, ...body].join('\n')), fixture.repo);
      const seven = fixture.repo.listAllPersons()[0]!.names[0]!;
      expect(namePieceValues(seven, 'GIVN')).toEqual(['Maria, Elisabeth']);
      expect(namePieceValues(seven, 'NICK')).toEqual(['Masha, Mashka']);
      expect(namePieceValues(seven, 'SURN')).toEqual(['Ivanova, Petrova']);
    } finally {
      cleanupRepo(fixture);
    }

    const fixture551 = makeRepo();
    try {
      importGedcomDataset(datasetOf([...HEAD_551, ...body].join('\n')), fixture551.repo);
      const five = fixture551.repo.listAllPersons()[0]!.names[0]!;
      expect(namePieceValues(five, 'GIVN')).toEqual(['Maria', 'Elisabeth']);
      expect(namePieceValues(five, 'NICK')).toEqual(['Masha', 'Mashka']);
      expect(namePieceValues(five, 'SURN')).toEqual(['Ivanova', 'Petrova']);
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
            primary: true,
            title: 'Professor',
            pieces: [
              { id: 'P1', kind: 'NPFX', value: 'Dr.', position: 0 },
              { id: 'P2', kind: 'GIVN', value: 'Ivan', position: 1 },
              { id: 'P3', kind: 'GIVN', value: 'Johann', position: 2 },
              { id: 'P4', kind: 'NICK', value: 'Vanya', position: 3 },
              { id: 'P5', kind: 'SPFX', value: 'von', position: 4 },
              { id: 'P6', kind: 'SURN', value: 'Petrov', position: 5 },
              { id: 'P7', kind: 'NSFX', value: 'Jr.', position: 6 },
            ],
          },
          {
            id: 'N2',
            type: 'nick',
            pieces: [{ id: 'P8', kind: 'GIVN', value: 'Johnny', position: 0 }],
          },
          {
            id: 'N3',
            type: 'variation',
            pieces: [{ id: 'P9', kind: 'GIVN', value: 'John', position: 0 }],
          },
          {
            id: 'N4',
            type: 'other',
            typePhrase: 'Name at court',
            pieces: [{ id: 'P10', kind: 'GIVN', value: 'Anna', position: 0 }],
          },
          {
            id: 'N5',
            type: 'married',
            pieces: [{ id: 'P11', kind: 'GIVN', value: 'Maria', position: 0 }],
          },
          {
            id: 'N6',
            type: 'professional',
            pieces: [{ id: 'P12', kind: 'GIVN', value: 'Ivan', position: 0 }],
          },
          {
            id: 'N7',
            type: 'aka',
            pieces: [
              { id: 'P13', kind: 'GIVN', value: 'Johnny', position: 0 },
              { id: 'P14', kind: 'SURN', value: 'Doe', position: 1 },
            ],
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
      const dataset = buildGedcomDataset(fixture.repo);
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
      expect(text).toContain('2 TITL Professor');
      expect(text).toContain('2 TYPE OTHER\n3 PHRASE Nickname');
      expect(text).toContain('2 TYPE OTHER\n3 PHRASE Name Variation');
      expect(text).toContain('2 TYPE OTHER\n3 PHRASE Name at court');
      expect(text).toContain('2 TYPE MARRIED');
      expect(text).toContain('2 TYPE PROFESSIONAL');
      expect(text).toContain('2 TYPE AKA');
      for (const tag of ['SECG', '_SECG', '_FULL', '_MARNM', '_AKA', '_AKAN']) {
        expect(text).not.toMatch(new RegExp(`^\\d+ ${tag}\\b`, 'm'));
      }

      const five = serializeGedcom551(dataset);
      expect(five.ok).toBe(true);
      if (!five.ok) {
        return;
      }
      const text551 = five.value.replaceAll('\r\n', '\n');
      expect(text551).toContain('2 GIVN Ivan, Johann');
      expect(text551).toContain('2 NICK Vanya');
      expect(text551).toContain('2 TYPE nick');
      expect(text551).toContain('2 TYPE variation');
      expect(text551).toContain('2 TYPE Name at court');
      expect(text551).toContain('2 TYPE married');
      expect(text551).toContain('2 TYPE professional');
      expect(text551).toContain('2 TYPE aka');
      for (const tag of ['SECG', '_SECG', '_FULL', '_MARNM', '_AKA', '_AKAN']) {
        expect(text551).not.toMatch(new RegExp(`^\\d+ ${tag}\\b`, 'm'));
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips professional and a primary other through 5.5.1', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            type: 'professional',
            pieces: [{ id: 'P1', kind: 'GIVN', value: 'Ivan', position: 0 }],
          },
          {
            id: 'N2',
            type: 'other',
            primary: true,
            pieces: [{ id: 'P2', kind: 'GIVN', value: 'Anna', position: 0 }],
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom551(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 TYPE professional');
      expect(text).toContain('2 TYPE other');
      expect(text).toContain('2 _PRIM Y');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.repo);
        const names = target.repo.listAllPersons()[0]!.names;
        expect(names.map((name) => name.type)).toEqual(['professional', 'other']);
        expect(names[0]?.primary).toBeUndefined();
        expect(names[1]?.primary).toBe(true);
      } finally {
        cleanupRepo(target);
      }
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
            pieces: [
              { id: 'P1', kind: 'GIVN', value: 'John', position: 0 },
              { id: 'P2', kind: 'SURN', value: 'A/B', position: 1 },
            ],
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('1 NAME John/A\u2215B/');
      expect(text).toContain('2 SURN A/B');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.repo);
        const name = target.repo.listAllPersons()[0]!.names[0]!;
        expect(namePieceValues(name, 'GIVN')).toEqual(['John']);
        expect(namePieceValues(name, 'SURN')).toEqual(['A/B']);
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
            pieces: [
              { id: 'P1', kind: 'NPFX', value: 'A/B', position: 0 },
              { id: 'P2', kind: 'GIVN', value: 'John', position: 1 },
            ],
          },
        ],
        facts: [],
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const text = serialized.value.replaceAll('\r\n', '\n');
      expect(text).toContain('2 NPFX A/B');
      expect(text).toContain('1 NAME A\u2215B John//');

      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.repo);
        const name = target.repo.listAllPersons()[0]!.names[0]!;
        expect(namePieceValues(name, 'NPFX')).toEqual(['A/B']);
        expect(namePieceValues(name, 'GIVN')).toEqual(['John']);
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
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      const target = makeRepo();
      try {
        importGedcomDataset(datasetOf(serialized.value), target.repo);
        const names = target.repo.listAllPersons()[0]!.names;
        expect(names.map((name) => name.type)).toEqual([
          'birth',
          'nick',
          'variation',
          'other',
          'married',
          'professional',
          'aka',
        ]);
        expect(namePieceValues(names[0]!, 'GIVN')).toEqual(['Ivan', 'Johann']);
        expect(namePieceValues(names[0]!, 'NICK')).toEqual(['Vanya']);
        expect(namePieceValues(names[0]!, 'NPFX')).toEqual(['Dr.']);
        expect(namePieceValues(names[0]!, 'SPFX')).toEqual(['von']);
        expect(namePieceValues(names[0]!, 'SURN')).toEqual(['Petrov']);
        expect(namePieceValues(names[0]!, 'NSFX')).toEqual(['Jr.']);
        expect(names[1]?.type).toBe('nick');
        expect(names[2]?.type).toBe('variation');
        expect(names[3]).toMatchObject({ type: 'other', typePhrase: 'Name at court' });
        expect(names[4]?.type).toBe('married');
        expect(names[5]?.type).toBe('professional');
        expect(names[6]).toMatchObject({ type: 'aka' });
        expect(namePieceValues(names[6]!, 'GIVN')).toEqual(['Johnny']);
        expect(namePieceValues(names[6]!, 'SURN')).toEqual(['Doe']);
      } finally {
        cleanupRepo(target);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });
});
