import { describe, expect, it } from 'vitest';
import { validateDateValue, type DateValue } from '../src/index';

const date = (value: DateValue) => validateDateValue(value);

describe('date validation', () => {
  it('accepts valid Gregorian, Julian, French Republican, Hebrew and extension dates', () => {
    expect(date({ kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } })).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'julian', component: { year: 1900, month: 'FEB', day: 29 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'french_republican', component: { year: 12, month: 'VEND', day: 30 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'french_republican', component: { year: 11, month: 'COMP', day: 6 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'hebrew', component: { year: 5783, month: 'IYR', day: 29 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'hebrew', component: { year: 5783, month: 'TSH', day: 30 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'hebrew', component: { year: 5763, month: 'CSH', day: 30 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: 'hebrew', component: { year: 5717, month: 'KSL', day: 30 } }),
    ).toBeUndefined();
    expect(
      date({ kind: 'exact', calendar: '_FOO', component: { year: 1234, month: '_BAR', day: 36 } }),
    ).toBeUndefined();
    expect(date({ kind: 'range', component: { year: 1900 }, end: { year: 1901 } })).toBeUndefined();
    expect(date({ kind: 'period', component: { year: 1900 } })).toBeUndefined();
  });

  it('rejects malformed components and kind/end combinations', () => {
    expect(date({ kind: 'exact', component: { year: 0 } })).toContain('year');
    expect(date({ kind: 'exact', component: { year: 10000 } })).toContain('year');
    expect(date({ kind: 'exact', component: { year: 1900, month: 'MAY', day: 32 } })).toContain('does not exist');
    expect(date({ kind: 'exact', component: { year: 1900, month: 'FEB', day: 29 } })).toContain('does not exist');
    expect(date({ kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 }, end: { year: 1901 } })).toContain(
      'end bound',
    );
    expect(date({ kind: 'exact', component: { day: 12 } })).toContain('needs a month');
    expect(date({ kind: 'exact', component: { month: 'FOO' } })).toContain('unknown month');
    expect(date({ kind: 'exact', calendar: 'french_republican', component: { month: 'JAN' } })).toContain(
      'unknown month',
    );
    expect(date({ kind: 'exact' })).toContain('no component');
    expect(date({ kind: 'exact', calendar: 'julian' })).toContain('no component');
    expect(
      date({ kind: 'exact', calendar: 'french_republican', component: { year: 12, month: 'COMP', day: 6 } }),
    ).toContain('does not exist');
    expect(date({ kind: 'exact', calendar: 'hebrew', component: { year: 5783, month: 'IYR', day: 30 } })).toContain(
      'does not exist',
    );
    expect(date({ kind: 'exact', calendar: 'hebrew', component: { year: 5765, month: 'KSL', day: 30 } })).toContain(
      'does not exist',
    );
    expect(date({ kind: 'exact', calendar: 'hebrew', component: { year: 5719, month: 'KSL', day: 30 } })).toContain(
      'does not exist',
    );
  });
});
