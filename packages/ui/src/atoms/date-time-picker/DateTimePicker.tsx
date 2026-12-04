import { useRef, useState } from 'react';
import { cx } from '../../lib/cx';
import { inputToTimestamp, replaceInputDay } from '../../lib/datetime';
import { CalendarPopover, type CalendarPopoverLabels } from '../calendar-popover/CalendarPopover';
import { ClearButton } from '../clear-button/ClearButton';
import { Input } from '../form/Input';
import styles from './DateTimePicker.module.css';

export interface DateTimePickerLabels extends CalendarPopoverLabels {
  /** Accessible name of the inline clear action. */
  clear: string;
}

export interface DateTimePickerProps {
  /** A local `datetime-local` value; an empty string means "not set". */
  value: string;
  onChange: (value: string) => void;
  /** A BCP 47 locale used for the calendar. */
  locale: string;
  labels: DateTimePickerLabels;
  /**
   * Whether an empty value is allowed. Nullable fields show the inline clear
   * action when filled; a required field hides it and leaves validation to
   * the host form.
   */
  nullable?: boolean;
  id?: string;
  invalid?: boolean;
  /** Called when focus leaves the whole date field, not just the manual input. */
  onBlur?: (() => void) | undefined;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  className?: string;
}

/**
 * A `datetime-local` input with the shared calendar popover. The calendar
 * chooses the day and keeps the time already typed in the input (09:00 for
 * an empty field); the input stays the source of truth for manual entry.
 */
export function DateTimePicker({
  value,
  onChange,
  locale,
  labels,
  nullable = true,
  id,
  invalid = false,
  onBlur,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const instant = inputToTimestamp(value);
  const selectedDay = instant !== undefined ? new Date(instant) : undefined;

  return (
    <div
      className={cx(styles['root'], className)}
      data-autosave-field="true"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) {
          return;
        }
        onBlur?.();
      }}
    >
      <Input
        ref={inputRef}
        id={id}
        className={styles['input']}
        type="datetime-local"
        value={value}
        invalid={invalid || ariaInvalid === true}
        aria-describedby={describedBy}
        aria-required={ariaRequired}
        onChange={(event) => {
          onChange(event.target.value);
          // Manual entry can move the date to another month; close the
          // calendar instead of leaving it on a stale month.
          if (open) {
            setOpen(false);
          }
        }}
      />
      <CalendarPopover
        open={open}
        onOpenChange={setOpen}
        value={selectedDay}
        locale={locale}
        labels={labels}
        size="md"
        onSelect={(day) => onChange(replaceInputDay(value, day))}
      />
      {nullable && value !== '' && (
        <ClearButton
          size="md"
          label={labels.clear}
          focusRef={inputRef}
          onClear={() => {
            onChange('');
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
