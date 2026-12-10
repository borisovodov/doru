import { describe, expect, it } from 'vitest';
import { compareNames, defaultName, nameTypeRank, sortNames, type NameOrderable } from '../src/types';

function name(
  id: string,
  type: string | undefined,
  givenName: string,
  extra: Partial<NameOrderable> = {},
): NameOrderable {
  return { id, ...(type === undefined ? {} : { type }), givenName, ...extra };
}

describe('nameTypeRank', () => {
  it('orders the known name types from the untyped default to the catch-all', () => {
    expect(
      [
        '',
        'birth',
        'maiden',
        'married',
        'adoptive',
        'double-barrelled',
        'family',
        'formal',
        'immigrant',
        'aka',
        'professional',
        'religious',
        'nick',
        'variation',
        'custom',
        'other',
      ].map((type) => nameTypeRank(type)),
    ).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it('treats undefined as untyped and compares case-insensitively', () => {
    expect(nameTypeRank(undefined)).toBe(nameTypeRank(''));
    expect(nameTypeRank('BIRTH')).toBe(1);
    expect(nameTypeRank('Other')).toBe(15);
    expect(nameTypeRank(' Custom ')).toBe(14);
  });
});

describe('compareNames', () => {
  it('ranks the type before the payload', () => {
    expect(compareNames(name('N1', 'birth', 'Zoe'), name('N2', 'married', 'Anna'))).toBeLessThan(0);
  });

  it('breaks a rank tie by the case-folded payload, including middleName', () => {
    expect(compareNames(name('N1', 'birth', 'Anna'), name('N2', 'birth', 'Maria'))).toBeLessThan(0);
    expect(compareNames(name('N1', 'birth', 'anna'), name('N2', 'birth', 'Anna'))).toBeLessThan(0);
    expect(
      compareNames(name('N1', 'birth', 'Anna', { middleName: 'B' }), name('N2', 'birth', 'Anna', { middleName: 'A' })),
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
    expect(defaultName([name('N1', 'other', 'Anna'), name('N2', 'custom', 'Maria')])?.id).toBe('N2');
    expect(defaultName([name('N1', 'birth', 'Maria'), name('N2', 'birth', 'Anna')])?.id).toBe('N2');
  });

  it('prefers a name with a display payload over a payload-empty name', () => {
    expect(defaultName([name('N1', 'birth', 'Maria'), name('N2', undefined, '', { nickname: 'Masha' })])?.id).toBe(
      'N1',
    );
    expect(defaultName([name('N1', 'birth', ''), name('N2', 'other', 'Anna')])?.id).toBe('N2');
    expect(defaultName([name('N1', 'married', ''), name('N2', undefined, '')])?.id).toBe('N2');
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
