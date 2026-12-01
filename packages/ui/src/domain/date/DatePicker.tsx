import { useState } from 'react';
import { CalendarPopover, type CalendarPopoverLabels } from '../../atoms/calendar-popover/CalendarPopover';
import { localDay } from '../../lib/datetime';
import { MONTH_CODES, monthNumber } from './dateText';

/** The start of the bound the picker edits. */
export interface DatePickerFields {
  year?: number | undefined;
  month?: string | undefined;
  day?: number | undefined;
}

export type DatePickerLabels = CalendarPopoverLabels;

/**
 * A calendar trigger for one GEDCOM date bound. The text input stays the
 * primary input; this adapter maps the year/month/day components to the
 * shared calendar popover and back.
 */
export function DatePicker({
  value,
  fallback,
  locale,
  labels,
  onSelect,
  onClear,
  clearLabel,
}: {
  value: DatePickerFields;
  /** The month/year to show when this bound is empty (the range start). */
  fallback?: DatePickerFields | undefined;
  locale: string;
  labels: DatePickerLabels;
  onSelect: (value: { year: number; month: string; day: number }) => void;
  /** Optional clear action rendered in the calendar footer. */
  onClear?: (() => void) | undefined;
  clearLabel?: string | undefined;
}) {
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
  const [today] = useState(() => new Date());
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
    onSelect({
      year,
      month: MONTH_CODES[day.getMonth()] ?? '',
      day: day.getDate(),
    });
  };

  return (
    <CalendarPopover
      value={selected}
      initialDate={initial}
      locale={locale}
      labels={labels}
      minYear={1}
      maxYear={9999}
      size="sm"
      onClear={onClear}
      clearLabel={clearLabel}
      onSelect={select}
    />
  );
}
