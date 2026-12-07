/**
 * Renderer-facing date helpers that need the app shell.
 *
 * The pure date-text and calendar helpers live in `@doru/date-text`; this
 * module keeps only the bridge that talks to the preload API and the wrapper
 * that reads the operating system's first weekday.
 */

import { firstDayOfWeek } from '@doru/date-text';
import { getSystemLocale, normalizeSystemLocale } from '@doru/platform';

/**
 * Tells the renderer that a date change came from a picker, so the pending
 * window-close flush is invalidated. The picker actions run outside the
 * normal blur-based field commit.
 */
export function invalidateCloseFlush(): void {
  const window = globalThis.window as { doru?: { invalidateCloseFlush?: () => void } | undefined } | undefined;
  window?.doru?.invalidateCloseFlush?.();
}

/**
 * The first day of the week from the operating system's regional settings,
 * falling back to the UI locale when the main process has not supplied one
 * (the component gallery and unit tests run without Electron).
 */
export function systemFirstDayOfWeek(fallbackLocale: string): number {
  const systemLocale = getSystemLocale();
  return firstDayOfWeek(systemLocale === undefined ? fallbackLocale : normalizeSystemLocale(systemLocale));
}
