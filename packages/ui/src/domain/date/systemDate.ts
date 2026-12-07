/**
 * The platform wrapper for the numeric date style.
 *
 * `@doru/date-text` owns formatting, parsing and calendar arithmetic; this
 * module reads the operating system's regional settings from
 * `@doru/platform` and feeds them to the package.
 */

import { dateFormatStyle, type DateFormatStyle } from '@doru/date-text';
import { getSystemLocale, normalizeSystemLocale } from '@doru/platform';

/** The region of a locale tag, including the macOS `@rg=XX` override. */
function systemRegion(systemLocale: string): string | undefined {
  const override = /@rg=([a-z]{2})/i.exec(systemLocale)?.[1];
  if (override !== undefined) {
    return override.toUpperCase();
  }
  try {
    return new Intl.Locale(normalizeSystemLocale(systemLocale)).region;
  } catch {
    return undefined;
  }
}

/**
 * The numeric date style from the operating system's regional settings.
 *
 * The UI language stays in charge of month and weekday names, but the
 * numeric order and separator belong to the OS region. `normalizeSystemLocale`
 * alone is not enough on macOS: `en-US@rg=ruzzzz` becomes `en-RU`, which
 * `Intl` still formats month-first. The region override is folded into a
 * locale of that region's main language (`ru-RU`), whose date pattern is
 * day-first, matching the OS.
 */
export function systemDateFormat(fallbackLocale: string): DateFormatStyle {
  const systemLocale = getSystemLocale();
  if (systemLocale === undefined) {
    return dateFormatStyle(fallbackLocale);
  }
  const region = systemRegion(systemLocale);
  if (region !== undefined) {
    try {
      const maximized = new Intl.Locale(`und-${region}`).maximize();
      const regionLocale = `${maximized.language}-${maximized.region ?? region}`;
      return dateFormatStyle(regionLocale);
    } catch {
      // Fall through to the normalized tag below.
    }
  }
  return dateFormatStyle(normalizeSystemLocale(systemLocale));
}
