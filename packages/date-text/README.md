# `@doru/date-text`

The pure local-date layer of Dóru: helpers behind form controls (`datetime-local`
strings, epoch-millisecond task instants, local calendar days, month grids and
weekday names).

The canonical genealogical date tables, validation, parsers and regional
date-bound formatter live in the dependency-free `@doru/domain` package. This
package only contains the local wall-clock/calendar arithmetic used by the UI.

## Input

- a locale tag for `Intl` (month and weekday names, first day of the week);
- epoch-millisecond instants and `datetime-local` strings for the task
  reminder helpers;
- calendar days as local `Date` values.

The locale is always an argument. The package never reads the system locale:
`@doru/ui` wraps it with `systemDateFormat` and `systemFirstDayOfWeek`, which
read the system locale from `@doru/platform`.

## Output

- datetime helpers: `timestampToInput`, `inputToTimestamp`, `localDay`,
  `localDayKey`, `sameLocalDay`, `timeOfInput`, `replaceInputDay`,
  `addLocalDays`, `daysInMonth`, `addLocalMonths`, `firstDayOfWeek`,
  `weekdayNames`, `monthGrid`.

## Boundaries

- pure TypeScript plus `Intl`: no workspace, React, DOM, Node, Electron or
  other app imports;
- no reading of the system locale or application state — the locale is an
  argument; the local helpers use the process time zone, as the rest of the
  app does;
- no genealogical date model, parsing or formatting — `@doru/domain` owns
  those rules;
- no UI, picker state or persistence.

## Non-goals

- genealogical date parsing or formatting — `@doru/domain` and `@doru/ui`;
- reading the operating system's regional settings — `@doru/platform` via the
  `@doru/ui` wrappers;
- GEDCOM import/export of dates — `@doru/gedcom` and `@doru/gedcom-mapping`.
