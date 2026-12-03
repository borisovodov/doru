import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Calendars, Check, ChevronDown } from 'lucide-react';
import { cx } from '../../lib/cx';
import { Button } from '../../atoms/button/Button';
import { Tooltip } from '../../atoms/tooltip/Tooltip';
import styles from './CalendarSystemMenu.module.css';

export interface CalendarSystemOption {
  value: string;
  label: string;
  short: string;
}

/**
 * The adaptive calendar-system trigger: a stacked-calendars icon for Gregorian
 * dates and a compact code chip for every other calendar, plus a radio menu
 * with all available calendars.
 */
export function CalendarSystemMenu({
  value,
  options,
  onChange,
  label,
  menuTitle,
  className,
}: {
  value: string;
  options: readonly CalendarSystemOption[];
  onChange: (value: string) => void;
  /** Accessible name and tooltip, including the current calendar. */
  label: string;
  /** Heading announced by the menu. */
  menuTitle: string;
  className?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const gregorian = value === '';

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const choose = (next: string) => {
    if (next === value) {
      close();
      return;
    }
    onChange(next);
    close();
  };

  const onRootBlur = (event: FocusEvent<HTMLSpanElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }
    setOpen(false);
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
    if (items.length === 0) {
      return;
    }
    const current = items.findIndex((item) => item === document.activeElement);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : event.key === 'ArrowDown'
            ? (current + 1) % items.length
            : (current - 1 + items.length) % items.length;
    event.preventDefault();
    items[next]?.focus();
  };

  // One stable button across Gregorian and non-Gregorian calendars keeps focus
  // on the trigger when the value changes and the icon/text content swaps.
  const trigger = (
    <Tooltip label={label}>
      <Button
        ref={triggerRef}
        size="sm"
        variant={open ? 'secondary' : 'ghost'}
        className={gregorian ? styles['iconTrigger'] : styles['trigger']}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        icon={gregorian ? <Calendars size={14} aria-hidden="true" /> : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        {gregorian ? undefined : (
          <>
            <span className={styles['short']}>{selected?.short ?? ''}</span>
            <ChevronDown size={12} aria-hidden="true" />
          </>
        )}
      </Button>
    </Tooltip>
  );

  return (
    <span ref={rootRef} className={cx(styles['root'], className)} onBlur={onRootBlur}>
      {trigger}
      {open && (
        <div ref={menuRef} className={styles['menu']} role="menu" aria-label={menuTitle} onKeyDown={onMenuKeyDown}>
          <span className={styles['title']}>{menuTitle}</span>
          {options.map((option) => (
            <button
              key={option.value === '' ? 'gregorian' : option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              className={styles['item']}
              onClick={() => choose(option.value)}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
