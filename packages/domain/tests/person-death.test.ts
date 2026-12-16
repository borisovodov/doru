import type { NewRecord } from '@doru/domain';
import { describe, expect, it } from 'vitest';
import { deathStatusOf, factOf, factYear, negatedFactOf, type FactRecord, type PersonRecord } from '../src';

const fact = (overrides: Partial<FactRecord> = {}): FactRecord => ({
  id: 'F1',
  personId: 'P1',
  type: 'DEAT',
  ...overrides,
});

const person = (facts: FactRecord[]): NewRecord<PersonRecord> => ({
  id: 'P1',
  sex: 'U',
  names: [],
  facts,
});

describe('deathStatusOf', () => {
  it('is dead when a positive DEAT exists', () => {
    expect(deathStatusOf(person([fact()]))).toBe('dead');
  });

  it('is alive when only a date-less negated DEAT exists', () => {
    expect(deathStatusOf(person([fact({ negation: true })]))).toBe('alive');
  });

  it('does not treat a dated negation as current alive', () => {
    expect(
      deathStatusOf(
        person([
          fact({
            negation: true,
            date: { kind: 'period', component: { year: 1900 }, end: { year: 1990 } },
          }),
        ]),
      ),
    ).toBeUndefined();
  });

  it('lets a date-less negation establish alive alongside a dated one', () => {
    expect(
      deathStatusOf(
        person([
          fact({ id: 'F1', negation: true, date: { kind: 'period', component: { year: 1900 } } }),
          fact({ id: 'F2', negation: true }),
        ]),
      ),
    ).toBe('alive');
  });

  it('is unknown without a DEAT fact', () => {
    expect(deathStatusOf(person([]))).toBeUndefined();
    expect(deathStatusOf(person([fact({ type: 'BIRT' })]))).toBeUndefined();
  });

  it('lets a positive assertion win over a negated one', () => {
    expect(deathStatusOf(person([fact({ id: 'F1' }), fact({ id: 'F2', negation: true })]))).toBe('dead');
    expect(deathStatusOf(person([fact({ id: 'F1', negation: true }), fact({ id: 'F2' })]))).toBe('dead');
  });
});

describe('factOf / negatedFactOf', () => {
  it('skips a negated fact when looking for a positive one', () => {
    const alive = person([fact({ id: 'F1', negation: true, date: { kind: 'exact', component: { year: 1990 } } })]);
    expect(factOf(alive, 'DEAT')).toBeUndefined();
    expect(negatedFactOf(alive, 'DEAT')).toMatchObject({ id: 'F1', negation: true });
  });

  it('returns the positive fact when both claims exist', () => {
    const both = person([fact({ id: 'F1', negation: true }), fact({ id: 'F2', value: 'recorded' })]);
    expect(factOf(both, 'DEAT')).toMatchObject({ id: 'F2', value: 'recorded' });
    expect(negatedFactOf(both, 'DEAT')).toMatchObject({ id: 'F1', negation: true });
  });

  it('ignores a negated date in factYear', () => {
    const alive = person([fact({ negation: true, date: { kind: 'exact', component: { year: 1990 } } })]);
    expect(factYear(alive, 'DEAT')).toBeUndefined();
  });
});
