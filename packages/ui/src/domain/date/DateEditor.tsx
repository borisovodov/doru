import { useEffect, useRef, useState } from 'react';
import { dateInputEra, parseDateInput, type DateComponent, type DateKind, type DateValue } from '@doru/core';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { localDay } from '../../lib/datetime';
import { dateInputGrammar } from './grammar';
import { formatDateBound, formatDateDraft, formatDateEnd } from './format';
import { DatePicker } from './DatePicker';
import { dateDraftsEqual, emptyDate, toDateDraft, type DateDraft } from '../person/draft';
import styles from './DateEditor.module.css';

/** The calendars the editor can pick; '' is Gregorian. */
const CALENDARS = ['', 'julian', 'french_republican', 'hebrew'] as const;

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

const KINDS: readonly DateKind[] = [
  'exact',
  'about',
  'calculated',
  'estimated',
  'before',
  'after',
  'range',
  'period',
  'unknown',
];

/** Date kind to its localized option key; range/phrase use the new labels. */
const KIND_LABEL_KEYS: Record<DateKind, string> = {
  exact: 'features.tree.date.exact',
  about: 'features.tree.date.about',
  calculated: 'features.tree.date.calculated',
  estimated: 'features.tree.date.estimated',
  before: 'features.tree.date.before',
  after: 'features.tree.date.after',
  range: 'features.tree.date.between',
  period: 'features.tree.date.period',
  unknown: 'features.tree.date.phraseOnly',
};

type Hint =
  | { kind: 'savedAsWritten' }
  | { kind: 'readAs'; text: string }
  | { kind: 'ambiguousRange' }
  | { kind: 'singleDate' };

function calendarLabel(calendar: string): string {
  switch (calendar) {
    case '':
      return nls.t('features.tree.date.calendar.gregorian');
    case 'julian':
      return nls.t('features.tree.date.calendar.julian');
    case 'french_republican':
      return nls.t('features.tree.date.calendar.french_republican');
    case 'hebrew':
      return nls.t('features.tree.date.calendar.hebrew');
    default:
      return calendar;
  }
}

function hasAdvancedValues(value: DateDraft): boolean {
  return (
    value.calendar !== '' ||
    value.epoch === 'BCE' ||
    (value.kind !== 'unknown' && value.phrase.trim() !== '') ||
    value.endCalendar !== '' ||
    value.endEpoch === 'BCE'
  );
}

function hasEnd(value: DateDraft): boolean {
  return value.kind === 'range' || value.kind === 'period';
}

function componentPatch(component: DateComponent | undefined): Partial<DateDraft> {
  return {
    year: component?.year !== undefined ? String(component.year) : '',
    month: component?.month ?? '',
    day: component?.day !== undefined ? String(component.day) : '',
    calendar: component?.calendar ?? '',
    epoch: component?.epoch ?? '',
  };
}

type DateDraftKeys = 'year' | 'month' | 'day' | 'calendar' | 'epoch';

function componentDraft(component: DateComponent | undefined): Pick<DateDraft, DateDraftKeys> {
  return {
    year: component?.year !== undefined ? String(component.year) : '',
    month: component?.month ?? '',
    day: component?.day !== undefined ? String(component.day) : '',
    calendar: component?.calendar ?? '',
    epoch: component?.epoch ?? '',
  };
}

function monthIndex(month: string): number | undefined {
  const index = MONTH_CODES.indexOf(month.trim().toUpperCase() as (typeof MONTH_CODES)[number]);
  return index === -1 ? undefined : index;
}

function selectedDate(year: string, month: string, day: string): Date | undefined {
  if (year.trim() === '' || day.trim() === '') {
    return undefined;
  }
  const yearNumber = Number(year);
  const dayNumber = Number(day);
  const monthNumber = monthIndex(month);
  if (!Number.isInteger(yearNumber) || yearNumber < 1 || monthNumber === undefined || !Number.isInteger(dayNumber)) {
    return undefined;
  }
  return localDay(yearNumber, monthNumber, dayNumber);
}

function visibleMonth(year: string, month: string): { year: number; month: number } {
  const yearNumber = Number(year);
  return {
    year: Number.isInteger(yearNumber) && yearNumber >= 1 ? yearNumber : new Date().getFullYear(),
    month: monthIndex(month) ?? 0,
  };
}

function describeValue(value: DateValue, grammar: ReturnType<typeof dateInputGrammar>, bce: string): string {
  const describeBound = (component: DateComponent | undefined): string => {
    if (component === undefined) {
      return '';
    }
    const month = monthIndex(component.month ?? '');
    if (
      component.calendar === undefined &&
      component.epoch === undefined &&
      component.year !== undefined &&
      month !== undefined
    ) {
      const day = localDay(component.year, month, component.day ?? 1);
      const formatter =
        component.day !== undefined
          ? new Intl.DateTimeFormat(nls.locale, { dateStyle: 'medium' })
          : new Intl.DateTimeFormat(nls.locale, { month: 'long', year: 'numeric' });
      return formatter.format(day);
    }
    if (component.calendar === undefined && component.epoch === undefined && component.year !== undefined) {
      return String(component.year);
    }
    return formatDateBound(componentDraft(component), grammar, bce);
  };
  const start = describeBound(value.component);
  const end = describeBound(value.end);
  const range = end === '' ? start : `${start} – ${end}`;
  return range !== '' ? range : (value.phrase ?? '');
}

function isDayMonthAmbiguous(text: string): boolean {
  const match = /^(\d{1,4})[./-](\d{1,4})[./-](\d{1,4})$/.exec(text.trim());
  if (match === null) {
    return false;
  }
  return Number(match[1]) <= 12 && Number(match[2]) <= 12;
}

function normalizedForCompare(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,;]+$/u, '')
    .toLocaleLowerCase();
}

function emptyStart(value: DateDraft): DateDraft {
  if (hasEnd(value)) {
    return { ...value, year: '', month: '', day: '', phrase: '' };
  }
  return emptyDate();
}

/**
 * The single date form: an always-available natural-input field, an always
 * visible type select, and the rare calendar/era/phrase options behind
 * "More". The natural-input parser moves typed keywords into the type
 * select, so text and `kind` never compete as two sources of truth.
 */
export function DateEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: DateDraft;
  onChange: (value: DateDraft) => void;
}) {
  const grammar = dateInputGrammar(nls.locale);
  const bce = nls.t('features.tree.date.bce');
  const [startText, setStartText] = useState(() => formatDateDraft(value, grammar, bce));
  const [endText, setEndText] = useState(() => formatDateEnd(value, grammar, bce));
  const [advancedOpen, setAdvancedOpen] = useState(() => hasAdvancedValues(value));
  const [hint, setHint] = useState<Hint | undefined>(undefined);
  const startFocused = useRef(false);
  const endFocused = useRef(false);
  const startDirty = useRef(false);
  const endDirty = useRef(false);
  const hadAdvanced = useRef(hasAdvancedValues(value));

  // A later value that introduces advanced fields opens More, but a user
  // collapse stays collapsed while those fields remain present.
  useEffect(() => {
    const has = hasAdvancedValues(value);
    if (has && !hadAdvanced.current) {
      setAdvancedOpen(true);
    }
    hadAdvanced.current = has;
  }, [value]);

  /** Emits only real draft changes, so focus/blur does not dirty a form. */
  const emit = (next: DateDraft) => {
    if (!dateDraftsEqual(next, value)) {
      onChange(next);
    }
  };

  // Keep the visible text in sync with external edits while the user is not
  // typing in that field: normalization after parsing and section updates
  // both flow through here.
  useEffect(() => {
    if (!startFocused.current) {
      setStartText(formatDateDraft(value, grammar, bce));
      startDirty.current = false;
    }
    if (!endFocused.current) {
      setEndText(formatDateEnd(value, grammar, bce));
      endDirty.current = false;
    }
  }, [value, grammar, bce]);

  const commitStart = (text: string) => {
    const readHint = (parsed: DateValue, nextDraft: DateDraft): Hint | undefined => {
      const normalized = formatDateDraft(nextDraft, grammar, bce);
      if (normalizedForCompare(normalized) === normalizedForCompare(text) && !isDayMonthAmbiguous(text)) {
        return undefined;
      }
      return { kind: 'readAs', text: describeValue(parsed, grammar, bce) };
    };

    const trimmed = text.trim();
    if (trimmed === '') {
      const next = emptyStart(value);
      setStartText(formatDateDraft(next, grammar, bce));
      setEndText(formatDateEnd(next, grammar, bce));
      setHint(undefined);
      emit(next);
      return;
    }

    const currentText = formatDateDraft(value, grammar, bce);
    if (normalizedForCompare(trimmed) === normalizedForCompare(currentText)) {
      setStartText(currentText);
      return;
    }

    const result = parseDateInput(trimmed, grammar, value.calendar);
    if (result.status === 'phrase') {
      const next: DateDraft = { ...emptyDate(), kind: 'unknown', phrase: result.phrase };
      setStartText(result.phrase);
      setEndText('');
      setHint({ kind: 'savedAsWritten' });
      emit(next);
      return;
    }

    const era = dateInputEra(trimmed, grammar);
    const fromParsed = (parsed: DateValue): DateDraft => {
      const draft = toDateDraft(parsed);
      // The main field edits the date components. Hidden advanced values stay
      // until the user changes them explicitly (a phrase-only date's text is
      // the main field, so replacing it does clear the phrase).
      const phrase = value.kind === 'unknown' ? '' : value.phrase;
      const epoch = era === undefined && value.epoch === 'BCE' ? 'BCE' : draft.epoch;
      const endEpoch = era === undefined && value.endEpoch === 'BCE' ? 'BCE' : draft.endEpoch;
      if (parsed.kind === 'range' || parsed.kind === 'period') {
        if (parsed.end === undefined) {
          // An open period only supplies the start bound; leave the hidden
          // end bound's era untouched.
          return { ...draft, phrase, epoch, endEpoch: value.endEpoch };
        }
        return { ...draft, phrase, epoch, endEpoch };
      }
      return {
        ...draft,
        phrase,
        epoch,
        endYear: value.endYear,
        endMonth: value.endMonth,
        endDay: value.endDay,
        endCalendar: value.endCalendar,
        endEpoch,
      };
    };

    let next: DateDraft;
    if (result.status === 'ambiguous') {
      next = fromParsed(result.value);
      setHint({ kind: 'ambiguousRange' });
    } else if (hasEnd(value) && result.value.kind === 'exact') {
      // Editing the start bound of an existing range must not collapse the
      // range just because the bound alone has no range keyword.
      next = { ...value, ...componentPatch(result.value.component) };
      setHint(readHint(result.value, next));
    } else {
      next = fromParsed(result.value);
      setHint(readHint(result.value, next));
    }

    setStartText(formatDateDraft(next, grammar, bce));
    setEndText(formatDateEnd(next, grammar, bce));
    emit(next);
  };

  const commitEnd = (text: string) => {
    const trimmed = text.trim();
    if (trimmed === '') {
      const next = { ...value, endYear: '', endMonth: '', endDay: '', endCalendar: '', endEpoch: '' };
      setEndText('');
      setHint(undefined);
      emit(next);
      return;
    }

    const currentText = formatDateEnd(value, grammar, bce);
    if (normalizedForCompare(trimmed) === normalizedForCompare(currentText)) {
      setEndText(currentText);
      return;
    }

    const result = parseDateInput(trimmed, grammar, value.endCalendar);
    if (result.status !== 'parsed' || result.value.kind !== 'exact') {
      setEndText(formatDateEnd(value, grammar, bce));
      setHint({ kind: 'singleDate' });
      return;
    }
    const component = result.value.component;
    if (component === undefined) {
      setEndText(formatDateEnd(value, grammar, bce));
      setHint(undefined);
      return;
    }
    const next: DateDraft = {
      ...value,
      endYear: component.year !== undefined ? String(component.year) : '',
      endMonth: component.month ?? '',
      endDay: component.day !== undefined ? String(component.day) : '',
      endCalendar: component.calendar ?? '',
      endEpoch:
        dateInputEra(trimmed, grammar) === undefined && value.endEpoch === 'BCE' ? 'BCE' : (component.epoch ?? ''),
    };
    setEndText(formatDateEnd(next, grammar, bce));
    setHint(undefined);
    emit(next);
  };

  const changeStartText = (text: string) => {
    setStartText(text);
    startDirty.current = true;
    setHint(undefined);
    if (text.trim() === '') {
      const next = emptyStart(value);
      setEndText(formatDateEnd(next, grammar, bce));
      emit(next);
    }
  };

  const changeEndText = (text: string) => {
    setEndText(text);
    endDirty.current = true;
    setHint(undefined);
    if (text.trim() === '') {
      emit({ ...value, endYear: '', endMonth: '', endDay: '', endCalendar: '', endEpoch: '' });
    }
  };

  const changeKind = (kind: DateKind) => {
    setHint(undefined);
    emit({ ...value, kind });
  };

  const selectStartDay = (day: Date) => {
    const next: DateDraft = {
      ...value,
      year: String(day.getFullYear()),
      month: MONTH_CODES[day.getMonth()] ?? '',
      day: String(day.getDate()),
      kind: hasEnd(value) ? value.kind : 'exact',
    };
    setStartText(formatDateDraft(next, grammar, bce));
    setHint(undefined);
    startDirty.current = false;
    emit(next);
  };

  const selectEndDay = (day: Date) => {
    const next: DateDraft = {
      ...value,
      endYear: String(day.getFullYear()),
      endMonth: MONTH_CODES[day.getMonth()] ?? '',
      endDay: String(day.getDate()),
    };
    setEndText(formatDateEnd(next, grammar, bce));
    setHint(undefined);
    endDirty.current = false;
    emit(next);
  };

  const clearStart = () => {
    const next = emptyStart(value);
    setStartText(formatDateDraft(next, grammar, bce));
    setEndText(formatDateEnd(next, grammar, bce));
    setHint(undefined);
    startDirty.current = false;
    emit(next);
  };

  const clearEnd = () => {
    const next = { ...value, endYear: '', endMonth: '', endDay: '', endCalendar: '', endEpoch: '' };
    setEndText('');
    setHint(undefined);
    endDirty.current = false;
    emit(next);
  };

  const showStartPicker =
    (value.kind === 'exact' || value.kind === 'range' || value.kind === 'period') &&
    value.calendar === '' &&
    value.epoch !== 'BCE' &&
    (value.month === '' || monthIndex(value.month) !== undefined);
  const showEndPicker =
    hasEnd(value) &&
    value.endCalendar === '' &&
    value.endEpoch !== 'BCE' &&
    (value.endMonth === '' || monthIndex(value.endMonth) !== undefined);

  const startVisible = visibleMonth(value.year, value.month);
  const endVisible = value.endYear.trim() !== '' ? visibleMonth(value.endYear, value.endMonth) : startVisible;

  // Keep imported extension calendars selectable even after the user picks a
  // known one, so a custom value never becomes unreachable while editing.
  const [knownCustom, setKnownCustom] = useState(() => ({
    calendars:
      value.calendar !== '' && !(CALENDARS as readonly string[]).includes(value.calendar) ? [value.calendar] : [],
    endCalendars:
      value.endCalendar !== '' && !(CALENDARS as readonly string[]).includes(value.endCalendar)
        ? [value.endCalendar]
        : [],
  }));
  const calendarAdded =
    value.calendar !== '' &&
    !(CALENDARS as readonly string[]).includes(value.calendar) &&
    !knownCustom.calendars.includes(value.calendar);
  const endCalendarAdded =
    value.endCalendar !== '' &&
    !(CALENDARS as readonly string[]).includes(value.endCalendar) &&
    !knownCustom.endCalendars.includes(value.endCalendar);
  if (calendarAdded || endCalendarAdded) {
    setKnownCustom({
      calendars: calendarAdded ? [...knownCustom.calendars, value.calendar] : knownCustom.calendars,
      endCalendars: endCalendarAdded ? [...knownCustom.endCalendars, value.endCalendar] : knownCustom.endCalendars,
    });
  }
  const calendars = [...CALENDARS, ...knownCustom.calendars];
  const endCalendars = [...CALENDARS, ...knownCustom.endCalendars];

  const pickerLabels = {
    chooseDate: nls.t('features.tree.date.chooseDate'),
    previousMonth: nls.t('features.tree.date.previousMonth'),
    nextMonth: nls.t('features.tree.date.nextMonth'),
    today: nls.t('features.tree.date.today'),
    clear: nls.t('features.tree.date.clearDate'),
    month: nls.t('features.tree.date.month'),
    year: nls.t('features.tree.date.year'),
  };

  return (
    <div className={styles['dateEditor']}>
      {label !== '' && <span className={styles['label']}>{label}</span>}
      <div className={styles['row']}>
        <Input
          controlSize="sm"
          className={styles['textInput']}
          aria-label={label}
          placeholder={nls.t('features.tree.date.placeholder')}
          value={startText}
          onChange={(event) => changeStartText(event.target.value)}
          onFocus={() => {
            startFocused.current = true;
            startDirty.current = false;
          }}
          onBlur={() => {
            startFocused.current = false;
            if (!startDirty.current) {
              setStartText(formatDateDraft(value, grammar, bce));
              return;
            }
            startDirty.current = false;
            commitStart(startText);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && startDirty.current) {
              startDirty.current = false;
              commitStart(startText);
            }
          }}
        />
        {showStartPicker && (
          <DatePicker
            visibleMonth={startVisible}
            selected={selectedDate(value.year, value.month, value.day)}
            locale={nls.locale}
            labels={pickerLabels}
            onSelect={selectStartDay}
            onClear={clearStart}
          />
        )}
        <Select
          controlSize="sm"
          className={styles['kindSelect']}
          aria-label={nls.t('features.tree.date.kind')}
          value={value.kind}
          onChange={(event) => changeKind(event.target.value as DateKind)}
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {nls.t(KIND_LABEL_KEYS[kind] as Parameters<typeof nls.t>[0])}
            </option>
          ))}
        </Select>
        {hasEnd(value) && (
          <>
            <Input
              controlSize="sm"
              className={styles['textInput']}
              aria-label={nls.t('features.tree.date.endDate')}
              placeholder={nls.t('features.tree.date.placeholder')}
              value={endText}
              onChange={(event) => changeEndText(event.target.value)}
              onFocus={() => {
                endFocused.current = true;
                endDirty.current = false;
              }}
              onBlur={() => {
                endFocused.current = false;
                if (!endDirty.current) {
                  setEndText(formatDateEnd(value, grammar, bce));
                  return;
                }
                endDirty.current = false;
                commitEnd(endText);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && endDirty.current) {
                  endDirty.current = false;
                  commitEnd(endText);
                }
              }}
            />
            {showEndPicker && (
              <DatePicker
                visibleMonth={endVisible}
                selected={selectedDate(value.endYear, value.endMonth, value.endDay)}
                locale={nls.locale}
                labels={pickerLabels}
                onSelect={selectEndDay}
                onClear={clearEnd}
              />
            )}
          </>
        )}
        <Button
          size="sm"
          variant="ghost"
          className={styles['moreButton']}
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((open) => !open)}
        >
          {advancedOpen ? nls.t('features.tree.date.less') : nls.t('features.tree.date.more')}
          {hasAdvancedValues(value) && <span className={styles['dot']} aria-hidden="true" />}
        </Button>
      </div>
      {advancedOpen && (
        <div className={styles['advanced']}>
          <div className={styles['advancedRow']}>
            <span className={styles['advancedLabel']}>{nls.t('features.tree.date.calendar')}</span>
            <Select
              controlSize="sm"
              aria-label={nls.t('features.tree.date.calendar')}
              value={value.calendar}
              onChange={(event) => emit({ ...value, calendar: event.target.value })}
            >
              {calendars.map((calendar) => (
                <option key={calendar} value={calendar}>
                  {calendarLabel(calendar)}
                </option>
              ))}
            </Select>
            <Checkbox
              label={nls.t('features.tree.date.bce')}
              checked={value.epoch === 'BCE'}
              onChange={(event) => emit({ ...value, epoch: event.target.checked ? 'BCE' : '' })}
            />
          </div>
          {value.kind !== 'unknown' && (
            <div className={styles['advancedRow']}>
              <span className={styles['advancedLabel']}>{nls.t('features.tree.field.datePhrase')}</span>
              <Input
                controlSize="sm"
                className={styles['phraseInput']}
                aria-label={nls.t('features.tree.field.datePhrase')}
                placeholder={nls.t('features.tree.field.datePhrase')}
                value={value.phrase}
                onChange={(event) => emit({ ...value, phrase: event.target.value })}
              />
            </div>
          )}
          {hasEnd(value) && (
            <div className={styles['advancedRow']}>
              <span className={styles['advancedLabel']}>{nls.t('features.tree.date.endCalendar')}</span>
              <Select
                controlSize="sm"
                aria-label={nls.t('features.tree.date.endCalendar')}
                value={value.endCalendar}
                onChange={(event) => emit({ ...value, endCalendar: event.target.value })}
              >
                {endCalendars.map((calendar) => (
                  <option key={calendar} value={calendar}>
                    {calendarLabel(calendar)}
                  </option>
                ))}
              </Select>
              <Checkbox
                label={nls.t('features.tree.date.bce')}
                checked={value.endEpoch === 'BCE'}
                onChange={(event) => emit({ ...value, endEpoch: event.target.checked ? 'BCE' : '' })}
              />
            </div>
          )}
        </div>
      )}
      {hint !== undefined && (
        <div className={styles['hint']} role="status">
          {hint.kind === 'savedAsWritten' && <span>{nls.t('features.tree.date.savedAsWritten')}</span>}
          {hint.kind === 'readAs' && <span>{nls.t('features.tree.date.readAs', hint.text)}</span>}
          {hint.kind === 'singleDate' && <span>{nls.t('features.tree.date.singleDate')}</span>}
          {hint.kind === 'ambiguousRange' && (
            <>
              <span>{nls.t('features.tree.date.ambiguousRange')}</span>
              <Button size="sm" variant="ghost" onClick={() => changeKind('range')}>
                {nls.t('features.tree.date.betweenOption')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => changeKind('period')}>
                {nls.t('features.tree.date.periodOption')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
