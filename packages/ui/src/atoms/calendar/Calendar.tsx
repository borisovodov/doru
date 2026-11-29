import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../../lib/cx';
import {
  addLocalDays,
  addLocalMonths,
  daysInMonth,
  localDay,
  localDayKey,
  monthGrid,
  sameLocalDay,
  systemFirstDayOfWeek,
  weekdayNames,
} from '../../lib/datetime';
import { IconButton } from '../icon-button/IconButton';
import { Select } from '../form/Select';
import styles from './Calendar.module.css';

const YEAR_GROUPS = buildYearGroups();
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

function inYearRange(year: number): boolean {
  return year >= MIN_YEAR && year <= MAX_YEAR;
}

function buildYearGroups(): Array<{ label: string; years: number[] }> {
  const groups: Array<{ label: string; years: number[] }> = [];
  for (let start = 1; start <= 9999; start += 100) {
    const end = Math.min(start + 99, 9999);
    const years = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    groups.push({ label: `${start}–${end}`, years });
  }
  return groups;
}

export interface CalendarProps {
  /** The selected day; the visible month follows it on first render. */
  value?: Date | undefined;
  /** The month to show when no day is selected (year-only and empty dates). */
  initialMonth?: { year: number; month: number } | undefined;
  /**
   * A BCP 47 locale used for the month and weekday names. The first day of
   * the week follows the operating system's regional settings.
   */
  locale: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  /** Replaces the month caption with month and year selects for quick jumps. */
  monthYearSelects?: { monthLabel: string; yearLabel: string } | undefined;
  /** Called with the chosen day (local noon). */
  onSelect: (day: Date) => void;
  className?: string;
}

/**
 * A month calendar with a roving keyboard focus: arrows move by day or week,
 * Home/End by week, PageUp/PageDown by month, Enter/Space selects. Every day
 * button carries its full localized date as the accessible name.
 */
export function Calendar({
  value,
  initialMonth,
  locale,
  previousMonthLabel,
  nextMonthLabel,
  monthYearSelects,
  onSelect,
  className,
}: CalendarProps) {
  const [visible, setVisible] = useState(() => {
    const initial =
      value ?? (initialMonth !== undefined ? localDay(initialMonth.year, initialMonth.month, 1) : new Date());
    return { year: initial.getFullYear(), month: initial.getMonth() };
  });
  const [focusedDay, setFocusedDay] = useState<Date>(
    () => value ?? (initialMonth !== undefined ? localDay(initialMonth.year, initialMonth.month, 1) : new Date()),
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
  const monthNames = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) =>
        new Intl.DateTimeFormat(locale, { month: 'long' }).format(localDay(2020, index, 1)),
      ),
    [locale],
  );
  const fullDayLabel = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }), [locale]);
  const [today] = useState(() => new Date());
  const focusedKey = localDayKey(focusedDay);

  useEffect(() => {
    if (initialFocusDone.current) {
      return;
    }
    initialFocusDone.current = true;
    cellRefs.current.get(focusedKey)?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (!focusRequested.current) {
      return;
    }
    focusRequested.current = false;
    cellRefs.current.get(focusedKey)?.focus({ preventScroll: true });
  }, [focusedKey, visible]);

  const moveFocus = (day: Date) => {
    if (!inYearRange(day.getFullYear())) {
      return;
    }
    focusRequested.current = true;
    setFocusedDay(day);
    setVisible({ year: day.getFullYear(), month: day.getMonth() });
  };

  const changeMonth = (amount: number) => {
    const next = addLocalMonths(localDay(visible.year, visible.month, 1), amount);
    if (!inYearRange(next.getFullYear())) {
      return;
    }
    showMonth(next.getFullYear(), next.getMonth(), focusedDay);
  };

  const showMonth = (year: number, month: number, anchor = value ?? focusedDay) => {
    setVisible({ year, month });
    setFocusedDay(localDay(year, month, Math.min(anchor.getDate(), daysInMonth(year, month))));
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    let next: Date | undefined;
    switch (event.key) {
      case 'ArrowLeft':
        next = addLocalDays(focusedDay, -1);
        break;
      case 'ArrowRight':
        next = addLocalDays(focusedDay, 1);
        break;
      case 'ArrowUp':
        next = addLocalDays(focusedDay, -7);
        break;
      case 'ArrowDown':
        next = addLocalDays(focusedDay, 7);
        break;
      case 'Home': {
        const offset = (focusedDay.getDay() - (firstDay % 7) + 7) % 7;
        next = addLocalDays(focusedDay, -offset);
        break;
      }
      case 'End': {
        const offset = (focusedDay.getDay() - (firstDay % 7) + 7) % 7;
        next = addLocalDays(focusedDay, 6 - offset);
        break;
      }
      case 'PageUp':
        next = addLocalMonths(focusedDay, -1);
        break;
      case 'PageDown':
        next = addLocalMonths(focusedDay, 1);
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
        {monthYearSelects === undefined ? (
          <div className={styles['month']} aria-live="polite">
            {monthLabel}
          </div>
        ) : (
          <div className={styles['selects']}>
            <Select
              controlSize="sm"
              aria-label={monthYearSelects.monthLabel}
              value={visible.month}
              onChange={(event) => showMonth(visible.year, Number(event.target.value))}
            >
              {monthNames.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </Select>
            <Select
              controlSize="sm"
              className={styles['yearSelect']}
              aria-label={monthYearSelects.yearLabel}
              value={visible.year}
              onChange={(event) => showMonth(Number(event.target.value), visible.month)}
            >
              {YEAR_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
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
                const outOfRange = !inYearRange(day.getFullYear());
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
                      tabIndex={key === focusedKey ? 0 : -1}
                      disabled={outOfRange}
                      aria-label={fullDayLabel.format(day)}
                      aria-pressed={selected}
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => {
                        if (!outOfRange) {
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
