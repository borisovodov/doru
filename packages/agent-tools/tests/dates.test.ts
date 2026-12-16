import { describe, expect, it } from 'vitest';
import { formatAgentDate, parseAgentDate } from '../src/dates';

describe('agent date text', () => {
  it('round-trips Gregorian dates as before', () => {
    expect(formatAgentDate({ kind: 'exact', component: { year: 1890, month: 'MAR', day: 12 } })).toBe('12 MAR 1890');
    expect(parseAgentDate('12 MAR 1890')).toEqual({
      kind: 'exact',
      component: { year: 1890, month: 'MAR', day: 12 },
    });
  });

  it('preserves calendar information on format and parse', () => {
    const julian = { kind: 'exact' as const, calendar: 'julian', component: { year: 1890, month: 'MAR', day: 12 } };
    expect(formatAgentDate(julian)).toBe('[julian] 12 MAR 1890');
    expect(parseAgentDate('[julian] 12 MAR 1890')).toEqual(julian);

    const range = {
      kind: 'range' as const,
      calendar: 'julian',
      component: { year: 1890 },
      end: { year: 1900 },
    };
    expect(formatAgentDate(range)).toBe('[julian] BET 1890 AND 1900');
    expect(parseAgentDate('[julian] BET 1890 AND 1900')).toEqual(range);

    const about = { kind: 'about' as const, calendar: 'hebrew', component: { year: 5780 } };
    expect(formatAgentDate(about)).toBe('[hebrew] ABT 5780');
    expect(parseAgentDate('[hebrew] ABT 5780')).toEqual(about);

    const french = parseAgentDate('[french_republican] 12 VEND 12');
    expect(french).toEqual({
      kind: 'exact',
      calendar: 'french_republican',
      component: { year: 12, month: 'VEND', day: 12 },
    });
    expect(formatAgentDate(french)).toBe('[french_republican] 12 VEND 12');

    const hebrew = parseAgentDate('[hebrew] 12 TSH 5780');
    expect(hebrew.calendar).toBe('hebrew');
    expect(hebrew.component).toEqual({ year: 5780, month: 'TSH', day: 12 });
    expect(formatAgentDate(hebrew)).toBe('[hebrew] 12 TSH 5780');
  });

  it('rejects invalid calendar prefixes and retains extension calendars', () => {
    expect(() => parseAgentDate('[julian]')).toThrow('use "[calendar] date text"');
    expect(parseAgentDate('[custom] 12 FOO 1234')).toEqual({
      kind: 'exact',
      calendar: 'custom',
      component: { year: 1234, month: 'FOO', day: 12 },
    });
    expect(parseAgentDate('[gregorian] 1890')).toEqual({ kind: 'exact', component: { year: 1890 } });
  });
});
