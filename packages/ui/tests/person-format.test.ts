import { describe, expect, it } from 'vitest';
import type { FactRecord, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import {
  displayName,
  factOwnerName,
  familyLabel,
  formatAddress,
  formatDate,
  initials,
  lifeSpan,
  kindMark,
  years,
} from '../src/domain/format/format';

const person = (overrides: Partial<NewRecord<PersonRecord>> = {}): NewRecord<PersonRecord> => ({
  id: 'P1',
  sex: 'U',
  names: [],
  facts: [],
  ...overrides,
});

type TestNameKind = 'NPFX' | 'GIVN' | 'NICK' | 'SPFX' | 'SURN' | 'NSFX';

const name = (id: string, ...parts: Array<[TestNameKind, string]>) => {
  const fields: Record<string, string> = {};
  let hasGiven = false;
  for (const [kind, value] of parts) {
    const field =
      kind === 'NPFX'
        ? 'namePrefix'
        : kind === 'GIVN'
          ? hasGiven
            ? 'middleName'
            : 'givenName'
          : kind === 'NICK'
            ? 'nickname'
            : kind === 'SPFX'
              ? 'surnamePrefix'
              : kind === 'SURN'
                ? 'surname'
                : 'nameSuffix';
    if (kind === 'GIVN') hasGiven = true;
    fields[field] = fields[field] === undefined ? value : `${fields[field]} ${value}`;
  }
  return { id, ...fields };
};

describe('displayName', () => {
  it('returns "?" for a missing person', () => {
    expect(displayName(undefined)).toBe('?');
  });

  it('falls back to the id when the person has no names', () => {
    expect(displayName(person())).toBe('P1');
  });

  it('joins the name fields', () => {
    expect(displayName(person({ names: [name('N1', ['GIVN', 'Ivan'], ['SURN', 'Petrov'])] }))).toBe('Ivan Petrov');
  });

  it('joins only the pieces that are present', () => {
    expect(displayName(person({ names: [name('N1', ['GIVN', 'Ivan'])] }))).toBe('Ivan');
    expect(displayName(person({ names: [name('N1')] }))).toBe('P1');
  });

  it('prefers the untyped default over a birth name', () => {
    expect(
      displayName(
        person({
          names: [
            { ...name('N1', ['GIVN', 'Maria'], ['SURN', 'Ivanova']), type: 'birth' },
            { ...name('N2', ['GIVN', 'Maria'], ['SURN', 'Petrova']) },
          ],
        }),
      ),
    ).toBe('Maria Petrova');
  });

  it('prefers a spelled name over a payload-empty untyped name', () => {
    expect(
      displayName(
        person({
          names: [
            { ...name('N1', ['GIVN', 'Maria'], ['SURN', 'Ivanova']), type: 'birth' },
            name('N2', ['NICK', 'Masha']),
          ],
        }),
      ),
    ).toBe('Maria Ivanova');
  });

  it('prefers the birth name over a married name', () => {
    expect(
      displayName(
        person({
          names: [
            { ...name('N1', ['GIVN', 'Maria'], ['SURN', 'Ivanova']), type: 'married' },
            { ...name('N2', ['GIVN', 'Maria'], ['SURN', 'Petrova']), type: 'birth' },
          ],
        }),
      ),
    ).toBe('Maria Petrova');
  });

  it('falls back to the lexicographically first name when types tie', () => {
    expect(
      displayName(
        person({
          names: [name('N1', ['GIVN', 'Ivan']), name('N2', ['GIVN', 'Vanya'])],
        }),
      ),
    ).toBe('Ivan');
  });

  it('ranks maiden above married, untyped above aka, and other last', () => {
    const ranked = (types: Array<[string | undefined, string]>): string =>
      displayName(
        person({
          names: types.map(([type, given], index) => ({
            ...name(`N${index + 1}`, ['GIVN', given]),
            ...(type !== undefined ? { type } : {}),
          })),
        }),
      );
    expect(
      ranked([
        ['married', 'Married'],
        ['maiden', 'Maiden'],
      ]),
    ).toBe('Maiden');
    expect(
      ranked([
        ['aka', 'Aka'],
        [undefined, 'Untyped'],
      ]),
    ).toBe('Untyped');
    expect(
      ranked([
        ['religious', 'Religious'],
        ['custom', 'Custom'],
      ]),
    ).toBe('Religious');
  });
});

describe('initials', () => {
  it('returns "?" without a name', () => {
    expect(initials(person())).toBe('?');
  });

  it('derives initials from the first two payload words', () => {
    expect(
      initials(person({ names: [name('N1', ['GIVN', 'Petrov'], ['GIVN', 'Ivan'], ['NSFX', 'Sergeevich'])] })),
    ).toBe('PI');
  });

  it('derives initials from given and surname', () => {
    expect(initials(person({ names: [name('N1', ['GIVN', 'Ivan'], ['SURN', 'Petrov'])] }))).toBe('IP');
  });

  it('prefers given and surname over middle names and the patronymic', () => {
    const withPatronymic = {
      ...name('N1', ['GIVN', 'Ivan'], ['GIVN', 'Sergeevich'], ['SURN', 'Petrov']),
      patronymic: 'Mikhailovich',
    };
    expect(initials(person({ names: [withPatronymic] }))).toBe('IP');
  });

  it('returns "?" when the name has no words', () => {
    expect(initials(person({ names: [name('N1')] }))).toBe('?');
  });

  it('uses the default name for the initials', () => {
    expect(
      initials(
        person({
          names: [
            { ...name('N1', ['GIVN', 'Maria'], ['SURN', 'Ivanova']), type: 'married' },
            { ...name('N2', ['GIVN', 'Maria'], ['SURN', 'Petrova']), type: 'birth' },
          ],
        }),
      ),
    ).toBe('MP');
  });
});

describe('lifeSpan', () => {
  const withFacts = (...facts: NewRecord<PersonRecord>['facts']): NewRecord<PersonRecord> =>
    person({
      facts,
    });

  const birth = (year: number) => ({
    id: 'E1',
    personId: 'P1',
    type: 'BIRT' as const,
    date: { kind: 'exact' as const, component: { year } },
  });
  const death = (year: number) => ({
    id: 'E2',
    personId: 'P1',
    type: 'DEAT' as const,
    date: { kind: 'exact' as const, component: { year } },
  });

  it('is empty without dates', () => {
    expect(lifeSpan(person())).toBe('');
  });

  it('shows one side when only birth or death is known', () => {
    expect(lifeSpan(withFacts(birth(1923)))).toBe('1923');
    expect(lifeSpan(withFacts(death(1990)))).toBe('1990');
  });

  it('appends the age when both years are exact', () => {
    expect(lifeSpan(withFacts(birth(1923), death(1990)))).toBe('1923 – 1990 (67)');
  });

  it('skips the age when it is negative or implausible', () => {
    expect(lifeSpan(withFacts(birth(1990), death(1923)))).toBe('1990 – 1923');
    expect(lifeSpan(withFacts(birth(1800), death(1990)))).toBe('1800 – 1990');
  });

  it('appends the age for approximate dates', () => {
    expect(
      lifeSpan(withFacts({ ...birth(1923), date: { kind: 'about', component: { year: 1923 } } }, death(1990))),
    ).toBe('~1923 – 1990 (67)');
  });

  it('ignores a negated death date', () => {
    expect(lifeSpan(withFacts(birth(1923), { ...death(1990), negation: true }))).toBe('1923');
  });
});

describe('years', () => {
  const withFacts = (...facts: NewRecord<PersonRecord>['facts']): NewRecord<PersonRecord> => person({ facts });

  it('is empty without birth or death', () => {
    expect(years(person())).toBe('');
  });

  it('shows the death year alone with an em dash', () => {
    expect(
      years(
        withFacts({
          id: 'E2',
          personId: 'P1',
          type: 'DEAT',
          date: { kind: 'exact', component: { year: 1990 } },
        }),
      ),
    ).toBe('— 1990');
  });

  it('ignores a negated death year', () => {
    expect(
      years(
        withFacts(
          { id: 'E1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1923 } } },
          {
            id: 'E2',
            personId: 'P1',
            type: 'DEAT',
            negation: true,
            date: { kind: 'exact', component: { year: 1990 } },
          },
        ),
      ),
    ).toBe('1923');
  });
});

describe('familyLabel', () => {
  const byId = (entries: NewRecord<PersonRecord>[]): Map<string, NewRecord<PersonRecord>> =>
    new Map(entries.map((entry) => [entry.id, entry]));

  it('joins partner names with "&"', () => {
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: ['P1', 'P2'], children: [] };
    expect(
      familyLabel(
        family,
        byId([
          person({ id: 'P1', names: [name('N1', ['GIVN', 'Ivan'])] }),
          person({ id: 'P2', names: [name('N2', ['GIVN', 'Maria'])] }),
        ]),
      ),
    ).toBe('Ivan & Maria');
  });

  it('falls back to the first child when there are no partners', () => {
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: [], children: ['K1', 'K2'] };
    expect(
      familyLabel(family, byId([person({ id: 'K1', names: [name('N1', ['GIVN', 'Kolya'])] }), person({ id: 'K2' })])),
    ).toBe('Kolya …');
  });

  it('falls back to the id', () => {
    expect(familyLabel({ id: 'F1', partners: [], children: [] }, byId([]))).toBe('F1');
  });
});

describe('factOwnerName', () => {
  const byId = (entries: NewRecord<PersonRecord>[]): Map<string, NewRecord<PersonRecord>> =>
    new Map(entries.map((entry) => [entry.id, entry]));

  it('names the owner person', () => {
    const fact: FactRecord = { id: 'E1', personId: 'P1', type: 'BIRT' };
    expect(factOwnerName(fact, byId([person({ names: [name('N1', ['GIVN', 'Ivan'])] })]), new Map())).toBe('Ivan');
  });

  it('names the owner family or returns "?"', () => {
    const fact: FactRecord = { id: 'E1', familyId: 'F1', type: 'MARR' };
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: ['P1'], children: [] };
    expect(
      factOwnerName(fact, byId([person({ names: [name('N1', ['GIVN', 'Ivan'])] })]), new Map([['F1', family]])),
    ).toBe('Ivan');
    expect(factOwnerName(fact, byId([]), new Map())).toBe('?');
  });

  it('returns "?" when the fact has no owner', () => {
    expect(factOwnerName({ id: 'E1', type: 'BIRT' }, byId([]), new Map())).toBe('?');
  });
});

describe('formatDate', () => {
  it('returns an empty string for a bare date', () => {
    expect(formatDate({ kind: 'exact' })).toBe('');
  });

  it('formats the year with the kind mark', () => {
    expect(formatDate({ kind: 'about', component: { year: 1923 } })).toBe('~1923');
  });

  it('appends the range end year', () => {
    expect(formatDate({ kind: 'range', component: { year: 1920 }, end: { year: 1930 } })).toBe('1920 — 1930');
  });

  it('shows every approximation kind', () => {
    expect(formatDate({ kind: 'calculated', component: { year: 1923 } })).toBe('c. 1923');
    expect(formatDate({ kind: 'estimated', component: { year: 1923 } })).toBe('est. 1923');
    expect(formatDate({ kind: 'about', component: { year: 1923 } })).toBe('~1923');
  });

  it('appends the period end year', () => {
    expect(formatDate({ kind: 'period', component: { year: 1920 }, end: { year: 1930 } })).toBe('1920 — 1930');
  });

  it('marks an open-ended period', () => {
    expect(formatDate({ kind: 'period', component: { year: 1900 } })).toBe('1900 —');
  });

  it('distinguishes a yearless period end from an open period', () => {
    expect(formatDate({ kind: 'period', component: { year: 1900 }, end: { month: 'JAN' } })).toBe('1900 — ?');
  });
});

describe('kindMark', () => {
  it('maps the date kinds to marks', () => {
    expect(kindMark('about')).toBe('~');
    expect(kindMark('calculated')).toBe('c. ');
    expect(kindMark('estimated')).toBe('est. ');
    expect(kindMark('before')).toBe('<');
    expect(kindMark('after')).toBe('>');
    expect(kindMark('exact')).toBe('');
    expect(kindMark('range')).toBe('');
    expect(kindMark('period')).toBe('');
  });
});

describe('formatAddress', () => {
  it('shows the payload and appends structured parts it does not contain', () => {
    expect(
      formatAddress({
        id: 'A1',
        address: '12 Archive Lane\nBuilding 3',
        city: 'Moscow',
        state: 'MO',
        postalCode: '123456',
        country: 'RU',
      }),
    ).toBe('12 Archive Lane, Building 3, Moscow, MO, 123456, RU');
  });

  it('does not duplicate structured parts already present in the payload', () => {
    expect(
      formatAddress({
        id: 'A1',
        address: '12 Archive Lane, Moscow, MO, 123456, RU',
        city: 'Moscow',
        state: 'MO',
        postalCode: '123456',
        country: 'RU',
      }),
    ).toBe('12 Archive Lane, Moscow, MO, 123456, RU');
  });

  it('keeps a city that only appears inside a street name', () => {
    expect(
      formatAddress({
        id: 'A1',
        address: '12 New York Avenue',
        city: 'New York',
      }),
    ).toBe('12 New York Avenue, New York');
  });

  it('suppresses structured parts already combined in one payload component', () => {
    expect(
      formatAddress({
        id: 'A1',
        address: 'Salt Lake City, UT 84150 USA',
        city: 'Salt Lake City',
        state: 'UT',
        postalCode: '84150',
        country: 'USA',
      }),
    ).toBe('Salt Lake City, UT 84150 USA');
  });

  it('matches a structured value containing commas across components', () => {
    expect(
      formatAddress({
        id: 'A1',
        address: 'Washington, D.C., USA',
        city: 'Washington, D.C.',
        country: 'USA',
      }),
    ).toBe('Washington, D.C., USA');
  });

  it('falls back to the structured parts', () => {
    expect(
      formatAddress({
        id: 'A1',
        city: 'Moscow',
        state: 'MO',
        postalCode: '123456',
        country: 'RU',
      }),
    ).toBe('Moscow, MO, 123456, RU');
  });

  it('omits whitespace-only structured parts', () => {
    expect(
      formatAddress({
        id: 'A1',
        city: 'Tula',
        state: '   ',
        postalCode: '',
        country: 'Russia',
      }),
    ).toBe('Tula, Russia');
  });

  it('omits the missing parts', () => {
    expect(formatAddress({ id: 'A1', address: '5 Main St' })).toBe('5 Main St');
    expect(formatAddress({ id: 'A1' })).toBe('');
  });

  it('is empty for a missing address', () => {
    expect(formatAddress(undefined)).toBe('');
  });
});
