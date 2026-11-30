import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { DateEditor, emptyDate } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const yearLabel = nls.t('features.tree.date.yearPlaceholder');
const monthLabel = nls.t('features.tree.date.monthPlaceholder');
const dayLabel = nls.t('features.tree.date.dayPlaceholder');
const kindLabel = nls.t('features.tree.date.kind');

describe('DateEditor', () => {
  it('reports every edited date component', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText(yearLabel), { target: { value: '1900' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1900' }));

    fireEvent.change(screen.getAllByLabelText(monthLabel)[0]!, { target: { value: 'MAY' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ month: 'MAY' }));

    fireEvent.change(screen.getByLabelText(dayLabel), { target: { value: '3' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ day: '3' }));
  });

  it('offers every date kind and switches the end fields', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    expect(screen.getByRole('option', { name: nls.t('features.tree.date.calculated') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.estimated') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.period') })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'period' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'period' }));

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'period' }} onChange={onChange} />);
    expect(screen.getByLabelText(nls.t('features.tree.date.endCalendar'))).toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'unknown' }} onChange={onChange} />);
    expect(screen.queryByLabelText(nls.t('features.tree.date.endCalendar'))).not.toBeInTheDocument();
  });

  it('keeps an imported extension month visible in the Gregorian month selector', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), month: '_SPR' }} onChange={onChange} />);

    expect(screen.getByRole('option', { name: '_SPR' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: monthLabel })).toHaveValue('_SPR');
  });

  it('keeps the original custom calendar selectable', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'roman' }} onChange={onChange} />,
    );
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={onChange} />);
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
  });

  it('keeps the original custom end calendar selectable', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'range', endCalendar: 'roman' }} onChange={onChange} />,
    );
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
    rerender(
      <DateEditor label="Birth" value={{ ...emptyDate(), kind: 'range', endCalendar: 'julian' }} onChange={onChange} />,
    );
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
  });

  it('retains custom values that arrive after the first render', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);
    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'roman' }} onChange={onChange} />);
    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={onChange} />);
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
  });

  it('hides the place input when asked and toggles the BCE era', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Sort date" value={emptyDate()} onChange={onChange} hidePlace />);

    expect(screen.queryByLabelText(nls.t('features.tree.field.place'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(nls.t('features.tree.date.bce')));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ epoch: 'BCE' }));
  });
});
