import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { Calendar } from '../src/atoms/calendar/Calendar';
import { DateTimePicker } from '../src/atoms/date-time-picker/DateTimePicker';
import { localDay } from '../src/lib/datetime';
import { renderUi } from '../../../test/ui/harness';

const labels = {
  chooseDate: 'Choose date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'Today',
  month: 'Month',
  year: 'Year',
  clear: 'Clear',
};

afterEach(() => {
  vi.useRealTimers();
});

describe('Calendar', () => {
  it('shows the selected month and selects a day', () => {
    const onSelect = vi.fn();
    renderUi(
      <Calendar
        value={new Date(2026, 10, 22)}
        locale="en"
        previousMonthLabel={labels.previousMonth}
        nextMonthLabel={labels.nextMonth}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('November 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /November 10, 2026/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    const selected = onSelect.mock.calls[0]?.[0];
    if (selected === undefined) {
      throw new Error('the calendar did not report a day');
    }
    expect(selected.getDate()).toBe(10);
  });

  it('switches months and moves the roving focus with the keyboard', () => {
    const onSelect = vi.fn();
    renderUi(
      <Calendar
        value={new Date(2026, 10, 22)}
        locale="en"
        previousMonthLabel={labels.previousMonth}
        nextMonthLabel={labels.nextMonth}
        onSelect={onSelect}
      />,
    );

    const selectedDay = screen.getByRole('button', { name: /November 22, 2026/ });
    expect(selectedDay).toHaveFocus();

    fireEvent.keyDown(selectedDay, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /November 23, 2026/ })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('button', { name: /November 23, 2026/ }), { key: 'ArrowDown' });
    expect(screen.getByRole('button', { name: /November 30, 2026/ })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: labels.nextMonth }));
    expect(screen.getByText('December 2026')).toBeInTheDocument();
  });

  it('keeps the roving focus inside the visible month after an adjacent-day focus', () => {
    renderUi(
      <Calendar
        value={new Date(2026, 1, 1)}
        locale="en"
        previousMonthLabel={labels.previousMonth}
        nextMonthLabel={labels.nextMonth}
        onSelect={vi.fn()}
      />,
    );

    const marchDay = screen.getByRole('button', { name: /March 8, 2026/ });
    fireEvent.focus(marchDay);
    fireEvent.click(screen.getByRole('button', { name: labels.nextMonth }));

    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /March 8, 2026/ })).toHaveAttribute('tabindex', '0');
  });

  it('keeps an in-range day keyboard-focusable when the value is out of range', () => {
    renderUi(
      <Calendar
        value={localDay(0, 11, 31)}
        locale="en"
        previousMonthLabel={labels.previousMonth}
        nextMonthLabel={labels.nextMonth}
        minYear={1}
        maxYear={9999}
        onSelect={vi.fn()}
      />,
    );

    const grid = screen.getByRole('table', { name: 'January 1' });
    const focusable = within(grid)
      .getAllByRole('button')
      .find((button) => button.tabIndex === 0);
    if (focusable === undefined) {
      throw new Error('no keyboard-focusable day in the grid');
    }
    expect(focusable).toBeEnabled();
    expect(focusable).toHaveAttribute('tabindex', '0');
    expect(focusable).toHaveFocus();
  });

  it('keeps navigation and selection inside the configured year bounds', () => {
    const onSelect = vi.fn();
    renderUi(
      <Calendar
        value={localDay(1, 0, 1)}
        locale="en"
        previousMonthLabel={labels.previousMonth}
        nextMonthLabel={labels.nextMonth}
        minYear={1}
        maxYear={9999}
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.previousMonth }));
    expect(screen.getByText('January 1')).toBeInTheDocument();

    const december = screen
      .getAllByRole('button')
      .find((button) => button.getAttribute('aria-label')?.includes('December 31'));
    if (december === undefined) {
      throw new Error('the previous-year day is missing from the grid');
    }
    expect(december).toBeDisabled();
    fireEvent.click(december);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('DateTimePicker', () => {
  it('picks a day from the calendar and keeps the time', () => {
    const onChange = vi.fn();
    renderUi(<DateTimePicker value="2026-11-22T18:30" onChange={onChange} locale="en" labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.getByRole('dialog', { name: labels.chooseDate })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /November 10, 2026/ }));
    expect(onChange).toHaveBeenCalledWith('2026-11-10T18:30');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offers month and year navigation without a clear action in the calendar footer', () => {
    renderUi(<DateTimePicker value="2026-11-22T18:30" onChange={() => undefined} locale="en" labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    const dialog = screen.getByRole('dialog', { name: labels.chooseDate });
    expect(within(dialog).getByRole('combobox', { name: labels.month })).toHaveValue('10');
    expect(within(dialog).getByRole('combobox', { name: labels.year })).toHaveValue('2026');
    expect(within(dialog).queryByRole('button', { name: labels.clear })).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByRole('combobox', { name: labels.year }), { target: { value: '1900' } });
    expect(within(dialog).getByRole('table', { name: 'November 1900' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: labels.clear })).toBeInTheDocument();
  });

  it('defaults an empty field to 09:00 and hides clear', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 22, 12, 0));
    const onChange = vi.fn();
    renderUi(<DateTimePicker value="" onChange={onChange} locale="en" labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.queryByRole('button', { name: labels.clear })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /November 10, 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith('2026-11-10T09:00');
  });

  it('invalidates the close permission when the calendar changes a value', () => {
    const invalidateCloseFlush = vi.fn();
    (window as unknown as { doru: { invalidateCloseFlush: () => void } }).doru = { invalidateCloseFlush };
    renderUi(<DateTimePicker value="2026-11-22T18:30" onChange={() => undefined} locale="en" labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    fireEvent.click(screen.getByRole('button', { name: /November 10, 2026/ }));
    expect(invalidateCloseFlush).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: labels.clear }));
    expect(invalidateCloseFlush).toHaveBeenCalledTimes(2);
    delete (window as unknown as { doru?: unknown }).doru;
  });

  it('closes the calendar when manual entry changes the date', () => {
    const { container } = renderUi(
      <DateTimePicker value="2026-11-22T18:30" onChange={() => undefined} locale="en" labels={labels} />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.getByRole('dialog', { name: labels.chooseDate })).toBeInTheDocument();

    const input = container.querySelector('input[type="datetime-local"]');
    if (input === null) {
      throw new Error('the picker input is missing');
    }
    fireEvent.change(input, { target: { value: '2026-12-03T18:30' } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('forwards aria-required to the picker input', () => {
    const { container } = renderUi(
      <DateTimePicker value="" onChange={() => undefined} locale="en" labels={labels} aria-required />,
    );

    expect(container.querySelector('input[type="datetime-local"]')).toHaveAttribute('aria-required', 'true');
  });

  it('reports blur only when focus leaves the whole date field', () => {
    const onBlur = vi.fn();
    renderUi(
      <DateTimePicker
        value="2026-11-22T18:30"
        onChange={() => undefined}
        locale="en"
        labels={labels}
        onBlur={onBlur}
      />,
    );
    const input = screen.getByDisplayValue('2026-11-22T18:30');
    const trigger = screen.getByRole('button', { name: labels.chooseDate });

    fireEvent.blur(input, { relatedTarget: trigger });
    expect(onBlur).not.toHaveBeenCalled();

    fireEvent.blur(trigger, { relatedTarget: document.body });
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape and returns focus to the trigger', () => {
    renderUi(<DateTimePicker value="2026-11-22T18:30" onChange={() => undefined} locale="en" labels={labels} />);

    const trigger = screen.getByRole('button', { name: labels.chooseDate });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: labels.chooseDate })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('clears a set value with one click on the inline clear button', () => {
    const onChange = vi.fn();
    renderUi(<DateTimePicker value="2026-11-22T18:30" onChange={onChange} locale="en" labels={labels} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: labels.clear }));
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('returns focus to the input after a keyboard clear', () => {
    const onChange = vi.fn();
    const { container } = renderUi(
      <DateTimePicker value="2026-11-22T18:30" onChange={onChange} locale="en" labels={labels} />,
    );
    const clear = screen.getByRole('button', { name: labels.clear });
    clear.focus();
    expect(clear).toHaveFocus();

    fireEvent.click(clear);
    expect(onChange).toHaveBeenCalledWith('');

    const input = container.querySelector('input[type="datetime-local"]');
    if (input === null) {
      throw new Error('the picker input is missing');
    }
    expect(input).toHaveFocus();
  });

  it('hides the clear button when there is nothing to clear', () => {
    renderUi(<DateTimePicker value="" onChange={() => undefined} locale="en" labels={labels} />);
    expect(screen.queryByRole('button', { name: labels.clear })).not.toBeInTheDocument();
  });

  it('hides the clear action for a required field', () => {
    renderUi(
      <DateTimePicker
        value="2026-11-22T09:00"
        onChange={() => undefined}
        locale="en"
        labels={labels}
        nullable={false}
      />,
    );
    expect(screen.queryByRole('button', { name: labels.clear })).not.toBeInTheDocument();
  });
});
