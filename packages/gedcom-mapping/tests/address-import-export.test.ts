import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { buildGedcomDataset, importGedcomDataset } from '../src';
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
  importGedcomDataset(parseDataset(lines), fixture.service);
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

  it('folds a structured-only address into the address text', () => {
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

  it('turns a direct INDI.ADDR vendor address into a RESI fact', () => {
    const fixture = importLines([...HEADER, ...PERSON, '1 ADDR 3 Person Lane', '2 CONT Apt 2', '2 CITY Springfield']);
    try {
      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.facts).toHaveLength(1);
      const fact = person.facts[0]!;
      expect(fact).toMatchObject({ type: 'RESI', personId: person.id });
      expect(fixture.repo.getAddress(fact.addressId!)?.address).toBe('3 Person Lane\nApt 2');

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('1 RESI');
      expect(serialized.value).toContain('2 ADDR 3 Person Lane');
      expect(serialized.value).not.toMatch(/^1 ADDR /m);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not create empty addresses for contact-only fact and repository blocks', () => {
    const fixture = importLines([
      ...HEADER,
      '0 @R1@ REPO',
      '1 NAME Archive',
      '1 ADDR',
      '2 EMAIL repo@example.org',
      ...PERSON,
      '1 BIRT',
      '2 ADDR',
      '3 EMAIL fact@example.org',
    ]);
    try {
      const person = fixture.repo.listAllPersons()[0]!;
      const fact = person.facts.find((entry) => entry.type === 'BIRT')!;
      const repository = fixture.repo.listRepositories()[0]!;
      expect(fixture.repo.listAddresses()).toEqual([]);
      expect(repository.addressId).toBeUndefined();
      expect(fact.addressId).toBeUndefined();
      expect(fixture.repo.listContactsFor('repository', repository.id)).toMatchObject([
        { kind: 'email', value: 'repo@example.org' },
      ]);
      expect(fixture.repo.listContactsFor('fact', fact.id)).toMatchObject([
        { kind: 'email', value: 'fact@example.org' },
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not create a RESI fact for an ADDR that holds only contacts', () => {
    const fixture = importLines([...HEADER, ...PERSON, '1 ADDR', '2 EMAIL person@example.org']);
    try {
      const person = fixture.repo.listAllPersons()[0]!;
      expect(person.facts).toEqual([]);
      expect(fixture.repo.listAddresses()).toEqual([]);
      expect(fixture.repo.listContactsFor('person', person.id)).toMatchObject([
        { kind: 'email', value: 'person@example.org' },
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('hoists ADDR notes onto the owning repository, fact or synthetic residence fact', () => {
    const fixture = importLines([
      ...HEADER,
      '0 @R1@ REPO',
      '1 NAME Archive',
      '1 ADDR Archive Lane',
      '2 NOTE Repository address note',
      ...PERSON,
      '1 BIRT',
      '2 ADDR 1 Main Street',
      '3 NOTE Fact address note',
      '1 ADDR 3 Person Lane',
      '2 NOTE Person address note',
    ]);
    try {
      const { repo } = fixture;
      expect(repo.listNotes().filter((note) => note.targetType === 'address')).toEqual([]);
      const repository = repo.listRepositories()[0]!;
      const person = repo.listAllPersons()[0]!;
      const birth = person.facts.find((fact) => fact.type === 'BIRT')!;
      const residence = person.facts.find((fact) => fact.type === 'RESI')!;
      expect(repo.listNotesFor('repository', repository.id).map((note) => note.text)).toEqual([
        'Repository address note',
      ]);
      expect(repo.listNotesFor('fact', birth.id).map((note) => note.text)).toEqual(['Fact address note']);
      expect(repo.listNotesFor('fact', residence.id).map((note) => note.text)).toEqual(['Person address note']);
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
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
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
