import { describe, expect, it } from 'vitest';
import { compareDateSortKeys, dateSortKey, type DateValue } from '../src';

function key(date: DateValue) {
  return dateSortKey(date);
}

describe('date order', () => {
  it('orders a full Julian date by its Gregorian chronology', () => {
    const julian = key({
      kind: 'exact',
      calendar: 'julian',
      component: { year: 1800, month: 'DEC', day: 20 },
    });
    const gregorian = key({
      kind: 'exact',
      component: { year: 1800, month: 'DEC', day: 31 },
    });
    expect(compareDateSortKeys(julian, gregorian)).toBeGreaterThan(0);
  });

  it('keeps partial Julian dates in native calendar order', () => {
    expect(key({ kind: 'exact', calendar: 'julian', component: { year: 1800 } })).toEqual({
      year: 1800,
      month: 1,
      day: 1,
      bound: 1,
    });
  });
});
