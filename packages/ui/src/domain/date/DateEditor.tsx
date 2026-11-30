import { useEffect, useRef, useState } from 'react';
import type { DateKind } from '@doru/core';
import type { MessageKey } from '@doru/platform';
import { ChevronDown } from 'lucide-react';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { Field } from '../../atoms/field/Field';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import type { DateDraft } from '../person/draft';
import { DatePicker } from './DatePicker';
import { formatDateText, monthNumber, parseDateText } from './dateText';
import styles from './DateEditor.module.css';

/** The calendars the editor can pick; '' is Gregorian. */
const CALENDARS = ['', 'julian', 'french_republican', 'hebrew'] as const;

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

const KIND_LABELS: Record<DateKind, MessageKey> = {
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

function hasEnd(kind: DateKind): boolean {
  return kind === 'range' || kind === 'period';
}

/** The main input shows the phrase while the kind is "phrase only", else the components. */
function startTextOf(value: DateDraft, locale: string): string {
  if (value.kind === 'unknown' && value.phrase.trim() !== '') {
    return value.phrase;
  }
  return formatDateText(
    {
      year: value.year,
      month: value.month,
      day: value.day,
      calendar: value.calendar,
    },
    locale,
  );
}

function endTextOf(value: DateDraft, locale: string): string {
  return formatDateText(
    {
      year: value.endYear,
      month: value.endMonth,
      day: value.endDay,
      calendar: value.endCalendar,
    },
    locale,
  );
}

/** True when the "More" block holds a value that is not visible otherwise. */
function advancedHasValues(value: DateDraft): boolean {
  return (
    value.calendar !== '' ||
    value.epoch === 'BCE' ||
    (value.kind !== 'unknown' && value.phrase.trim() !== '') ||
    (hasEnd(value.kind) && (value.endCalendar !== '' || value.endEpoch === 'BCE'))
  );
}

function componentNumber(text: string): number | undefined {
  return /^\d+$/.test(text.trim()) ? Number(text) : undefined;
}

/**
 * The one date form used everywhere. The text field and the type select are
 * always visible; the calendar, era, phrase and end-calendar fields live in
 * the collapsed "More" block.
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
  const locale = nls.locale;
  const [startText, setStartText] = useState(() => startTextOf(value, locale));
  const [endText, setEndText] = useState(() => endTextOf(value, locale));
  const [advancedOpen, setAdvancedOpen] = useState(() => advancedHasValues(value));
  const [hint, setHint] = useState('');
  const focused = useRef<'start' | 'end' | null>(null);
  const focusDirty = useRef(false);
  const focusBaseline = useRef<{ bound: 'start' | 'end'; text: string } | null>(null);

  useEffect(() => {
    // A dirty focused field keeps the user's text. An untouched focused field
    // adopts a refreshed value; edited text is committed on blur/Enter.
    if (focused.current === 'start') {
      if (!focusDirty.current) {
        const next = startTextOf(value, locale);
        setStartText(next);
        focusBaseline.current = { bound: 'start', text: next.trim() };
      }
    } else {
      setStartText(startTextOf(value, locale));
    }
    if (focused.current === 'end') {
      if (!focusDirty.current) {
        const next = endTextOf(value, locale);
        setEndText(next);
        focusBaseline.current = { bound: 'end', text: next.trim() };
      }
    } else {
      setEndText(endTextOf(value, locale));
    }
  }, [value, locale]);

  const hasEndFields = hasEnd(value.kind);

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

  const set = (patch: Partial<DateDraft>) => onChange({ ...value, ...patch });

  /** Commits the primary text field: a structured date or a saved phrase. */
  const commitStart = (raw: string, keepFocus: boolean) => {
    const text = raw.trim();
    const baseline = focusBaseline.current?.bound === 'start' ? focusBaseline.current.text : startTextOf(value, locale);
    const setCommittedText = (nextText: string) => {
      focusDirty.current = false;
      setStartText(nextText);
      if (keepFocus) {
        focusBaseline.current = { bound: 'start', text: nextText.trim() };
      } else {
        focused.current = null;
        focusBaseline.current = null;
      }
    };
    if (text === baseline) {
      // The record may have refreshed while the field was focused; an
      // untouched field adopts the refreshed value without emitting a change.
      setHint('');
      setCommittedText(startTextOf(value, locale));
      return;
    }
    if (text === '') {
      setHint('');
      setCommittedText('');
      onChange({
        ...value,
        year: '',
        month: '',
        day: '',
        epoch: '',
        ...(value.kind === 'unknown' ? { phrase: '', kind: 'exact' as const } : {}),
      });
      return;
    }
    if (value.kind === 'unknown') {
      setHint('');
      setCommittedText(text);
      onChange({ ...value, year: '', month: '', day: '', phrase: text, epoch: '' });
      return;
    }
    const parsed = parseDateText(text, { locale, calendar: value.calendar });
    if (parsed === null) {
      setHint(nls.t('features.tree.date.savedAsWritten'));
      setCommittedText(text);
      onChange({ ...value, year: '', month: '', day: '', phrase: text, epoch: '', kind: 'unknown' });
      return;
    }
    const next: DateDraft = {
      ...value,
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
    };
    setHint('');
    setCommittedText(startTextOf(next, locale));
    onChange(next);
  };

  /** Commits the end bound; a phrase cannot live on a range/period end. */
  const commitEnd = (raw: string, keepFocus: boolean) => {
    const text = raw.trim();
    const baseline = focusBaseline.current?.bound === 'end' ? focusBaseline.current.text : endTextOf(value, locale);
    const setCommittedText = (nextText: string) => {
      focusDirty.current = false;
      setEndText(nextText);
      if (keepFocus) {
        focusBaseline.current = { bound: 'end', text: nextText.trim() };
      } else {
        focused.current = null;
        focusBaseline.current = null;
      }
    };
    if (text === baseline) {
      setHint('');
      setCommittedText(endTextOf(value, locale));
      return;
    }
    if (text === '') {
      setHint('');
      setCommittedText('');
      onChange({ ...value, endYear: '', endMonth: '', endDay: '', endEpoch: '' });
      return;
    }
    const parsed = parseDateText(text, { locale, calendar: value.endCalendar });
    if (parsed === null) {
      setHint(nls.t('features.tree.date.invalidDate'));
      setCommittedText(endTextOf(value, locale));
      return;
    }
    const next: DateDraft = {
      ...value,
      endYear: parsed.year,
      endMonth: parsed.month,
      endDay: parsed.day,
    };
    setHint('');
    setCommittedText(endTextOf(next, locale));
    onChange(next);
  };

  const changeKind = (kind: DateKind) => {
    const next = { ...value, kind };
    onChange(next);
    if (focused.current !== 'start') {
      setStartText(startTextOf(next, locale));
    }
    if (focused.current !== 'end') {
      setEndText(endTextOf(next, locale));
    }
  };

  const pickerVisible = (bound: 'start' | 'end'): boolean => {
    if (value.kind !== 'exact' && value.kind !== 'range' && value.kind !== 'period') {
      return false;
    }
    const calendar = bound === 'start' ? value.calendar : value.endCalendar;
    const epoch = bound === 'start' ? value.epoch : value.endEpoch;
    const year = componentNumber(bound === 'start' ? value.year : value.endYear);
    const month = bound === 'start' ? value.month : value.endMonth;
    if (year !== undefined && (year < 1 || year > 9999)) {
      return false;
    }
    if (month !== '' && monthNumber(month) === undefined) {
      return false;
    }
    return calendar === '' && epoch !== 'BCE';
  };

  const pickDay = (bound: 'start' | 'end', day: { year: number; month: string; day: number }) => {
    if (bound === 'start') {
      const next: DateDraft = {
        ...value,
        year: String(day.year),
        month: day.month,
        day: String(day.day),
        epoch: '',
        ...(value.kind === 'unknown' ? { kind: 'exact' as const, phrase: '' } : {}),
      };
      onChange(next);
    } else {
      onChange({
        ...value,
        endYear: String(day.year),
        endMonth: day.month,
        endDay: String(day.day),
        endEpoch: '',
      });
    }
  };

  const clearBound = (bound: 'start' | 'end') => {
    if (bound === 'start') {
      onChange({
        ...value,
        year: '',
        month: '',
        day: '',
        epoch: '',
        ...(value.kind === 'unknown' ? { phrase: '', kind: 'exact' as const } : {}),
      });
    } else {
      onChange({ ...value, endYear: '', endMonth: '', endDay: '', endEpoch: '' });
    }
  };

  const pickerLabels = {
    chooseDate: nls.t('features.tree.date.chooseDate'),
    previousMonth: nls.t('features.tree.date.previousMonth'),
    nextMonth: nls.t('features.tree.date.nextMonth'),
    month: nls.t('features.tree.date.month'),
    year: nls.t('features.tree.date.year'),
    today: nls.t('features.tree.date.today'),
    clear: nls.t('features.tree.date.clearDate'),
  };
  const startPicker = (
    <DatePicker
      value={{ year: componentNumber(value.year), month: value.month, day: componentNumber(value.day) }}
      locale={locale}
      labels={pickerLabels}
      onSelect={(day) => pickDay('start', day)}
      onClear={() => clearBound('start')}
    />
  );
  const endPicker = (
    <DatePicker
      value={{
        year: componentNumber(value.endYear),
        month: value.endMonth,
        day: componentNumber(value.endDay),
      }}
      fallback={{ year: componentNumber(value.year), month: value.month }}
      locale={locale}
      labels={pickerLabels}
      onSelect={(day) => pickDay('end', day)}
      onClear={() => clearBound('end')}
    />
  );

  return (
    <div className={styles['dateEditor']}>
      {label !== '' && <label className={styles['label']}>{label}</label>}
      <div className={styles['row']}>
        <div className={styles['bound']} data-autosave-field="true">
          <Input
            controlSize="sm"
            className={styles['textInput']}
            aria-label={label !== '' ? label : nls.t('features.tree.events.dateField')}
            placeholder={nls.t('features.tree.date.placeholder')}
            autoComplete="off"
            spellCheck={false}
            value={startText}
            onFocus={() => {
              focused.current = 'start';
              focusDirty.current = false;
              focusBaseline.current = { bound: 'start', text: startText.trim() };
            }}
            onChange={(event) => {
              const next = event.target.value;
              setStartText(next);
              const baseline = focusBaseline.current?.bound === 'start' ? focusBaseline.current.text : startText.trim();
              focusDirty.current = next.trim() !== baseline;
            }}
            onBlur={() => commitStart(startText, false)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                if (event.nativeEvent.isComposing) {
                  return;
                }
                event.preventDefault();
                commitStart(event.currentTarget.value, true);
              }
            }}
          />
          {pickerVisible('start') && startPicker}
        </div>
        <Select
          controlSize="sm"
          className={styles['kind']}
          aria-label={nls.t('features.tree.date.kind')}
          value={value.kind}
          onChange={(event) => changeKind(event.target.value as DateKind)}
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {nls.t(KIND_LABELS[kind])}
            </option>
          ))}
        </Select>
        {hasEndFields && (
          <div className={styles['bound']} data-autosave-field="true">
            <Input
              controlSize="sm"
              className={styles['textInput']}
              aria-label={nls.t('features.tree.date.endDate')}
              placeholder={nls.t('features.tree.date.placeholder')}
              autoComplete="off"
              spellCheck={false}
              value={endText}
              onFocus={() => {
                focused.current = 'end';
                focusDirty.current = false;
                focusBaseline.current = { bound: 'end', text: endText.trim() };
              }}
              onChange={(event) => {
                const next = event.target.value;
                setEndText(next);
                const baseline = focusBaseline.current?.bound === 'end' ? focusBaseline.current.text : endText.trim();
                focusDirty.current = next.trim() !== baseline;
              }}
              onBlur={() => commitEnd(endText, false)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  if (event.nativeEvent.isComposing) {
                    return;
                  }
                  event.preventDefault();
                  commitEnd(event.currentTarget.value, true);
                }
              }}
            />
            {pickerVisible('end') && endPicker}
          </div>
        )}
        <Button
          size="sm"
          variant="ghost"
          className={styles['more']}
          icon={<ChevronDown size={13} aria-hidden="true" />}
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((current) => !current)}
        >
          {advancedOpen ? nls.t('features.tree.date.less') : nls.t('features.tree.date.more')}
          {!advancedOpen && advancedHasValues(value) && <span className={styles['dot']} aria-hidden="true" />}
        </Button>
      </div>
      {hint !== '' && (
        <p className={styles['hint']} role="status">
          {hint}
        </p>
      )}
      {advancedOpen && (
        <div className={styles['advanced']}>
          <div className={styles['advancedRow']}>
            <Field label={nls.t('features.tree.date.calendar')}>
              <Select
                controlSize="sm"
                aria-label={nls.t('features.tree.date.calendar')}
                value={value.calendar}
                onChange={(event) => set({ calendar: event.target.value })}
              >
                {calendars.map((calendar) => (
                  <option key={calendar} value={calendar}>
                    {calendarLabel(calendar)}
                  </option>
                ))}
              </Select>
            </Field>
            <Checkbox
              label={nls.t('features.tree.date.bce')}
              checked={value.epoch === 'BCE'}
              onChange={(event) => set({ epoch: event.target.checked ? 'BCE' : '' })}
            />
          </div>
          {value.kind !== 'unknown' && (
            <Field label={nls.t('features.tree.field.datePhrase')}>
              <Input
                controlSize="sm"
                className={styles['phrase']}
                aria-label={nls.t('features.tree.field.datePhrase')}
                placeholder={nls.t('features.tree.field.datePhrase')}
                value={value.phrase}
                onChange={(event) => set({ phrase: event.target.value })}
              />
            </Field>
          )}
          {hasEndFields && (
            <div className={styles['advancedRow']}>
              <Field label={nls.t('features.tree.date.endCalendar')}>
                <Select
                  controlSize="sm"
                  aria-label={nls.t('features.tree.date.endCalendar')}
                  value={value.endCalendar}
                  onChange={(event) => set({ endCalendar: event.target.value })}
                >
                  {endCalendars.map((calendar) => (
                    <option key={calendar} value={calendar}>
                      {calendarLabel(calendar)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Checkbox
                label={nls.t('features.tree.date.bce')}
                aria-label={`${nls.t('features.tree.date.bce')} — ${nls.t('features.tree.date.endDate')}`}
                checked={value.endEpoch === 'BCE'}
                onChange={(event) => set({ endEpoch: event.target.checked ? 'BCE' : '' })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
