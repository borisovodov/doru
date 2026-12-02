import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { setSystemLocale } from '@doru/platform';
import { DateEditor, emptyDate } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const kindLabel = nls.t('features.tree.date.kind');
const endDateLabel = nls.t('features.tree.date.endDate');
const calendarLabel = nls.t('features.tree.date.calendar');
const gregorianLabel = nls.t('features.tree.date.calendar.gregorian');
const julianLabel = nls.t('features.tree.date.calendar.julian');
const andWord = nls.t('features.tree.date.and');
const fromWord = nls.t('features.tree.date.from');
const toWord = nls.t('features.tree.date.to');
const chooseDateLabel = nls.t('ui.date.chooseDate');
const clearDateLabel = nls.t('ui.date.clear');
const monthSelectLabel = nls.t('ui.date.month');
const yearSelectLabel = nls.t('ui.date.year');

afterEach(() => {
  setSystemLocale(undefined);
});

describe('DateEditor', () => {
  it('always shows the text field and the type select, and no place field', () => {
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);

    expect(screen.getByLabelText('Birth')).toHaveValue('');
    expect(screen.getByLabelText('Birth').closest('[data-autosave-field]')).not.toBeNull();
    expect(screen.getByLabelText(kindLabel)).toHaveValue('exact');
    expect(screen.queryByLabelText(nls.t('features.tree.field.place'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(endDateLabel)).not.toBeInTheDocument();
  });

  it('orders the date type options by usage frequency', () => {
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);

    const options = within(screen.getByLabelText(kindLabel)).getAllByRole('option');
    expect(options.map((option) => option.getAttribute('value'))).toEqual([
      'exact',
      'about',
      'before',
      'after',
      'range',
      'period',
      'estimated',
      'calculated',
    ]);
  });

  it('commits a year and a full date from the text field', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    fireEvent.change(input, { target: { value: '1900' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1900', kind: 'exact' }));

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Birth'), { target: { value: '05/12/1900' } });
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '1900', month: 'MAY', day: '12', kind: 'exact' }),
    );
  });

  it('rejects unparsed text and keeps the structured value', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    fireEvent.change(input, { target: { value: 'after the fire' } });
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(nls.t('features.tree.date.invalidDate'))).toBeInTheDocument();
    expect(screen.getByLabelText('Birth')).toHaveValue('1900');
  });

  it('shows the end field for range and period and keeps the hidden end when the type changes', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'period' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'period' }));

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'period' }} onChange={onChange} />);
    expect(screen.getByLabelText(endDateLabel)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(endDateLabel), { target: { value: '1900' } });
    fireEvent.blur(screen.getByLabelText(endDateLabel));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ endYear: '1900' }));

    rerender(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'period', endYear: '1900' }} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'exact' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'exact', endYear: '1900' }));
  });

  it('shows the relation words for range and period only', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'range', year: '1890', endYear: '1891' }}
        onChange={onChange}
      />,
    );

    expect(screen.getByText(andWord)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText(fromWord)).not.toBeInTheDocument();
    expect(screen.queryByText(toWord)).not.toBeInTheDocument();

    rerender(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'period', year: '1890', endYear: '1891' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByText(fromWord)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(toWord)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText(andWord)).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'exact', year: '1890' }} onChange={onChange} />);
    expect(screen.queryByText(andWord)).not.toBeInTheDocument();
    expect(screen.queryByText(fromWord)).not.toBeInTheDocument();
    expect(screen.queryByText(toWord)).not.toBeInTheDocument();
  });

  it('never rewrites the entered components when the type is changed by hand', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1850', month: 'MAY', day: '3' }} onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'about' } });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'about', year: '1850', month: 'MAY', day: '3' }),
    );
  });

  it('does not rewrite an unchanged date on blur', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), year: '1900', month: '_SPR', day: '12' }}
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText('Birth')).toHaveValue('12 _SPR 1900');
    fireEvent.focus(screen.getByLabelText('Birth'));
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).not.toHaveBeenCalled();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', day: '12' }} onChange={onChange} />);
    expect(screen.getByLabelText('Birth')).toHaveValue('12/1900');
    fireEvent.focus(screen.getByLabelText('Birth'));
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).not.toHaveBeenCalled();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), month: 'MAY' }} onChange={onChange} />);
    expect(screen.getByLabelText('Birth')).toHaveValue('MAY');
    fireEvent.focus(screen.getByLabelText('Birth'));
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).not.toHaveBeenCalled();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), day: '12' }} onChange={onChange} />);
    expect(screen.getByLabelText('Birth')).toHaveValue('12');
    fireEvent.focus(screen.getByLabelText('Birth'));
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps a month-only date when its month code changes', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), month: 'MAY' }} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Birth'), { target: { value: 'JUN' } });
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '', month: 'JUN', day: '' }));
  });

  it('adopts a refreshed value when an untouched field blurs', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />,
    );

    const input = screen.getByLabelText('Birth');
    input.focus();
    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1901' }} onChange={onChange} />);
    expect(input).toHaveValue('1901');

    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Birth')).toHaveValue('1901');
  });

  it('adopts a refreshed end value when the untouched end field blurs', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor
        label="Marriage"
        value={{ ...emptyDate(), kind: 'range', year: '1900', month: 'MAY', day: '12', endYear: '1900' }}
        onChange={onChange}
      />,
    );

    const end = screen.getByLabelText(endDateLabel);
    fireEvent.focus(end);
    rerender(
      <DateEditor
        label="Marriage"
        value={{ ...emptyDate(), kind: 'range', year: '1900', month: 'MAY', day: '12', endYear: '1901' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByLabelText(endDateLabel)).toHaveValue('1901');

    fireEvent.blur(screen.getByLabelText(endDateLabel));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText(endDateLabel)).toHaveValue('1901');
  });

  it('keeps an edit made while the record refreshed', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />,
    );

    const input = screen.getByLabelText('Birth');
    input.focus();
    fireEvent.change(input, { target: { value: '1905' } });
    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1901' }} onChange={onChange} />);
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1905' }));
  });

  it('does not commit Enter while an IME composition is active', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    input.focus();
    fireEvent.change(input, { target: { value: '1900' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not commit an end date on Enter during IME composition', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Marriage" value={{ ...emptyDate(), kind: 'range', endYear: '1900' }} onChange={onChange} />,
    );

    const end = screen.getByLabelText(endDateLabel);
    fireEvent.focus(end);
    fireEvent.change(end, { target: { value: '1901' } });
    fireEvent.keyDown(end, { key: 'Enter', isComposing: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not emit again when Enter already committed the text', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    input.focus();
    fireEvent.change(input, { target: { value: '1900' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('keeps an extension month when another component changes', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), year: '1900', month: '_SPR', day: '12' }}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Birth'), { target: { value: '12 _SPR 1901' } });
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1901', month: '_SPR', day: '12' }));
  });

  it('opens the calendar menu and changes the calendar', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: `${calendarLabel}: ${gregorianLabel}` }));
    const menu = screen.getByRole('menu', { name: calendarLabel });
    expect(within(menu).getByRole('menuitemradio', { name: gregorianLabel })).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(within(menu).getByRole('menuitemradio', { name: julianLabel })).toHaveFocus();
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: julianLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ calendar: 'julian' }));
    expect(screen.queryByRole('menu', { name: calendarLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: `${calendarLabel}: ${julianLabel}` });
    expect(trigger).toHaveTextContent('JUL');
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    fireEvent.click(
      within(screen.getByRole('menu', { name: calendarLabel })).getByRole('menuitemradio', { name: gregorianLabel }),
    );
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ calendar: '' }));

    rerender(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);
    expect(screen.getByRole('button', { name: `${calendarLabel}: ${gregorianLabel}` })).toHaveFocus();
  });

  it('does not emit a change when the current calendar is chosen', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: `${calendarLabel}: ${gregorianLabel}` }));
    const menu = screen.getByRole('menu', { name: calendarLabel });
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: gregorianLabel }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu', { name: calendarLabel })).not.toBeInTheDocument();
  });

  it('keeps an imported extension calendar selectable', () => {
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'roman' }} onChange={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: `${calendarLabel}: roman` }));
    expect(screen.getByRole('menuitemradio', { name: 'roman' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: `${calendarLabel}: roman` })).toHaveFocus();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: `${calendarLabel}: ${julianLabel}` }));
    expect(screen.getByRole('menuitemradio', { name: 'roman' })).toBeInTheDocument();
  });

  it('offers the day picker for every dated kind and hides it for non-Gregorian dates', () => {
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: chooseDateLabel })).toBeInTheDocument();

    for (const kind of ['about', 'calculated', 'estimated', 'before', 'after'] as const) {
      rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind }} onChange={vi.fn()} />);
      expect(screen.getByRole('button', { name: chooseDateLabel })).toBeInTheDocument();
    }

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: chooseDateLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'range' }} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button', { name: chooseDateLabel })).toHaveLength(2);
  });

  it('keeps the kind when a day is picked for a qualified date', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'about', year: '1850', month: 'MAY', day: '12' }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    fireEvent.click(screen.getByRole('button', { name: /May 10, 1850/ }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'about', year: '1850', month: 'MAY', day: '10' }),
    );
  });

  it('picks a day from the calendar, including a different year', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), year: '1900', month: 'MAY', day: '12' }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    expect(screen.getByRole('dialog', { name: chooseDateLabel })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: monthSelectLabel })).toHaveValue('4');
    expect(screen.getByRole('combobox', { name: yearSelectLabel })).toHaveValue('1900');
    expect(screen.getByRole('button', { name: /May 12, 1900/, pressed: true })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: yearSelectLabel }), { target: { value: '1850' } });
    fireEvent.click(screen.getByRole('button', { name: /May 3, 1850/ }));

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '1850', month: 'MAY', day: '3', kind: 'exact' }),
    );
    expect(screen.queryByRole('dialog', { name: chooseDateLabel })).not.toBeInTheDocument();
  });

  it('opens an empty range end on the start month and year', () => {
    renderUi(
      <DateEditor
        label="Marriage"
        value={{ ...emptyDate(), kind: 'range', year: '1900', month: 'MAY' }}
        onChange={vi.fn()}
      />,
    );

    const triggers = screen.getAllByRole('button', { name: chooseDateLabel });
    fireEvent.click(triggers[1]!);
    expect(screen.getByRole('combobox', { name: monthSelectLabel })).toHaveValue('4');
    expect(screen.getByRole('combobox', { name: yearSelectLabel })).toHaveValue('1900');
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('opens a year-only range end in January', () => {
    renderUi(
      <DateEditor
        label="Marriage"
        value={{ ...emptyDate(), kind: 'range', year: '1900', month: 'MAY', endYear: '1900' }}
        onChange={vi.fn()}
      />,
    );

    const triggers = screen.getAllByRole('button', { name: chooseDateLabel });
    fireEvent.click(triggers[1]!);
    expect(screen.getByRole('combobox', { name: monthSelectLabel })).toHaveValue('0');
    expect(screen.getByRole('combobox', { name: yearSelectLabel })).toHaveValue('1900');
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('invalidates the close flush when the calendar changes or clears the date', () => {
    const invalidateCloseFlush = vi.fn();
    const windowWithDoru = window as unknown as { doru?: { invalidateCloseFlush: () => void } };
    windowWithDoru.doru = { invalidateCloseFlush };
    try {
      renderUi(
        <DateEditor
          label="Birth"
          value={{ ...emptyDate(), year: '1900', month: 'MAY', day: '12' }}
          onChange={vi.fn()}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
      fireEvent.click(screen.getByRole('button', { name: /May 10, 1900/ }));
      expect(invalidateCloseFlush).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
      const dialog = screen.getByRole('dialog', { name: chooseDateLabel });
      fireEvent.click(within(dialog).getByRole('button', { name: clearDateLabel }));
      expect(invalidateCloseFlush).toHaveBeenCalledTimes(2);
    } finally {
      delete windowWithDoru.doru;
    }
  });

  it('clears a date from the calendar footer', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    const dialog = screen.getByRole('dialog', { name: chooseDateLabel });
    fireEvent.click(within(dialog).getByRole('button', { name: clearDateLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '', month: '', day: '' }));
    expect(screen.queryByRole('dialog', { name: chooseDateLabel })).not.toBeInTheDocument();
  });

  it('clears a qualified date from the calendar and keeps its kind', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'about', year: '1850' }} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    const dialog = screen.getByRole('dialog', { name: chooseDateLabel });
    fireEvent.click(within(dialog).getByRole('button', { name: clearDateLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '', kind: 'about' }));
  });

  it('offers no clear action in the calendar for an empty or required field', () => {
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    let dialog = screen.getByRole('dialog', { name: chooseDateLabel });
    expect(within(dialog).queryByRole('button', { name: clearDateLabel })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={vi.fn()} nullable={false} />);
    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    dialog = screen.getByRole('dialog', { name: chooseDateLabel });
    expect(within(dialog).queryByRole('button', { name: clearDateLabel })).not.toBeInTheDocument();
  });

  it('places the date type select before the date input', () => {
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);

    const kind = screen.getByLabelText(kindLabel);
    const input = screen.getByLabelText('Birth');
    expect(kind.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('formats the date and the placeholder in the OS regional order', () => {
    setSystemLocale('en_US@rg=ruzzzz');
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', month: 'MAY', day: '12' }} onChange={vi.fn()} />,
    );

    const input = screen.getByLabelText('Birth');
    expect(input).toHaveValue('12.05.1900');
    expect(input).toHaveAttribute('placeholder', '1900, 12.05.1900');
  });

  it('formats both bounds with the shared calendar', () => {
    renderUi(
      <DateEditor
        label="Marriage"
        value={{
          ...emptyDate(),
          kind: 'range',
          calendar: 'french_republican',
          year: '12',
          month: 'VEND',
          day: '3',
          endYear: '13',
          endMonth: 'BRUM',
          endDay: '4',
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Marriage')).toHaveValue('3 VEND 12');
    expect(screen.getByLabelText(endDateLabel)).toHaveValue('4 BRUM 13');
  });

  it('clears the end bound from its own calendar without clearing the start', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Marriage"
        value={{ ...emptyDate(), kind: 'range', year: '1900', endYear: '1901' }}
        onChange={onChange}
      />,
    );

    const triggers = screen.getAllByRole('button', { name: chooseDateLabel });
    fireEvent.click(triggers[1]!);
    const dialog = screen.getByRole('dialog', { name: chooseDateLabel });
    fireEvent.click(within(dialog).getByRole('button', { name: clearDateLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ endYear: '', year: '1900' }));
  });
});
