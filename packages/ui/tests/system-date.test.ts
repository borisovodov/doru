import { afterEach, describe, expect, it } from 'vitest';
import { setSystemLocale } from '@doru/platform';
import { systemDateFormat } from '../src/domain/date/systemDate';
import { systemFirstDayOfWeek } from '../src/lib/datetime';

afterEach(() => {
  setSystemLocale(undefined);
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

describe('systemFirstDayOfWeek', () => {
  it('takes the week start from the operating-system locale', () => {
    setSystemLocale('en-US@rg=ruzzzz');
    expect(systemFirstDayOfWeek('en')).toBe(1);

    setSystemLocale('en-US');
    expect(systemFirstDayOfWeek('ru')).toBe(7);

    setSystemLocale(undefined);
    expect(systemFirstDayOfWeek('ru')).toBe(1);
  });
});
