import { describe, expect, it } from 'vitest';
import { LocalizationService, resolveLocale } from '../src/nls';

describe('resolveLocale', () => {
  it('resolves exact and regional locales', () => {
    expect(resolveLocale('en-US')).toBe('en');
    expect(resolveLocale('ru-RU')).toBe('ru');
    expect(resolveLocale('de-DE')).toBe('de');
    expect(resolveLocale('fr')).toBe('fr');
  });

  it('maps language families to the matching bundle', () => {
    expect(resolveLocale('pt-BR')).toBe('pt-br');
    expect(resolveLocale('pt-PT')).toBe('pt-br');
    expect(resolveLocale('zh-CN')).toBe('zh-cn');
    expect(resolveLocale('zh-Hans')).toBe('zh-cn');
    expect(resolveLocale('zh-TW')).toBe('zh-tw');
    expect(resolveLocale('zh-Hant')).toBe('zh-tw');
  });

  it('normalizes case and underscores', () => {
    expect(resolveLocale('RU')).toBe('ru');
    expect(resolveLocale('pt_BR')).toBe('pt-br');
  });

  it('maps base tags through the base mapping', () => {
    expect(resolveLocale('pt')).toBe('pt-br');
    expect(resolveLocale('zh')).toBe('zh-cn');
  });

  it('falls back to English for unknown locales', () => {
    expect(resolveLocale('xx-XX')).toBe('en');
    expect(resolveLocale('xx')).toBe('en');
    expect(resolveLocale('xx-YY')).toBe('en');
    expect(resolveLocale('')).toBe('en');
  });
});

describe('LocalizationService', () => {
  it('falls back to the English source text for missing keys', () => {
    const service = new LocalizationService('ru');
    expect(service.t('app.name')).toBe('Dóru');
    expect(service.t('workbench.undo')).toBe('Отменить');
    service.setLocale('en');
    expect(service.t('workbench.undo')).toBe('Undo');
  });

  it('interpolates arguments', () => {
    const service = new LocalizationService('en');
    expect(service.t('chat.toolCall', 'query_persons')).toBe('Tool: query_persons');
  });

  it('inserts replacement-pattern characters literally', () => {
    const service = new LocalizationService('en');
    expect(service.t('chat.toolCall', 'Expected $& and $`')).toBe('Tool: Expected $& and $`');
  });

  it('does not expand placeholders inside inserted arguments', () => {
    const service = new LocalizationService('en');
    expect(service.t('tree.people.listLimit', '{1}', 'second')).toBe('Showing {1} of second persons');
    expect(service.t('tree.people.listLimit', '1')).toBe('Showing 1 of {1} persons');
  });

  it('exposes the resolved locale and resolves unsupported setLocale calls', () => {
    const service = new LocalizationService('de');
    expect(service.locale).toBe('de');
    service.setLocale('xx');
    expect(service.locale).toBe('en');
  });

  it('lists every available locale', () => {
    expect(LocalizationService.availableLocales()).toContain('en');
    expect(LocalizationService.availableLocales()).toContain('zh-tw');
  });
});
