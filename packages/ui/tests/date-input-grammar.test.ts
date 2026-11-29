import { describe, expect, it } from 'vitest';
import { parseDateInput, type DateInputResult } from '@doru/core';
import { dateInputGrammar } from '../src/domain/date/grammar';

const LOCALES = [
  'en',
  'ru',
  'fr',
  'de',
  'it',
  'es',
  'pt-br',
  'cs',
  'pl',
  'hu',
  'bg',
  'el',
  'tr',
  'ja',
  'ko',
  'zh-cn',
  'zh-tw',
];

function parsed(result: DateInputResult): Extract<DateInputResult, { status: 'parsed' }> {
  expect(result.status).toBe('parsed');
  if (result.status !== 'parsed') {
    throw new Error(`expected parsed, got ${result.status}`);
  }
  return result;
}

function dateText(order: 'dmy' | 'mdy' | 'ymd'): string {
  return order === 'mdy' ? '05.12.1900' : order === 'ymd' ? '1900-05-12' : '12.05.1900';
}

describe('date input grammars', () => {
  for (const locale of LOCALES) {
    describe(locale, () => {
      const grammar = dateInputGrammar(locale);

      it('parses a year and a numeric full date in the locale order', () => {
        expect(parsed(parseDateInput('1900', grammar)).value).toEqual({
          kind: 'exact',
          component: { year: 1900 },
        });
        expect(parsed(parseDateInput(dateText(grammar.order), grammar)).value).toEqual({
          kind: 'exact',
          component: { year: 1900, month: 'MAY', day: 12 },
        });
      });

      it('parses a month name', () => {
        const month = grammar.months[4]?.names[0] ?? '';
        expect(parsed(parseDateInput(`12 ${month} 1900`, grammar)).value).toEqual({
          kind: 'exact',
          component: { year: 1900, month: 'MAY', day: 12 },
        });
      });

      it('parses the approximation and bound keywords', () => {
        expect(parsed(parseDateInput(`${grammar.about[0]} 1850`, grammar)).value).toEqual({
          kind: 'about',
          component: { year: 1850 },
        });
        expect(parsed(parseDateInput(`${grammar.calculated[0]} 1850`, grammar)).value).toEqual({
          kind: 'calculated',
          component: { year: 1850 },
        });
        expect(parsed(parseDateInput(`${grammar.estimated[0]} 1850`, grammar)).value).toEqual({
          kind: 'estimated',
          component: { year: 1850 },
        });
        expect(parsed(parseDateInput(`${grammar.before[0]} 1900`, grammar)).value).toEqual({
          kind: 'before',
          component: { year: 1900 },
        });
        expect(parsed(parseDateInput(`${grammar.after[0]} 1900`, grammar)).value).toEqual({
          kind: 'after',
          component: { year: 1900 },
        });
      });

      it('parses between and from-to phrases', () => {
        const between = `${grammar.between[0]} 1900 ${grammar.and[0]} 1910`;
        expect(parsed(parseDateInput(between, grammar)).value).toEqual({
          kind: 'range',
          component: { year: 1900 },
          end: { year: 1910 },
        });
        const period = `${grammar.from[0]} 1900 ${grammar.to[0]} 1910`;
        expect(parsed(parseDateInput(period, grammar)).value).toEqual({
          kind: 'period',
          component: { year: 1900 },
          end: { year: 1910 },
        });
      });

      it('marks a dash range as ambiguous', () => {
        const result = parseDateInput('1900–1910', grammar);
        expect(result.status).toBe('ambiguous');
        if (result.status === 'ambiguous') {
          expect(result.value.kind).toBe('range');
          expect(result.alternative.kind).toBe('period');
          expect(result.prompt).toBe('range-or-period');
        }
      });

      it('parses era markers', () => {
        expect(parsed(parseDateInput(`44 ${grammar.bce[0]}`, grammar)).value).toEqual({
          kind: 'exact',
          component: { year: 44, epoch: 'BCE' },
        });
        expect(parsed(parseDateInput(`44 ${grammar.ce[0]}`, grammar)).value).toEqual({
          kind: 'exact',
          component: { year: 44 },
        });
      });

      it('falls back to a phrase', () => {
        const result = parseDateInput(`${grammar.about[0]} пожежa`, grammar);
        expect(result.status).toBe('phrase');
        if (result.status === 'phrase') {
          expect(result.phrase).toBe(`${grammar.about[0]} пожежa`);
        }
      });
    });
  }
});

describe('localized month forms', () => {
  it('accepts the Russian genitive month used with a day', () => {
    expect(parsed(parseDateInput('12 мая 1900', dateInputGrammar('ru'))).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY', day: 12 },
    });
  });

  it('accepts an English month with a comma', () => {
    expect(parsed(parseDateInput('May 12, 1900', dateInputGrammar('en'))).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY', day: 12 },
    });
  });
});

describe('CJK date syntax', () => {
  it('parses Japanese year-month-day forms and keywords without spaces', () => {
    const ja = dateInputGrammar('ja');
    expect(parsed(parseDateInput('1900年5月12日', ja)).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY', day: 12 },
    });
    expect(parsed(parseDateInput('1900年5月', ja)).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY' },
    });
    expect(parsed(parseDateInput('1900年', ja)).value).toEqual({
      kind: 'exact',
      component: { year: 1900 },
    });
    expect(parsed(parseDateInput('約1900年', ja)).value.kind).toBe('about');
    expect(parsed(parseDateInput('1900年以前', ja)).value.kind).toBe('before');
    expect(parsed(parseDateInput('1900年以降', ja)).value.kind).toBe('after');
    expect(parsed(parseDateInput('1900年から1910年まで', ja)).value).toEqual({
      kind: 'period',
      component: { year: 1900 },
      end: { year: 1910 },
    });
    expect(parsed(parseDateInput('紀元前44年', ja)).value).toEqual({
      kind: 'exact',
      component: { year: 44, epoch: 'BCE' },
    });
    expect(parseDateInput('1900年〜1910年', ja).status).toBe('ambiguous');
  });

  it('parses Korean and Chinese forms', () => {
    const ko = dateInputGrammar('ko');
    expect(parsed(parseDateInput('1900년5월12일', ko)).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY', day: 12 },
    });
    expect(parsed(parseDateInput('1900년부터1910년까지', ko)).value).toEqual({
      kind: 'period',
      component: { year: 1900 },
      end: { year: 1910 },
    });
    expect(parsed(parseDateInput('기원전44년', ko)).value).toEqual({
      kind: 'exact',
      component: { year: 44, epoch: 'BCE' },
    });

    const zh = dateInputGrammar('zh-cn');
    expect(parsed(parseDateInput('1900年5月12日', zh)).value).toEqual({
      kind: 'exact',
      component: { year: 1900, month: 'MAY', day: 12 },
    });
    expect(parsed(parseDateInput('从1900年到1910年', zh)).value).toEqual({
      kind: 'period',
      component: { year: 1900 },
      end: { year: 1910 },
    });
    expect(parsed(parseDateInput('公元前44年', zh)).value).toEqual({
      kind: 'exact',
      component: { year: 44, epoch: 'BCE' },
    });
  });
});
