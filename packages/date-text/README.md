# `@doru/date-text`

The pure date-text and local-date layer of Dóru: the text form of a GEDCOM
date bound, its numeric parser and the local calendar arithmetic behind date
fields.

The package is deliberately dependency-free. It knows about month codes,
regional numeric date order and local calendar days; it does not know about
React, the operating system, the Dóru domain model or the application that
hosts a date field.

## Input

- a numeric date bound (`year`, `month`, `day`, `calendar`) and a
  `DateFormatStyle` — the locale's component order and separator;
- a date text field's contents and the style/calendar to parse it with;
- a locale tag for `Intl` (month and weekday names, first day of the week);
- epoch-millisecond instants and `datetime-local` strings for the task
  reminder helpers;
- calendar days as local `Date` values.

The locale is always an argument. The package never reads the system locale:
`@doru/ui` wraps it with `systemDateFormat` and `systemFirstDayOfWeek`, which
read the system locale from `@doru/platform`.

## Output

- `MONTH_CODES`, `DateOrder`, `DateFormatStyle`, `DateTextFields`;
- `dateFormatStyle(locale)` — the numeric component order and separator from
  `Intl.DateTimeFormat.formatToParts`;
- `isNumericCalendar`, `monthNumber`;
- `formatDateText(fields, style)` and `parseDateText(text, options)` — the
  structured numeric forms (year, year-month, full date, ISO date), plus
  coded month tags for non-numeric calendars and `_`-prefixed extension
  months;
- datetime helpers: `timestampToInput`, `inputToTimestamp`, `localDay`,
  `localDayKey`, `sameLocalDay`, `timeOfInput`, `replaceInputDay`,
  `addLocalDays`, `daysInMonth`, `addLocalMonths`, `firstDayOfWeek`,
  `weekdayNames`, `monthGrid`.

## Boundaries

- pure TypeScript plus `Intl`: no React, DOM, Node, Electron or `@doru/*`
  imports;
- no runtime dependencies;
- no reading of the system locale or application state — the locale is an
  argument; the local helpers use the process time zone, as the rest of the
  app does;
- no GEDCOM structures: callers map a date bound to `DateTextFields` and back;
- no UI, picker state or persistence.

## Non-goals

- natural-language date parsing and free-text dates — deliberately rejected,
  see `docs/decisions.md`;
- the date editor, calendar popover and form controls — `@doru/ui`;
- reading the operating system's regional settings — `@doru/platform` via the
  `@doru/ui` wrappers;
- GEDCOM import/export of dates — `@doru/gedcom` and `@doru/gedcom-mapping`.
