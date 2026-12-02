import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { cx } from '../../lib/cx';
import { invalidateCloseFlush } from '../../lib/datetime';
import { Button } from '../button/Button';
import { Calendar } from '../calendar/Calendar';
import { IconButton } from '../icon-button/IconButton';
import styles from './CalendarPopover.module.css';

export interface CalendarPopoverLabels {
  /** Accessible name of the trigger and of the dialog. */
  chooseDate: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  month: string;
  year: string;
}

export interface CalendarPopoverProps {
  /** The selected day; the visible month follows it on first render. */
  value?: Date | undefined;
  /** The month to show when no day is selected. */
  initialDate?: Date | undefined;
  /** A BCP 47 locale used for the month and weekday names. */
  locale: string;
  labels: CalendarPopoverLabels;
  /** Called with the chosen day (local noon). */
  onSelect: (day: Date) => void;
  minYear?: number | undefined;
  maxYear?: number | undefined;
  /** The trigger size follows the surrounding form control. */
  size?: 'sm' | 'md';
  /** Optional footer clear action; omitted for fields that clear inline. */
  onClear?: (() => void) | undefined;
  clearLabel?: string | undefined;
  /** Controlled open state; omit for the picker to manage it itself. */
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  className?: string;
}

/**
 * The calendar trigger and popover shared by every date field: a month grid
 * with month/year selects for historical navigation, a Today action, and the
 * outside-click, Escape and focus-leave behavior. It does not own the text
 * field; callers keep their own input and value model.
 */
export function CalendarPopover({
  value,
  initialDate,
  locale,
  labels,
  onSelect,
  minYear,
  maxYear,
  size = 'md',
  onClear,
  clearLabel,
  open: controlledOpen,
  onOpenChange,
  className,
}: CalendarPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const closeFromOutside = (next: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(false);
      }
      onOpenChange?.(next);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        closeFromOutside(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeFromOutside(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, controlledOpen, onOpenChange]);

  const select = (day: Date) => {
    invalidateCloseFlush();
    onSelect(day);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const clear = () => {
    if (onClear === undefined) {
      return;
    }
    invalidateCloseFlush();
    onClear();
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    // Keyboard focus moved out of the popover; close without pulling focus
    // back from the field that received it.
    setOpen(false);
  };

  return (
    <div className={cx(styles['root'], className)} ref={rootRef} onBlur={onRootBlur}>
      <IconButton
        ref={triggerRef}
        size={size}
        variant={open ? 'active' : 'ghost'}
        label={labels.chooseDate}
        icon={<CalendarDays size={size === 'sm' ? 14 : 15} aria-hidden="true" />}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div className={styles['popover']} role="dialog" aria-label={labels.chooseDate}>
          <Calendar
            value={value}
            initialDate={initialDate}
            locale={locale}
            previousMonthLabel={labels.previousMonth}
            nextMonthLabel={labels.nextMonth}
            showHeaderSelects
            monthSelectLabel={labels.month}
            yearSelectLabel={labels.year}
            minYear={minYear}
            maxYear={maxYear}
            onSelect={select}
          />
          <div className={styles['footer']}>
            <Button variant="ghost" size="sm" onClick={() => select(new Date())}>
              {labels.today}
            </Button>
            {onClear !== undefined && clearLabel !== undefined && (
              <Button variant="ghost" size="sm" onClick={clear}>
                {clearLabel}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
