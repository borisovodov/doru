import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { Button } from '../../atoms/button/Button';
import { Calendar } from '../../atoms/calendar/Calendar';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { daysInMonth, localDay } from '../../lib/datetime';
import { MONTH_CODES, monthNumber } from './dateText';
import styles from './DatePicker.module.css';

function invalidateCloseFlush(): void {
  const window = globalThis.window as { doru?: { invalidateCloseFlush?: () => void } | undefined } | undefined;
  window?.doru?.invalidateCloseFlush?.();
}

/** The start of the bound the picker edits. */
export interface DatePickerFields {
  year?: number | undefined;
  month?: string | undefined;
  day?: number | undefined;
}

export interface DatePickerLabels {
  /** Accessible name of the calendar trigger and of the dialog. */
  chooseDate: string;
  previousMonth: string;
  nextMonth: string;
  month: string;
  year: string;
  today: string;
  clear: string;
}

/**
 * A calendar button for one date bound. The text input stays the primary
 * input; the popover only offers a quick way to choose a Gregorian day.
 */
export function DatePicker({
  value,
  fallback,
  locale,
  labels,
  onSelect,
  onClear,
}: {
  value: DatePickerFields;
  /** The month/year to show when this bound is empty (the range start). */
  fallback?: DatePickerFields | undefined;
  locale: string;
  labels: DatePickerLabels;
  onSelect: (value: { year: number; month: string; day: number }) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [today] = useState(() => new Date());
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  const month = value.month !== undefined ? monthNumber(value.month) : undefined;
  const selected =
    value.year !== undefined && value.year >= 1 && value.year <= 9999 && month !== undefined && value.day !== undefined
      ? localDay(value.year, month - 1, value.day)
      : undefined;
  const fallbackMonth = monthNumber(fallback?.month ?? '');
  const rawInitialYear = value.year ?? fallback?.year;
  const initialYear = rawInitialYear === undefined ? undefined : Math.min(Math.max(rawInitialYear, 1), 9999);
  // A bound with a year but no month starts in January; the fallback month
  // only applies when the bound itself is empty (the range end case).
  const initialMonth = month ?? (value.year === undefined ? fallbackMonth : undefined) ?? 1;
  const initial =
    initialYear !== undefined
      ? localDay(initialYear, initialMonth - 1, value.day ?? 1)
      : month !== undefined
        ? localDay(today.getFullYear(), month - 1, value.day ?? 1)
        : today;

  const select = (day: Date) => {
    const year = day.getFullYear();
    if (year < 1 || year > 9999) {
      return;
    }
    invalidateCloseFlush();
    onSelect({
      year,
      month: MONTH_CODES[day.getMonth()] ?? '',
      day: day.getDate(),
    });
    close();
  };

  const selectToday = () => {
    const now = new Date();
    const year = now.getFullYear();
    if (year < 1 || year > 9999) {
      return;
    }
    invalidateCloseFlush();
    onSelect({
      year,
      month: MONTH_CODES[now.getMonth()] ?? '',
      day: Math.min(now.getDate(), daysInMonth(year, now.getMonth())),
    });
    close();
  };

  const clear = () => {
    invalidateCloseFlush();
    onClear();
    close();
  };

  const onRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    setOpen(false);
  };

  return (
    <div className={styles['root']} ref={rootRef} onBlur={onRootBlur}>
      <IconButton
        ref={triggerRef}
        size="sm"
        variant={open ? 'active' : 'ghost'}
        label={labels.chooseDate}
        icon={<CalendarDays size={14} aria-hidden="true" />}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      />
      {open && (
        <div className={styles['popover']} role="dialog" aria-label={labels.chooseDate}>
          <Calendar
            value={selected}
            initialDate={initial}
            locale={locale}
            minYear={1}
            maxYear={9999}
            previousMonthLabel={labels.previousMonth}
            nextMonthLabel={labels.nextMonth}
            showHeaderSelects
            monthSelectLabel={labels.month}
            yearSelectLabel={labels.year}
            onSelect={select}
          />
          <div className={styles['footer']}>
            <Button variant="ghost" size="sm" onClick={selectToday}>
              {labels.today}
            </Button>
            <Button variant="ghost" size="sm" onClick={clear}>
              {labels.clear}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
