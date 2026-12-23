import { describe, expect, it } from 'vitest';
import {
  compareNames,
  defaultName,
  namePayload,
  nameTypeRank,
  personDisplayName,
  sortNames,
  type NameOrderable,
} from '../src/types';

function name(
  id: string,
  type: string | undefined,
  givenName: string,
  extra: Partial<NameOrderable> = {},
): NameOrderable {
  return { id, ...(type === undefined ? {} : { type }), givenName, ...extra };
}

describe('nameTypeRank', () => {
  it('orders the remaining name types from the untyped default to religious', () => {
    expect(
      ['', 'birth', 'maiden', 'married', 'immigrant', 'aka', 'professional', 'religious'].map((type) =>
        nameTypeRank(type),
      ),
    ).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('ranks unknown values after every known type', () => {
    expect(nameTypeRank('other')).toBe(8);
    expect(nameTypeRank('nick')).toBe(8);
    expect(nameTypeRank(' Custom ')).toBe(8);
  });

  it('treats undefined as untyped and compares case-insensitively', () => {
    expect(nameTypeRank(undefined)).toBe(nameTypeRank(''));
    expect(nameTypeRank('BIRTH')).toBe(1);
    expect(nameTypeRank('Religious')).toBe(7);
  });
});

describe('namePayload', () => {
  it('orders the patronymic before the surname and leaves the nickname out', () => {
    expect(
      namePayload({
        namePrefix: 'Dr.',
        givenName: 'Ivan',
        middleName: 'Johann',
        patronymic: 'Petrovich',
        surnamePrefix: 'von',
        surname: 'Petrov',
        nameSuffix: 'Jr.',
        nickname: 'Vanya',
      }),
    ).toBe('Dr. Ivan Johann Petrovich von Petrov Jr.');
  });
});

describe('compareNames', () => {
  it('ranks the type before the payload', () => {
    expect(compareNames(name('N1', 'birth', 'Zoe'), name('N2', 'married', 'Anna'))).toBeLessThan(0);
  });

  it('breaks a rank tie by the case-folded payload, including middleName and patronymic', () => {
    expect(compareNames(name('N1', 'birth', 'Anna'), name('N2', 'birth', 'Maria'))).toBeLessThan(0);
    expect(compareNames(name('N1', 'birth', 'anna'), name('N2', 'birth', 'Anna'))).toBeLessThan(0);
    expect(
      compareNames(name('N1', 'birth', 'Anna', { middleName: 'B' }), name('N2', 'birth', 'Anna', { middleName: 'A' })),
    ).toBeGreaterThan(0);
    expect(
      compareNames(name('N1', 'birth', 'Anna', { patronymic: 'B' }), name('N2', 'birth', 'Anna', { patronymic: 'A' })),
    ).toBeGreaterThan(0);
  });

  it('breaks a payload tie by the addressable id', () => {
    expect(compareNames(name('N1', 'birth', 'Anna'), name('N2', 'birth', 'Anna'))).toBeLessThan(0);
    expect(compareNames(name('N2', 'birth', 'Anna'), name('N1', 'birth', 'Anna'))).toBeGreaterThan(0);
  });
});

describe('defaultName', () => {
  it('returns undefined for an empty set', () => {
    expect(defaultName<NameOrderable>([])).toBeUndefined();
  });

  it('picks by type rank, then payload', () => {
    expect(defaultName([name('N1', 'married', 'Anna'), name('N2', 'birth', 'Maria')])?.id).toBe('N2');
    expect(defaultName([name('N1', 'birth', 'Maria'), name('N2', undefined, 'Zoe')])?.id).toBe('N2');
    expect(defaultName([name('N1', undefined, 'Zoe'), name('N2', 'aka', 'Anna')])?.id).toBe('N1');
    expect(defaultName([name('N1', 'religious', 'Anna'), name('N2', 'custom', 'Maria')])?.id).toBe('N1');
    expect(defaultName([name('N1', 'birth', 'Maria'), name('N2', 'birth', 'Anna')])?.id).toBe('N2');
  });

  it('prefers a name with a display payload over a payload-empty name', () => {
    expect(defaultName([name('N1', 'birth', 'Maria'), name('N2', undefined, '', { nickname: 'Masha' })])?.id).toBe(
      'N1',
    );
    expect(defaultName([name('N1', 'birth', ''), name('N2', 'custom', 'Anna')])?.id).toBe('N2');
    expect(defaultName([name('N1', 'married', ''), name('N2', undefined, '')])?.id).toBe('N2');
  });
});

describe('personDisplayName', () => {
  it('returns undefined for empty names, nickname-only names and a payload-less name', () => {
    expect(personDisplayName({ names: [] })).toBeUndefined();
    expect(personDisplayName({ names: [{ id: 'N1', nickname: 'Vanya' }] })).toBeUndefined();
    expect(personDisplayName({ names: [{ id: 'N1' }] })).toBeUndefined();
  });

  it('uses the default name type and payload without an id fallback', () => {
    expect(
      personDisplayName({
        names: [
          { id: 'N1', type: 'married', givenName: 'Maria', surname: 'Ivanova' },
          { id: 'N2', type: 'birth', givenName: 'Maria', surname: 'Petrova' },
          { id: 'N3', givenName: 'Maria', surname: 'Sidorova' },
        ],
      }),
    ).toBe('Maria Sidorova');
    expect(personDisplayName({ names: [{ id: 'N1', givenName: 'Ivan' }] })).toBe('Ivan');
  });
});

describe('sortNames', () => {
  it('returns a new canonically ordered array without mutating the input', () => {
    const input = [name('N1', 'married', 'Maria'), name('N2', 'birth', 'Anna'), name('N3', 'aka', 'Vanya')];
    const sorted = sortNames(input);
    expect(sorted.map((entry) => entry.id)).toEqual(['N2', 'N1', 'N3']);
    expect(sorted).not.toBe(input);
    expect(input.map((entry) => entry.id)).toEqual(['N1', 'N2', 'N3']);
  });

  it('puts an untyped name before a birth name', () => {
    const sorted = sortNames([name('N1', 'birth', 'Maria'), name('N2', undefined, 'Anna')]);
    expect(sorted.map((entry) => entry.id)).toEqual(['N2', 'N1']);
  });
});
