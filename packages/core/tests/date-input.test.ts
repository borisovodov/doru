import { describe, expect, it } from 'vitest';
import { dateInputEra, parseDateInput, type DateInputGrammar } from '../src/date/parseDateInput';

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const enMonths = EN_MONTHS.map((name, index) => ({
  code: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][index]!,
  names: [name, name.slice(0, 3)],
}));

const enGrammar: DateInputGrammar = {
  locale: 'en',
  order: 'mdy',
  months: enMonths,
  about: ['abt', 'about', 'circa'],
  calculated: ['calculated', 'calc'],
  estimated: ['estimated', 'est'],
  before: ['before', 'bef', '<'],
  after: ['after', 'aft', '>'],
  between: ['between', 'bet'],
  and: ['and'],
  from: ['from'],
  to: ['to'],
  bce: ['bc', 'bce'],
  ce: ['ad', 'ce'],
};

const ruGrammar: DateInputGrammar = {
  ...enGrammar,
  locale: 'ru',
  order: 'dmy',
  about: ['около', 'ок'],
  calculated: ['вычислено'],
  estimated: ['оценено'],
  before: ['до', 'перед'],
  after: ['после'],
  between: ['между'],
  and: ['и'],
  from: ['с', 'от'],
  to: ['по', 'до'],
  bce: ['до н. э.', 'bc'],
  ce: ['н. э.', 'ad'],
};

describe('parseDateInput', () => {
  it('parses a plain year and a full numeric date by locale order', () => {
    expect(parseDateInput('1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900 } },
    });
    expect(parseDateInput('05.12.1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } },
    });
    expect(parseDateInput('12.05.1900', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } },
    });
    expect(parseDateInput('05.06.1900', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'JUN', day: 5 } },
    });
    expect(parseDateInput('05.06.1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 6 } },
    });
  });

  it('parses a month name in any position around the numbers', () => {
    expect(parseDateInput('12 May 1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } },
    });
    expect(parseDateInput('May 1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY' } },
    });
    expect(parseDateInput('1900 12 мая', ruGrammar).status).toBe('phrase');
  });

  it('strips approach qualifiers into the date kind', () => {
    expect(parseDateInput('abt 1850', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'about', component: { year: 1850 } },
    });
    expect(parseDateInput('calculated 1850', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'calculated', component: { year: 1850 } },
    });
    expect(parseDateInput('estimated 1850', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'estimated', component: { year: 1850 } },
    });
    expect(parseDateInput('before 1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'before', component: { year: 1900 } },
    });
    expect(parseDateInput('after 1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'after', component: { year: 1900 } },
    });
    expect(parseDateInput('до 1900', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'before', component: { year: 1900 } },
    });
  });

  it('parses between and from-to constructions', () => {
    expect(parseDateInput('between 1900 and 1910', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'range', component: { year: 1900 }, end: { year: 1910 } },
    });
    expect(parseDateInput('from 1900 to 1910', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'period', component: { year: 1900 }, end: { year: 1910 } },
    });
    expect(parseDateInput('с 1900 до 1910', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'period', component: { year: 1900 }, end: { year: 1910 } },
    });
  });

  it('reports an ambiguous dash range and a phrase fallback', () => {
    const parsed = parseDateInput('1900–1910', enGrammar);
    expect(parsed).toEqual({
      status: 'ambiguous',
      value: { kind: 'range', component: { year: 1900 }, end: { year: 1910 } },
      alternative: { kind: 'period', component: { year: 1900 }, end: { year: 1910 } },
      prompt: 'range-or-period',
    });
    expect(parseDateInput('после пожара', ruGrammar)).toEqual({ status: 'phrase', phrase: 'после пожара' });
    expect(parseDateInput('(после пожара)', ruGrammar)).toEqual({ status: 'phrase', phrase: 'после пожара' });
  });

  it('parses era markers into the component epoch', () => {
    expect(parseDateInput('44 bc', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 44, epoch: 'BCE' } },
    });
    expect(parseDateInput('44 ad', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 44 } },
    });
    expect(parseDateInput('44 до н. э.', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 44, epoch: 'BCE' } },
    });
    expect(dateInputEra('44 bc', enGrammar)).toBe('BCE');
    expect(dateInputEra('44 ad', enGrammar)).toBe('CE');
    expect(dateInputEra('1900', enGrammar)).toBeUndefined();
  });

  it('applies the calendar leap-year rule', () => {
    expect(parseDateInput('29 Feb 1900', enGrammar, 'julian')).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 29, calendar: 'julian' } },
    });
    expect(parseDateInput('29 Feb 1900', enGrammar)).toEqual({ status: 'phrase', phrase: '29 Feb 1900' });
  });

  it('rejects year zero and two year-like tokens in a named-month date', () => {
    expect(parseDateInput('12 May 0000', enGrammar)).toEqual({ status: 'phrase', phrase: '12 May 0000' });
    expect(parseDateInput('12 May 0001', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1, month: 'MAY', day: 12 } },
    });
    expect(parseDateInput('May 0001 0002', enGrammar)).toEqual({ status: 'phrase', phrase: 'May 0001 0002' });
    expect(parseDateInput('May 0001 2', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1, month: 'MAY', day: 2 } },
    });
  });

  it('finds the separator between two full ISO dates', () => {
    const result = parseDateInput('1900-05-12 – 1910-06-14', enGrammar);
    expect(result.status).toBe('ambiguous');
    if (result.status === 'ambiguous') {
      expect(result.value).toEqual({
        kind: 'range',
        component: { year: 1900, month: 'MAY', day: 12 },
        end: { year: 1910, month: 'JUN', day: 14 },
      });
    }
    expect(parseDateInput('1900-02-29', enGrammar)).toEqual({ status: 'phrase', phrase: '1900-02-29' });
  });

  it('reads a yearless numeric pair by the locale order', () => {
    expect(parseDateInput('05.12', { ...enGrammar, order: 'ymd' })).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { month: 'MAY', day: 12 } },
    });
    expect(parseDateInput('05.12', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { month: 'DEC', day: 5 } },
    });
  });

  it('accepts the thirteenth French Republican month', () => {
    expect(parseDateInput('0003-13-05', enGrammar, 'french_republican')).toEqual({
      status: 'parsed',
      value: {
        kind: 'exact',
        component: { year: 3, month: 'COMP', day: 5, calendar: 'french_republican' },
      },
    });
    expect(parseDateInput('0003-13-05', { ...enGrammar, order: 'ymd' })).toEqual({
      status: 'phrase',
      phrase: '0003-13-05',
    });
  });

  it('accepts GEDCOM tokens and year-month values', () => {
    expect(parseDateInput('ABT 1850', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'about', component: { year: 1850 } },
    });
    expect(parseDateInput('BET 1900 AND 1910', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'range', component: { year: 1900 }, end: { year: 1910 } },
    });
    expect(parseDateInput('FROM 1900 TO 1910', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'period', component: { year: 1900 }, end: { year: 1910 } },
    });
    expect(parseDateInput('1900-05', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY' } },
    });
    expect(parseDateInput('05.1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: 'MAY' } },
    });
    expect(parseDateInput('_SPR 1900', enGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1900, month: '_SPR' } },
    });
    expect(parseDateInput('12 Vendémiaire 1650', enGrammar)).toEqual({
      status: 'parsed',
      value: {
        kind: 'exact',
        component: { year: 1650, month: 'VEND', day: 12, calendar: 'french_republican' },
      },
    });
    expect(parseDateInput('12 Tishrei 5780', enGrammar)).toEqual({
      status: 'parsed',
      value: {
        kind: 'exact',
        component: { year: 5780, month: 'TSH', day: 12, calendar: 'hebrew' },
      },
    });
  });

  it('falls back to a phrase for an invalid day instead of correcting it', () => {
    expect(parseDateInput('31.02.1900', ruGrammar)).toEqual({ status: 'phrase', phrase: '31.02.1900' });
    expect(parseDateInput('29.02.1904', ruGrammar)).toEqual({
      status: 'parsed',
      value: { kind: 'exact', component: { year: 1904, month: 'FEB', day: 29 } },
    });
    expect(parseDateInput('29.02.1901', ruGrammar)).toEqual({ status: 'phrase', phrase: '29.02.1901' });
  });
});
