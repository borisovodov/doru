import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { cx } from '../../lib/cx';
import { Calendar } from '../../atoms/calendar/Calendar';
import { Button } from '../../atoms/button/Button';
import { IconButton } from '../../atoms/icon-button/IconButton';
import styles from './DatePicker.module.css';

function invalidateCloseFlush(): void {
  const window = globalThis.window as { doru?: { invalidateCloseFlush?: () => void } | undefined } | undefined;
  window?.doru?.invalidateCloseFlush?.();
}

export interface DatePickerLabels {
  chooseDate: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  clear: string;
  month: string;
  year: string;
}

export interface DatePickerProps {
  /** The month the calendar opens on when no complete day is selected. */
  visibleMonth: { year: number; month: number };
  /** The selected day, when the draft carries year, month and day. */
  selected?: Date | undefined;
  locale: string;
  labels: DatePickerLabels;
  onSelect: (day: Date) => void;
  onClear: () => void;
  className?: string;
  /** Opens the popover on first render; the gallery uses this for its demo. */
  initialOpen?: boolean;
}

/**
 * A calendar trigger and popover for one date bound. The text input next to
 * it stays the main entry method; the calendar is an auxiliary action that
 * jumps to historical months through the month and year selects.
 */
export function DatePicker({
  visibleMonth,
  selected,
  locale,
  labels,
  onSelect,
  onClear,
  className,
  initialOpen = false,
}: DatePickerProps) {
  const [open, setOpen] = useState(initialOpen);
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

  const choose = (day: Date) => {
    invalidateCloseFlush();
    onSelect(day);
    close();
  };

  const chooseToday = () => {
    invalidateCloseFlush();
    onSelect(new Date());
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
    <div className={cx(styles['root'], className)} ref={rootRef} data-autosave-field="true" onBlur={onRootBlur}>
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
            initialMonth={selected === undefined ? visibleMonth : undefined}
            locale={locale}
            previousMonthLabel={labels.previousMonth}
            nextMonthLabel={labels.nextMonth}
            monthYearSelects={{ monthLabel: labels.month, yearLabel: labels.year }}
            onSelect={choose}
          />
          <div className={styles['footer']}>
            <Button variant="ghost" size="sm" onClick={chooseToday}>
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
