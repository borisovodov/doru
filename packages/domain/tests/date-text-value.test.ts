import { describe, expect, it } from 'vitest';
import { formatDateValueText, parseDateValueText } from '../src/index';

describe('friendly date text', () => {
  it('round-trips Gregorian dates as before', () => {
    expect(formatDateValueText({ kind: 'exact', component: { year: 1890, month: 'MAR', day: 12 } })).toBe(
      '12 MAR 1890',
    );
    expect(parseDateValueText('12 MAR 1890')).toEqual({
      kind: 'exact',
      component: { year: 1890, month: 'MAR', day: 12 },
    });
  });

  it('preserves calendar information on format and parse', () => {
    const julian = { kind: 'exact' as const, calendar: 'julian', component: { year: 1890, month: 'MAR', day: 12 } };
    expect(formatDateValueText(julian)).toBe('[julian] 12 MAR 1890');
    expect(parseDateValueText('[julian] 12 MAR 1890')).toEqual(julian);

    const range = {
      kind: 'range' as const,
      calendar: 'julian',
      component: { year: 1890 },
      end: { year: 1900 },
    };
    expect(formatDateValueText(range)).toBe('[julian] BET 1890 AND 1900');
    expect(parseDateValueText('[julian] BET 1890 AND 1900')).toEqual(range);

    const about = { kind: 'about' as const, calendar: 'hebrew', component: { year: 5780 } };
    expect(formatDateValueText(about)).toBe('[hebrew] ABT 5780');
    expect(parseDateValueText('[hebrew] ABT 5780')).toEqual(about);

    const french = parseDateValueText('[french_republican] 12 VEND 12');
    expect(french).toEqual({
      kind: 'exact',
      calendar: 'french_republican',
      component: { year: 12, month: 'VEND', day: 12 },
    });
    expect(formatDateValueText(french)).toBe('[french_republican] 12 VEND 12');

    const hebrew = parseDateValueText('[hebrew] 12 TSH 5780');
    expect(hebrew.calendar).toBe('hebrew');
    expect(hebrew.component).toEqual({ year: 5780, month: 'TSH', day: 12 });
    expect(formatDateValueText(hebrew)).toBe('[hebrew] 12 TSH 5780');
  });

  it('rejects invalid calendar prefixes and retains extension calendars', () => {
    expect(() => parseDateValueText('[julian]')).toThrow('use "[calendar] date text"');
    expect(parseDateValueText('[custom] 12 FOO 1234')).toEqual({
      kind: 'exact',
      calendar: 'custom',
      component: { year: 1234, month: 'FOO', day: 12 },
    });
    expect(parseDateValueText('[gregorian] 1890')).toEqual({ kind: 'exact', component: { year: 1890 } });
  });

  it('accepts opaque GEDCOM extension month tags and preserves them', () => {
    const extension = parseDateValueText('[_FOO] 32 _BAR 1234');
    expect(extension).toEqual({
      kind: 'exact',
      calendar: '_FOO',
      component: { year: 1234, month: '_BAR', day: 32 },
    });
    expect(formatDateValueText(extension)).toBe('[_FOO] 32 _BAR 1234');
    expect(() => parseDateValueText('[_FOO] 37 _BAR 1234')).toThrow('does not exist');

    const julianExtension = parseDateValueText('[julian] 12 _BAR 1890');
    expect(julianExtension).toEqual({
      kind: 'exact',
      calendar: 'julian',
      component: { year: 1890, month: '_BAR', day: 12 },
    });
  });

  it('selects Hebrew numeric months by common or leap year', () => {
    expect(parseDateValueText('[hebrew] 5783-07-01')).toEqual({
      kind: 'exact',
      calendar: 'hebrew',
      component: { year: 5783, month: 'NSN', day: 1 },
    });
    expect(parseDateValueText('[hebrew] 5784-07-01')).toEqual({
      kind: 'exact',
      calendar: 'hebrew',
      component: { year: 5784, month: 'ADS', day: 1 },
    });
    expect(parseDateValueText('[hebrew] 01.07.5783')).toEqual({
      kind: 'exact',
      calendar: 'hebrew',
      component: { year: 5783, month: 'NSN', day: 1 },
    });
    expect(parseDateValueText('[hebrew] 5783-07')).toEqual({
      kind: 'exact',
      calendar: 'hebrew',
      component: { year: 5783, month: 'NSN' },
    });
    expect(parseDateValueText('[hebrew] 12 ADR 5783')).toEqual({
      kind: 'exact',
      calendar: 'hebrew',
      component: { year: 5783, month: 'ADR', day: 12 },
    });
    expect(() => parseDateValueText('[hebrew] 5783-13-01')).toThrow('invalid month 13');
  });
});
