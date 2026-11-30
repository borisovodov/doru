import type { DateInputGrammar } from '@doru/core';
import { en } from './locales/en';
import { ru } from './locales/ru';
import { fr } from './locales/fr';
import { de } from './locales/de';
import { it } from './locales/it';
import { es } from './locales/es';
import { ptBr } from './locales/pt-br';
import { cs } from './locales/cs';
import { pl } from './locales/pl';
import { hu } from './locales/hu';
import { bg } from './locales/bg';
import { el } from './locales/el';
import { tr } from './locales/tr';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { zhCn } from './locales/zh-cn';
import { zhTw } from './locales/zh-tw';
import type { DateKeywords } from './locales/types';

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

const KEYWORDS: Record<string, DateKeywords> = {
  en,
  ru,
  fr,
  de,
  it,
  es,
  'pt-br': ptBr,
  cs,
  pl,
  hu,
  bg,
  el,
  tr,
  ja,
  ko,
  'zh-cn': zhCn,
  'zh-tw': zhTw,
};

/** BCP 47 tags for the locale bundles, with a region where Intl needs one. */
const TAGS: Record<string, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  es: 'es-ES',
  'pt-br': 'pt-BR',
  cs: 'cs-CZ',
  pl: 'pl-PL',
  hu: 'hu-HU',
  bg: 'bg-BG',
  el: 'el-GR',
  tr: 'tr-TR',
  ja: 'ja-JP',
  ko: 'ko-KR',
  'zh-cn': 'zh-CN',
  'zh-tw': 'zh-TW',
};

const cache = new Map<string, DateInputGrammar>();

/** The full natural-date grammar for a UI locale, falling back to English. */
export function dateInputGrammar(locale: string): DateInputGrammar {
  const cached = cache.get(locale);
  if (cached !== undefined) {
    return cached;
  }
  const keywords = KEYWORDS[locale] ?? en;
  const tag = TAGS[locale] ?? 'en-US';
  const grammar: DateInputGrammar = {
    locale,
    order: localeOrder(tag),
    months: monthNames(tag),
    ...keywords,
  };
  cache.set(locale, grammar);
  return grammar;
}

/** The locale's numeric component order, derived from Intl at startup. */
function localeOrder(tag: string): DateInputGrammar['order'] {
  const parts = new Intl.DateTimeFormat(tag, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  }).formatToParts(new Date(Date.UTC(2000, 4, 12)));
  const order = parts
    .filter((part) => part.type === 'year' || part.type === 'month' || part.type === 'day')
    .map((part) => part.type)
    .join('-');
  if (order === 'month-day-year') {
    return 'mdy';
  }
  if (order === 'year-month-day') {
    return 'ymd';
  }
  return 'dmy';
}

function monthNames(tag: string): DateInputGrammar['months'] {
  const long = new Intl.DateTimeFormat(tag, { month: 'long', calendar: 'gregory', timeZone: 'UTC' });
  const short = new Intl.DateTimeFormat(tag, { month: 'short', calendar: 'gregory', timeZone: 'UTC' });
  const withDay = new Intl.DateTimeFormat(tag, {
    day: 'numeric',
    month: 'long',
    calendar: 'gregory',
    timeZone: 'UTC',
  });
  return MONTH_CODES.map((code, index) => {
    const date = new Date(Date.UTC(2000, index, 15));
    const dayForm = withDay.formatToParts(date).find((part) => part.type === 'month')?.value ?? '';
    return {
      code,
      names: [...new Set([long.format(date), dayForm, short.format(date)])].filter((name) => name !== ''),
    };
  });
}
