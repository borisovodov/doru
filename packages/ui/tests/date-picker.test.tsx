import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { DatePicker } from '../src/domain/date/DatePicker';
import { renderUi } from '../../../test/ui/harness';

const labels = {
  chooseDate: 'Choose date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'Today',
  clear: 'Clear',
  month: 'Month',
  year: 'Year',
};

describe('DatePicker', () => {
  it('jumps to a historical year through the select and picks a day', () => {
    const onSelect = vi.fn();
    renderUi(
      <DatePicker
        visibleMonth={{ year: 2026, month: 10 }}
        selected={new Date(2026, 10, 22)}
        locale="en"
        labels={labels}
        onSelect={onSelect}
        onClear={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.getByRole('dialog', { name: labels.chooseDate })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: labels.year }), { target: { value: '1850' } });
    fireEvent.change(screen.getByRole('combobox', { name: labels.month }), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /January 15, 1850/ }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    const selected = onSelect.mock.calls[0]?.[0] as Date;
    expect(selected.getFullYear()).toBe(1850);
    expect(selected.getMonth()).toBe(0);
    expect(selected.getDate()).toBe(15);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens an empty date on the current month and reports today', () => {
    const onSelect = vi.fn();
    renderUi(
      <DatePicker
        visibleMonth={{ year: 2026, month: 10 }}
        selected={undefined}
        locale="en"
        labels={labels}
        onSelect={onSelect}
        onClear={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.getByRole('combobox', { name: labels.year })).toHaveValue('2026');
    expect(screen.getByRole('combobox', { name: labels.month })).toHaveValue('10');

    fireEvent.click(screen.getByRole('button', { name: labels.today }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('clears the bound and closes the popover', () => {
    const onClear = vi.fn();
    renderUi(
      <DatePicker
        visibleMonth={{ year: 2026, month: 10 }}
        selected={new Date(2026, 10, 22)}
        locale="en"
        labels={labels}
        onSelect={vi.fn()}
        onClear={onClear}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    fireEvent.click(screen.getByRole('button', { name: labels.clear }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: labels.chooseDate })).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', () => {
    renderUi(
      <DatePicker
        visibleMonth={{ year: 2026, month: 10 }}
        selected={new Date(2026, 10, 22)}
        locale="en"
        labels={labels}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    const trigger = screen.getByRole('button', { name: labels.chooseDate });
    fireEvent.click(trigger);
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes when the pointer goes outside', () => {
    renderUi(
      <DatePicker
        visibleMonth={{ year: 2026, month: 10 }}
        selected={new Date(2026, 10, 22)}
        locale="en"
        labels={labels}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps navigation inside years 1-9999', () => {
    renderUi(
      <DatePicker
        visibleMonth={{ year: 9999, month: 11 }}
        selected={new Date(9999, 11, 31)}
        locale="en"
        labels={labels}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: labels.chooseDate }));
    fireEvent.click(screen.getByRole('button', { name: labels.nextMonth }));

    expect(screen.getByRole('combobox', { name: labels.year })).toHaveValue('9999');
    expect(screen.getByRole('combobox', { name: labels.month })).toHaveValue('11');
    expect(screen.getByRole('button', { name: /January 1, 10000/ })).toBeDisabled();
  });
});
