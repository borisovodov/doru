import { afterEach, describe, expect, it } from 'vitest';
import { setSystemLocale } from '@doru/platform';
import { dateFormatStyle, formatDateText, parseDateText, systemDateFormat } from '../src/domain/date/dateText';

const fields = (overrides: Partial<Parameters<typeof formatDateText>[0]> = {}) => ({
  year: '',
  month: '',
  day: '',
  calendar: '',
  ...overrides,
});

const style = (locale: string) => dateFormatStyle(locale);

afterEach(() => {
  setSystemLocale(undefined);
});

describe('dateFormatStyle', () => {
  it('reads the component order and separator from the locale', () => {
    expect(dateFormatStyle('ru')).toEqual({ order: 'dmy', separator: '.' });
    expect(dateFormatStyle('en')).toEqual({ order: 'mdy', separator: '/' });
    expect(dateFormatStyle('ja')).toEqual({ order: 'ymd', separator: '/' });
    expect(dateFormatStyle('hu')).toEqual({ order: 'ymd', separator: '. ' });
  });

  it('strips bidi marks from a separator and keeps the round trip', () => {
    const arabic = dateFormatStyle('ar-EG');
    expect(arabic.separator).toBe('/');
    expect(
      parseDateText(formatDateText(fields({ year: '1900', month: 'MAY', day: '12' }), arabic), { style: arabic }),
    ).toEqual({ year: '1900', month: 'MAY', day: '12' });
  });
});

describe('systemDateFormat', () => {
  it('takes the order from the OS region, not from the UI language', () => {
    // English UI in the Russian region: the macOS region override is folded
    // back into a region locale so Intl reports the day-first order.
    setSystemLocale('en_US@rg=ruzzzz');
    expect(systemDateFormat('en')).toEqual({ order: 'dmy', separator: '.' });
  });

  it('uses the region order for ordinary locale tags', () => {
    setSystemLocale('en-US');
    expect(systemDateFormat('ru')).toEqual({ order: 'mdy', separator: '/' });

    setSystemLocale('en-GB');
    expect(systemDateFormat('en')).toEqual({ order: 'dmy', separator: '/' });

    setSystemLocale('ja-JP');
    expect(systemDateFormat('en')).toEqual({ order: 'ymd', separator: '/' });

    setSystemLocale('hu-HU');
    expect(systemDateFormat('en')).toEqual({ order: 'ymd', separator: '. ' });
  });

  it('falls back to the UI locale without an OS locale', () => {
    expect(systemDateFormat('ru')).toEqual({ order: 'dmy', separator: '.' });
    expect(systemDateFormat('en')).toEqual({ order: 'mdy', separator: '/' });
  });
});

describe('formatDateText', () => {
  it('uses the locale order and separator for numeric dates', () => {
    const date = fields({ year: '1900', month: 'MAY', day: '12' });
    expect(formatDateText(date, style('ru'))).toBe('12.05.1900');
    expect(formatDateText(date, style('en'))).toBe('05/12/1900');
    expect(formatDateText(date, style('ja'))).toBe('1900/05/12');
    expect(formatDateText(date, style('hu'))).toBe('1900. 05. 12');
  });

  it('formats year-only and month-year dates', () => {
    expect(formatDateText(fields({ year: '1900' }), style('ru'))).toBe('1900');
    expect(formatDateText(fields({ year: '1900', month: 'MAY' }), style('ru'))).toBe('05.1900');
  });

  it('pads the year in a year-month so short years stay unambiguous', () => {
    expect(formatDateText(fields({ year: '12', month: 'MAY' }), style('en'))).toBe('05/0012');
    expect(formatDateText(fields({ year: '12', month: 'MAY' }), style('ru'))).toBe('05.0012');
    expect(formatDateText(fields({ year: '12', month: 'MAY' }), style('ja'))).toBe('0012/05');
    expect(
      parseDateText(formatDateText(fields({ year: '12', month: 'MAY' }), style('en')), { style: style('en') }),
    ).toEqual({
      year: '12',
      month: 'MAY',
      day: '',
    });
  });

  it('formats a month-only bound as its month code', () => {
    expect(formatDateText(fields({ month: 'MAY' }), style('en'))).toBe('MAY');
    expect(parseDateText('MAY', { style: style('en') })).toEqual({ year: '', month: 'MAY', day: '' });
    expect(parseDateText('JUN', { style: style('ru') })).toEqual({ year: '', month: 'JUN', day: '' });
  });

  it('does not put the era into the text field', () => {
    expect(formatDateText(fields({ year: '44' }), style('ru'))).toBe('44');
    expect(formatDateText(fields({ year: '44' }), style('en'))).toBe('44');
  });

  it('keeps codes for non-numeric calendars', () => {
    expect(
      formatDateText(fields({ calendar: 'french_republican', year: '12', month: 'VEND', day: '3' }), style('fr')),
    ).toBe('3 VEND 12');
  });

  it('round-trips a full date through a dot-space separator', () => {
    const text = formatDateText(fields({ year: '1900', month: 'MAY', day: '12' }), style('hu'));
    expect(parseDateText(text, { style: style('hu') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '12',
    });
  });
});

describe('parseDateText', () => {
  it('parses the locale order, ISO dates and year-months', () => {
    expect(parseDateText('12.05.1900', { style: style('ru') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '12',
    });
    expect(parseDateText('05/12/1900', { style: style('en') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '12',
    });
    expect(parseDateText('1900-05-12', { style: style('ru') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '12',
    });
    expect(parseDateText('1900-05', { style: style('ru') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '',
    });
    expect(parseDateText('05.1900', { style: style('ru') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '',
    });
  });

  it('rejects era markers', () => {
    expect(parseDateText('44 до н. э.', { style: style('ru') })).toBeNull();
    expect(parseDateText('44 BC', { style: style('en') })).toBeNull();
    expect(parseDateText('44BCE', { style: style('en') })).toBeNull();
  });

  it('parses coded month tags in numeric calendars', () => {
    expect(parseDateText('12 _SPR 1900', { style: style('ru') })).toEqual({
      year: '1900',
      month: '_SPR',
      day: '12',
    });
    expect(parseDateText('_SPR 1900', { style: style('ru') })).toEqual({
      year: '1900',
      month: '_SPR',
      day: '',
    });
    expect(parseDateText('12 _SPR', { style: style('ru') })).toEqual({
      year: '',
      month: '_SPR',
      day: '12',
    });
  });

  it('does not treat lowercase month names as month codes', () => {
    expect(parseDateText('12 May 1900', { style: style('en') })).toBeNull();
    expect(parseDateText('12 may 1900', { style: style('en') })).toBeNull();
  });

  it('rejects coded dates with unconsumed tokens or era markers', () => {
    expect(parseDateText('MAY 1900', { style: style('en') })).toEqual({ year: '1900', month: 'MAY', day: '' });
    expect(parseDateText('MAY 1900 BCE', { style: style('en') })).toBeNull();
    expect(parseDateText('MAY 1900 foo', { style: style('en') })).toBeNull();
    expect(parseDateText('12 BCE', { style: style('en') })).toBeNull();
    expect(parseDateText('12 _SPR 1900 extra', { style: style('en') })).toBeNull();
  });

  it('trims trailing punctuation', () => {
    expect(parseDateText('1900.', { style: style('ru') })).toEqual({ year: '1900', month: '', day: '' });
    expect(parseDateText('12.05.1900,', { style: style('ru') })).toEqual({ year: '1900', month: 'MAY', day: '12' });
    expect(parseDateText('3 VEND 12.', { style: style('fr'), calendar: 'french_republican' })).toEqual({
      year: '12',
      month: 'VEND',
      day: '3',
    });
  });

  it('rejects invalid days instead of correcting them', () => {
    expect(parseDateText('31.02.1900', { style: style('ru') })).toBeNull();
    expect(parseDateText('1900-13-01', { style: style('ru') })).toBeNull();
    expect(parseDateText('31.02', { style: style('ru') })).toBeNull();
  });

  it('rejects a leading sign instead of dropping it', () => {
    expect(parseDateText('-1900-05-12', { style: style('ru') })).toBeNull();
    expect(parseDateText('+1900-05-12', { style: style('ru') })).toBeNull();
    expect(parseDateText('1900-05-12', { style: style('ru') })).toEqual({
      year: '1900',
      month: 'MAY',
      day: '12',
    });
  });

  it('applies the calendar leap rule', () => {
    expect(parseDateText('29.02.1900', { style: style('ru') })).toBeNull();
    expect(parseDateText('29.02.1900', { style: style('ru'), calendar: 'julian' })).toMatchObject({
      year: '1900',
      month: 'FEB',
      day: '29',
    });
  });

  it('parses month codes for non-numeric calendars', () => {
    expect(parseDateText('3 VEND 12', { style: style('fr'), calendar: 'french_republican' })).toEqual({
      year: '12',
      month: 'VEND',
      day: '3',
    });
    expect(parseDateText('VEND 12', { style: style('fr'), calendar: 'french_republican' })).toEqual({
      year: '12',
      month: 'VEND',
      day: '',
    });
    expect(parseDateText('12 VEND', { style: style('fr'), calendar: 'french_republican' })).toEqual({
      year: '',
      month: 'VEND',
      day: '12',
    });
  });

  it('clears on an empty input and keeps free text as an unparsed phrase', () => {
    expect(parseDateText('', { style: style('ru') })).toEqual({ year: '', month: '', day: '' });
    expect(parseDateText('after the fire', { style: style('en') })).toBeNull();
    expect(parseDateText('12 May 1900', { style: style('en') })).toBeNull();
  });
});
