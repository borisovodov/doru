import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  addLocalDays,
  addLocalMonths,
  daysInMonth,
  localDay,
  localDayKey,
  monthGrid,
  sameLocalDay,
  weekdayNames,
} from '@doru/date-text';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../../lib/cx';
import { systemFirstDayOfWeek } from '../../lib/datetime';
import { Select } from '../form/Select';
import { IconButton } from '../icon-button/IconButton';
import styles from './Calendar.module.css';

export interface CalendarProps {
  /** The selected day; the visible month follows it on first render. */
  value?: Date | undefined;
  /**
   * The day whose month is shown when no day is selected. It does not mark
   * the day as selected or announce it with `aria-pressed`.
   */
  initialDate?: Date | undefined;
  /**
   * A BCP 47 locale used for the month and weekday names. The first day of
   * the week follows the operating system's regional settings.
   */
  locale: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  /**
   * Replaces the month title with month and year selects. Historical dates
   * reach medieval years quickly instead of paging through centuries.
   */
  showHeaderSelects?: boolean;
  monthSelectLabel?: string | undefined;
  yearSelectLabel?: string | undefined;
  /** Called with the chosen day (local noon). */
  onSelect: (day: Date) => void;
  /** The lowest selectable year; days outside it are not navigable or selectable. */
  minYear?: number | undefined;
  /** The highest selectable year; days outside it are not navigable or selectable. */
  maxYear?: number | undefined;
  className?: string;
}

/** Moves a day into the configured year bounds for the initial view. */
function clampToYearRange(day: Date, minYear?: number, maxYear?: number): Date {
  const year = day.getFullYear();
  if (minYear !== undefined && year < minYear) {
    return localDay(minYear, 0, 1);
  }
  if (maxYear !== undefined && year > maxYear) {
    return localDay(maxYear, 11, 31);
  }
  return day;
}

/**
 * A month calendar with a roving keyboard focus: arrows move by day or week,
 * Home/End by week, PageUp/PageDown by month, Enter/Space selects. Every day
 * button carries its full localized date as the accessible name.
 */
export function Calendar({
  value,
  initialDate,
  locale,
  previousMonthLabel,
  nextMonthLabel,
  showHeaderSelects = false,
  monthSelectLabel,
  yearSelectLabel,
  onSelect,
  minYear,
  maxYear,
  className,
}: CalendarProps) {
  const [visible, setVisible] = useState(() => {
    const initial = clampToYearRange(value ?? initialDate ?? new Date(), minYear, maxYear);
    return { year: initial.getFullYear(), month: initial.getMonth() };
  });
  const [focusedDay, setFocusedDay] = useState<Date>(() =>
    clampToYearRange(value ?? initialDate ?? new Date(), minYear, maxYear),
  );
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusRequested = useRef(false);
  const initialFocusDone = useRef(false);

  const firstDay = useMemo(() => systemFirstDayOfWeek(locale), [locale]);
  const weekdays = useMemo(() => weekdayNames(locale, firstDay), [locale, firstDay]);
  const days = useMemo(() => monthGrid(visible.year, visible.month, firstDay), [visible, firstDay]);
  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
        localDay(visible.year, visible.month, 1),
      ),
    [locale, visible],
  );
  const fullDayLabel = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }), [locale]);
  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, month) =>
        new Intl.DateTimeFormat(locale, { month: 'long' }).format(localDay(2020, month, 1)),
      ),
    [locale],
  );
  const yearGroups = useMemo(() => {
    const groups: Array<{ label: string; years: number[] }> = [];
    for (let start = 1; start <= 9999; start += 100) {
      const end = Math.min(start + 99, 9999);
      groups.push({
        label: `${start}\u2013${end}`,
        years: Array.from({ length: end - start + 1 }, (_, index) => start + index),
      });
    }
    return groups;
  }, []);
  const [today] = useState(() => new Date());
  const focusedKey = localDayKey(focusedDay);
  const inYearRange = (day: Date): boolean => {
    const year = day.getFullYear();
    return (minYear === undefined || year >= minYear) && (maxYear === undefined || year <= maxYear);
  };
  const focusableDay = inYearRange(focusedDay) ? focusedDay : days.find((day) => inYearRange(day));
  const focusableKey = focusableDay !== undefined ? localDayKey(focusableDay) : focusedKey;
  const focusDate = focusableDay ?? focusedDay;

  useEffect(() => {
    if (initialFocusDone.current) {
      return;
    }
    initialFocusDone.current = true;
    cellRefs.current.get(focusableKey)?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (!focusRequested.current) {
      return;
    }
    focusRequested.current = false;
    cellRefs.current.get(focusableKey)?.focus({ preventScroll: true });
  }, [focusableKey, visible]);

  const moveFocus = (day: Date) => {
    if (!inYearRange(day)) {
      return;
    }
    focusRequested.current = true;
    setFocusedDay(day);
    setVisible({ year: day.getFullYear(), month: day.getMonth() });
  };

  const changeMonth = (amount: number) => {
    const next = addLocalMonths(localDay(visible.year, visible.month, 1), amount);
    if (!inYearRange(next)) {
      return;
    }
    setVisible({ year: next.getFullYear(), month: next.getMonth() });
    setFocusedDay(
      localDay(
        next.getFullYear(),
        next.getMonth(),
        Math.min(focusDate.getDate(), daysInMonth(next.getFullYear(), next.getMonth())),
      ),
    );
  };

  const changeVisibleMonth = (month: number) => {
    const nextYear = visible.year;
    if (!inYearRange(localDay(nextYear, month, 1))) {
      return;
    }
    const day = Math.min(focusDate.getDate(), daysInMonth(nextYear, month));
    setVisible({ year: nextYear, month });
    setFocusedDay(localDay(nextYear, month, day));
  };

  const changeYear = (year: number) => {
    if (minYear !== undefined && year < minYear) {
      return;
    }
    if (maxYear !== undefined && year > maxYear) {
      return;
    }
    const nextYear = Math.min(Math.max(year, 1), 9999);
    if (!inYearRange(localDay(nextYear, visible.month, 1))) {
      return;
    }
    const day = Math.min(focusDate.getDate(), daysInMonth(nextYear, visible.month));
    setVisible({ year: nextYear, month: visible.month });
    setFocusedDay(localDay(nextYear, visible.month, day));
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    let next: Date | undefined;
    switch (event.key) {
      case 'ArrowLeft':
        next = addLocalDays(focusDate, -1);
        break;
      case 'ArrowRight':
        next = addLocalDays(focusDate, 1);
        break;
      case 'ArrowUp':
        next = addLocalDays(focusDate, -7);
        break;
      case 'ArrowDown':
        next = addLocalDays(focusDate, 7);
        break;
      case 'Home': {
        const offset = (focusDate.getDay() - (firstDay % 7) + 7) % 7;
        next = addLocalDays(focusDate, -offset);
        break;
      }
      case 'End': {
        const offset = (focusDate.getDay() - (firstDay % 7) + 7) % 7;
        next = addLocalDays(focusDate, 6 - offset);
        break;
      }
      case 'PageUp':
        next = addLocalMonths(focusDate, -1);
        break;
      case 'PageDown':
        next = addLocalMonths(focusDate, 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    moveFocus(next);
  };

  return (
    <div className={cx(styles['calendar'], className)}>
      <div className={styles['header']}>
        <IconButton
          size="sm"
          label={previousMonthLabel}
          icon={<ChevronLeft size={14} aria-hidden="true" />}
          onClick={() => changeMonth(-1)}
        />
        {showHeaderSelects ? (
          <>
            <Select
              controlSize="sm"
              className={styles['monthSelect']}
              aria-label={monthSelectLabel ?? previousMonthLabel}
              value={String(visible.month)}
              onChange={(event) => changeVisibleMonth(Number(event.target.value))}
            >
              {monthOptions.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </Select>
            <Select
              controlSize="sm"
              className={styles['yearSelect']}
              aria-label={yearSelectLabel ?? nextMonthLabel}
              value={String(Math.min(Math.max(visible.year, 1), 9999))}
              onChange={(event) => changeYear(Number(event.target.value))}
            >
              {yearGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </>
        ) : (
          <div className={styles['month']} aria-live="polite">
            {monthLabel}
          </div>
        )}
        <IconButton
          size="sm"
          label={nextMonthLabel}
          icon={<ChevronRight size={14} aria-hidden="true" />}
          onClick={() => changeMonth(1)}
        />
      </div>
      <table className={styles['grid']} aria-label={monthLabel} onKeyDown={onGridKeyDown}>
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday} scope="col" className={styles['weekday']}>
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3, 4, 5].map((week) => (
            <tr key={week}>
              {days.slice(week * 7, week * 7 + 7).map((day) => {
                const key = localDayKey(day);
                const selected = value !== undefined && sameLocalDay(day, value);
                const isToday = sameLocalDay(day, today);
                const outside = day.getMonth() !== visible.month;
                return (
                  <td key={key}>
                    <button
                      ref={(node) => {
                        if (node) {
                          cellRefs.current.set(key, node);
                        } else {
                          cellRefs.current.delete(key);
                        }
                      }}
                      type="button"
                      className={cx(
                        styles['day'],
                        outside && styles['outside'],
                        selected && styles['selected'],
                        isToday && styles['today'],
                      )}
                      tabIndex={key === focusableKey ? 0 : -1}
                      disabled={!inYearRange(day)}
                      aria-label={fullDayLabel.format(day)}
                      aria-pressed={selected}
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => {
                        if (inYearRange(day)) {
                          onSelect(day);
                        }
                      }}
                      onFocus={() => setFocusedDay(day)}
                    >
                      {day.getDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
