import { describe, expect, it } from 'vitest';
import {
  compareFamiliesByPartners,
  compareIds,
  compareLabels,
  comparePersonsByName,
  compareText,
  personNameSortKey,
  type FamilyNameRecord,
  type FamilyNameSortPlaceholders,
  type NameParts,
  type PersonNameRecord,
} from '../src';

const UNNAMED_PERSON = 'Unnamed person';
const FAMILY_PLACEHOLDERS: FamilyNameSortPlaceholders = {
  person: UNNAMED_PERSON,
  missingPerson: 'Missing person',
  family: 'Unnamed family',
};

function person(id: string, name: Partial<NameParts> = {}): PersonNameRecord {
  return {
    id,
    names: [{ id: `${id}-n`, ...name }],
  };
}

function sortedIds(people: PersonNameRecord[], placeholder = UNNAMED_PERSON): string[] {
  return [...people].sort((left, right) => comparePersonsByName(left, right, placeholder)).map((entry) => entry.id);
}

function family(id: string, partners: string[], children: string[] = []): FamilyNameRecord {
  return { id, partners, children };
}

describe('compareText and compareLabels', () => {
  it('orders Cyrillic and embedded numbers naturally', () => {
    expect(compareText('Абрамов', 'Яблоков')).toBeLessThan(0);
    expect(compareText('Дом 2', 'Дом 10')).toBeLessThan(0);
  });

  it('trims labels and sorts empty ones last', () => {
    expect(compareLabels('  Ivanov ', 'Abramov')).toBeGreaterThan(0);
    expect(compareLabels('', 'Abramov')).toBeGreaterThan(0);
    expect(compareLabels('Abramov', '')).toBeLessThan(0);
    expect(compareLabels('  ', '')).toBe(0);
  });

  it('compares record ids as raw strings rather than numeric collation', () => {
    const first = 'a01b1000-0000-4000-8000-000000000000';
    const second = 'a1b01000-0000-4000-8000-000000000000';
    expect(compareIds(first, second)).toBeLessThan(0);
    expect(compareIds(second, first)).toBeGreaterThan(0);
    expect(compareIds(first, first)).toBe(0);
  });
});

describe('comparePersonsByName', () => {
  it('puts surname before given name', () => {
    expect(
      sortedIds([
        person('P1', { givenName: 'Anna', surname: 'Yablokova' }),
        person('P2', { givenName: 'Yakov', surname: 'Abramov' }),
      ]),
    ).toEqual(['P2', 'P1']);
  });

  it('uses given name when surnames are equal', () => {
    expect(
      sortedIds([
        person('P1', { givenName: 'Boris', surname: 'Ivanov' }),
        person('P2', { givenName: 'Anton', surname: 'Ivanov' }),
      ]),
    ).toEqual(['P2', 'P1']);
  });

  it('orders patronymic before middle name, then prefix, surname prefix, suffix and nickname', () => {
    expect(
      sortedIds([
        person('P1', { surname: 'Ivanov', givenName: 'Ivan', middleName: 'A', patronymic: 'Borisovich' }),
        person('P2', { surname: 'Ivanov', givenName: 'Ivan', middleName: 'Z', patronymic: 'Alekseevich' }),
      ]),
    ).toEqual(['P2', 'P1']);

    expect(
      sortedIds([
        person('P1', { surname: 'Ivanov', givenName: 'Ivan', surnamePrefix: 'B', namePrefix: 'Z' }),
        person('P2', { surname: 'Ivanov', givenName: 'Ivan', surnamePrefix: 'A', namePrefix: 'Y' }),
      ]),
    ).toEqual(['P2', 'P1']);

    expect(
      sortedIds([
        person('P1', { surname: 'Ivanov', givenName: 'Ivan', namePrefix: 'Dr.', nameSuffix: 'Z' }),
        person('P2', { surname: 'Ivanov', givenName: 'Ivan', namePrefix: 'Mr.', nameSuffix: 'A' }),
      ]),
    ).toEqual(['P1', 'P2']);

    expect(
      sortedIds([
        person('P1', { surname: 'Ivanov', givenName: 'Ivan', nameSuffix: 'A', nickname: 'Z' }),
        person('P2', { surname: 'Ivanov', givenName: 'Ivan', nameSuffix: 'B', nickname: 'A' }),
      ]),
    ).toEqual(['P1', 'P2']);

    expect(
      sortedIds([
        person('P1', { surname: 'Ivanov', givenName: 'Ivan', nameSuffix: 'Jr.', nickname: 'Vanya' }),
        person('P2', { surname: 'Ivanov', givenName: 'Ivan', nameSuffix: 'Jr.', nickname: 'Vano' }),
      ]),
    ).toEqual(['P2', 'P1']);
  });

  it('sorts unnamed people by the localized placeholder instead of the id and breaks ties by id', () => {
    const placeholder = 'Middle';
    expect(
      sortedIds(
        [
          person('P1', { givenName: 'Anna' }),
          person('P4'),
          person('P2', { surname: 'Zulu', givenName: 'Zoe' }),
          person('P3', { surname: 'Alpha', givenName: 'Ada' }),
        ],
        placeholder,
      ),
    ).toEqual(['P3', 'P4', 'P2', 'P1']);
  });

  it('uses only the placeholder key for a person whose name has no display payload', () => {
    const onlyNickname = {
      id: 'P1',
      names: [{ id: 'N1', nickname: 'Vanya' }],
    };
    expect(personNameSortKey(onlyNickname, UNNAMED_PERSON)).toEqual([UNNAMED_PERSON]);
    expect(personNameSortKey(undefined, UNNAMED_PERSON)).toEqual([UNNAMED_PERSON]);
  });

  it('breaks a full name tie by id', () => {
    const ivan = { surname: 'Ivanov', givenName: 'Ivan' };
    expect(sortedIds([person('P2', ivan), person('P1', ivan)])).toEqual(['P1', 'P2']);
  });

  it('uses the default name rather than the first name row', () => {
    const record: PersonNameRecord = {
      id: 'P1',
      names: [
        { id: 'married', type: 'married', surname: 'Zed' },
        { id: 'birth', type: 'birth', surname: 'Abramov' },
      ],
    };
    expect(personNameSortKey(record, UNNAMED_PERSON)[0]).toBe('Abramov');
  });
});

describe('compareFamiliesByPartners', () => {
  const people = new Map<string, PersonNameRecord>([
    ['P1', person('P1', { surname: 'Petrov', givenName: 'Ivan' })],
    ['P2', person('P2', { surname: 'Ivanova', givenName: 'Maria' })],
    ['P3', person('P3', { surname: 'Abramov', givenName: 'Boris' })],
    ['P4', person('P4', { surname: 'Abramova', givenName: 'Anna' })],
  ]);

  it('orders by the first partner, then the second, then family id', () => {
    const families = [
      family('F1', ['P1', 'P2']),
      family('F2', ['P3', 'P4']),
      family('F3', ['P1']),
      family('F4', ['P3', 'P4']),
    ];
    expect(
      [...families]
        .sort((left, right) => compareFamiliesByPartners(left, right, people, FAMILY_PLACEHOLDERS))
        .map((entry) => entry.id),
    ).toEqual(['F2', 'F4', 'F1', 'F3']);
  });

  it('sorts families without named partners by the family placeholder and id', () => {
    const withUnnamed = new Map(people);
    withUnnamed.set('P5', person('P5'));
    const empty = family('F2', []);
    const unnamedPartner = family('F1', ['P5']);
    const missingPartner = family('F3', ['missing']);
    const named = family('F4', ['P3']);
    expect(
      [empty, unnamedPartner, missingPartner, named]
        .sort((left, right) => compareFamiliesByPartners(left, right, withUnnamed, FAMILY_PLACEHOLDERS))
        .map((entry) => entry.id),
    ).toEqual(['F4', 'F1', 'F2', 'F3']);
  });

  it('uses the named child fallback when a family has no partners', () => {
    const withChild = family('F1', [], ['P3']);
    const withUnnamedChild = family('F2', [], ['P4']);
    const childless = family('F3', []);
    const families = [childless, withUnnamedChild, withChild];
    expect(
      [...families]
        .sort((left, right) => compareFamiliesByPartners(left, right, people, FAMILY_PLACEHOLDERS))
        .map((entry) => entry.id),
    ).toEqual(['F1', 'F2', 'F3']);
  });

  it('breaks equal partner keys by family id', () => {
    const first = family('F2', ['P1']);
    const second = family('F1', ['P1']);
    expect(
      [first, second]
        .sort((left, right) => compareFamiliesByPartners(left, right, people, FAMILY_PLACEHOLDERS))
        .map((entry) => entry.id),
    ).toEqual(['F1', 'F2']);
  });
});
