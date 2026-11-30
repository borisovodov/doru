import { useState } from 'react';
import type { DateKind } from '@doru/core';
import { nls } from '../../nls';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import type { DateDraft } from '../person/draft';
import styles from './DateEditor.module.css';

/** The calendars the editor can pick; '' is Gregorian. */
const CALENDARS = ['', 'julian', 'french_republican', 'hebrew'] as const;

const MONTH_CODES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

const MONTH_LABELS = MONTH_CODES.map((_, index) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', calendar: 'gregory' }).format(new Date(2000, index, 1)),
);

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

export function DateEditor({
  label,
  value,
  onChange,
  hidePlace = false,
}: {
  label: string;
  value: DateDraft;
  onChange: (value: DateDraft) => void;
  /** Hides the place input — for dates where only the date itself is meaningful (sort dates). */
  hidePlace?: boolean;
}) {
  const set = (patch: Partial<DateDraft>) => onChange({ ...value, ...patch });
  const monthIsNumeric = value.calendar === '' || value.calendar === 'julian';
  const endMonthIsNumeric = value.endCalendar === '' || value.endCalendar === 'julian';
  const customMonth =
    value.month !== '' && !(MONTH_CODES as readonly string[]).includes(value.month) ? value.month : undefined;
  const customEndMonth =
    value.endMonth !== '' && !(MONTH_CODES as readonly string[]).includes(value.endMonth) ? value.endMonth : undefined;
  const hasEnd = value.kind === 'range' || value.kind === 'period';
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

  return (
    <div className={styles['dateEditor']}>
      {label !== '' && <label className={styles['label']}>{label}</label>}
      <div className={styles['row']}>
        <Input
          controlSize="sm"
          type="number"
          aria-label={nls.t('features.tree.date.yearPlaceholder')}
          placeholder={nls.t('features.tree.date.yearPlaceholder')}
          value={value.year}
          onChange={(event) => set({ year: event.target.value })}
        />
        {monthIsNumeric ? (
          <Select
            controlSize="sm"
            aria-label={nls.t('features.tree.date.monthPlaceholder')}
            value={value.month}
            onChange={(event) => set({ month: event.target.value })}
          >
            <option value="">{nls.t('features.tree.date.monthNone')}</option>
            {customMonth !== undefined && <option value={customMonth}>{customMonth}</option>}
            {MONTH_CODES.map((code, index) => (
              <option key={code} value={code}>
                {MONTH_LABELS[index]}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            controlSize="sm"
            aria-label={nls.t('features.tree.date.monthCodePlaceholder')}
            placeholder={nls.t('features.tree.date.monthCodePlaceholder')}
            value={value.month}
            onChange={(event) => set({ month: event.target.value })}
          />
        )}
        <Input
          controlSize="sm"
          type="number"
          aria-label={nls.t('features.tree.date.dayPlaceholder')}
          placeholder={nls.t('features.tree.date.dayPlaceholder')}
          min={1}
          max={31}
          value={value.day}
          onChange={(event) => set({ day: event.target.value })}
        />
        <Select
          controlSize="sm"
          aria-label={nls.t('features.tree.date.kind')}
          value={value.kind}
          onChange={(event) => set({ kind: event.target.value as DateKind })}
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {nls.t(`features.tree.date.${kind}`)}
            </option>
          ))}
        </Select>
        {!hidePlace && (
          <Input
            controlSize="sm"
            aria-label={nls.t('features.tree.field.place')}
            placeholder={nls.t('features.tree.field.place')}
            value={value.place}
            onChange={(event) => set({ place: event.target.value })}
          />
        )}
      </div>
      {hasEnd && (
        <div className={styles['row']}>
          <span className={styles['rangeLabel']}>{nls.t('features.tree.date.end')}</span>
          <Input
            controlSize="sm"
            type="number"
            aria-label={nls.t('features.tree.date.yearPlaceholder')}
            placeholder={nls.t('features.tree.date.yearPlaceholder')}
            value={value.endYear}
            onChange={(event) => set({ endYear: event.target.value })}
          />
          {endMonthIsNumeric ? (
            <Select
              controlSize="sm"
              aria-label={nls.t('features.tree.date.monthPlaceholder')}
              value={value.endMonth}
              onChange={(event) => set({ endMonth: event.target.value })}
            >
              <option value="">{nls.t('features.tree.date.monthNone')}</option>
              {customEndMonth !== undefined && <option value={customEndMonth}>{customEndMonth}</option>}
              {MONTH_CODES.map((code, index) => (
                <option key={code} value={code}>
                  {MONTH_LABELS[index]}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              controlSize="sm"
              aria-label={nls.t('features.tree.date.monthCodePlaceholder')}
              placeholder={nls.t('features.tree.date.monthCodePlaceholder')}
              value={value.endMonth}
              onChange={(event) => set({ endMonth: event.target.value })}
            />
          )}
          <Input
            controlSize="sm"
            type="number"
            aria-label={nls.t('features.tree.date.dayPlaceholder')}
            placeholder={nls.t('features.tree.date.dayPlaceholder')}
            min={1}
            max={31}
            value={value.endDay}
            onChange={(event) => set({ endDay: event.target.value })}
          />
        </div>
      )}
      <div className={styles['row']}>
        <span className={styles['rangeLabel']}>{nls.t('features.tree.date.calendar')}</span>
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
        <Checkbox
          label={nls.t('features.tree.date.bce')}
          checked={value.epoch === 'BCE'}
          onChange={(event) => set({ epoch: event.target.checked ? 'BCE' : '' })}
        />
        {hasEnd && (
          <>
            <span className={styles['rangeLabel']}>{nls.t('features.tree.date.endCalendar')}</span>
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
            <Checkbox
              label={nls.t('features.tree.date.bce')}
              checked={value.endEpoch === 'BCE'}
              onChange={(event) => set({ endEpoch: event.target.checked ? 'BCE' : '' })}
            />
          </>
        )}
      </div>
      <div className={styles['row']}>
        <Input
          controlSize="sm"
          className={styles['textInput']}
          aria-label={nls.t('features.tree.field.datePhrase')}
          placeholder={nls.t('features.tree.field.datePhrase')}
          value={value.phrase}
          onChange={(event) => set({ phrase: event.target.value })}
        />
      </div>
    </div>
  );
}
