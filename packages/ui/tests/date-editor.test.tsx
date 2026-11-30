import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { DateEditor, emptyDate } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const kindLabel = nls.t('features.tree.date.kind');
const endDateLabel = nls.t('features.tree.date.endDate');
const moreLabel = nls.t('features.tree.date.more');
const lessLabel = nls.t('features.tree.date.less');
const chooseDateLabel = nls.t('features.tree.date.chooseDate');
const clearDateLabel = nls.t('features.tree.date.clearDate');
const calendarLabel = nls.t('features.tree.date.calendar');
const endCalendarLabel = nls.t('features.tree.date.endCalendar');
const phraseLabel = nls.t('features.tree.field.datePhrase');
const bceLabel = nls.t('features.tree.date.bce');
const yearSelectLabel = nls.t('features.tree.date.year');

describe('DateEditor', () => {
  it('always shows the text field and the type select, and no place field', () => {
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);

    expect(screen.getByLabelText('Birth')).toHaveValue('');
    expect(screen.getByLabelText('Birth').closest('[data-autosave-field]')).not.toBeNull();
    expect(screen.getByLabelText(kindLabel)).toHaveValue('exact');
    expect(screen.queryByLabelText(nls.t('features.tree.field.place'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(endDateLabel)).not.toBeInTheDocument();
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

  it('saves unparsed text as a phrase and switches to phrase-only', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    fireEvent.change(input, { target: { value: 'after the fire' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'unknown', phrase: 'after the fire', year: '', month: '', day: '' }),
    );
    expect(screen.getByText(nls.t('features.tree.date.savedAsWritten'))).toBeInTheDocument();

    rerender(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'unknown', phrase: 'after the fire' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByLabelText('Birth')).toHaveValue('after the fire');
    expect(screen.getByLabelText(kindLabel)).toHaveValue('unknown');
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
    fireEvent.focus(input);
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
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '1905' } });
    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1901' }} onChange={onChange} />);
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1905' }));
  });

  it('does not commit Enter while an IME composition is active', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    const input = screen.getByLabelText('Birth');
    fireEvent.focus(input);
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
    fireEvent.focus(input);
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

  it('does not clear a phrase-only date on an empty main field blur', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'exact', phrase: 'summer' }} onChange={onChange} />,
    );

    expect(screen.getByLabelText('Birth')).toHaveValue('');
    fireEvent.focus(screen.getByLabelText('Birth'));
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the separate phrase when the main date is cleared', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', phrase: 'summer' }} onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText('Birth'), { target: { value: '' } });
    fireEvent.blur(screen.getByLabelText('Birth'));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '', month: '', day: '', phrase: 'summer' }),
    );
  });

  it('opens the advanced block and saves the calendar, era and phrase', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: moreLabel }));
    expect(screen.getByRole('button', { name: lessLabel })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(screen.getByLabelText(calendarLabel), { target: { value: 'julian' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ calendar: 'julian' }));

    fireEvent.click(screen.getByLabelText(bceLabel));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ epoch: 'BCE' }));

    fireEvent.change(screen.getByLabelText(phraseLabel), { target: { value: 'summer' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ phrase: 'summer' }));

    rerender(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), calendar: 'julian', epoch: 'BCE', phrase: 'summer' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('button', { name: lessLabel })).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the advanced block automatically when hidden values are present', () => {
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), calendar: 'julian', epoch: 'BCE', phrase: 'summer' }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: lessLabel })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText(calendarLabel)).toHaveValue('julian');
    expect(screen.getByLabelText(phraseLabel)).toHaveValue('summer');
  });

  it('hides the phrase input while the type is phrase-only', () => {
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'unknown', phrase: 'after the fire' }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Birth')).toHaveValue('after the fire');
    expect(screen.queryByLabelText(phraseLabel)).not.toBeInTheDocument();
  });

  it('shows the end calendar and era only for range and period dates', () => {
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'range', calendar: 'julian' }} onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText(endCalendarLabel)).toBeInTheDocument();

    rerender(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'exact', calendar: 'julian' }} onChange={vi.fn()} />,
    );
    expect(screen.queryByLabelText(endCalendarLabel)).not.toBeInTheDocument();
  });

  it('keeps an imported extension calendar selectable', () => {
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'roman' }} onChange={vi.fn()} />,
    );
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
  });

  it('shows the calendar picker only for exact Gregorian dates in the common era', () => {
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: chooseDateLabel })).toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'about' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: chooseDateLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'unknown' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: chooseDateLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), epoch: 'BCE' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: chooseDateLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: chooseDateLabel })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'range' }} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button', { name: chooseDateLabel })).toHaveLength(2);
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
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.month') })).toHaveValue('4');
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
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.month') })).toHaveValue('4');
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
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.month') })).toHaveValue('0');
    expect(screen.getByRole('combobox', { name: yearSelectLabel })).toHaveValue('1900');
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('invalidates the close flush when the calendar changes the date', () => {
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
      fireEvent.click(screen.getByRole('button', { name: clearDateLabel }));
      expect(invalidateCloseFlush).toHaveBeenCalledTimes(2);
    } finally {
      delete windowWithDoru.doru;
    }
  });

  it('clears a month with the calendar footer', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900' }} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    fireEvent.click(screen.getByRole('button', { name: clearDateLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '', month: '', day: '' }));
  });

  it('keeps the separate phrase when the calendar clears the date', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', phrase: 'summer' }} onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: chooseDateLabel }));
    fireEvent.click(screen.getByRole('button', { name: clearDateLabel }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '', phrase: 'summer' }));
  });
});
