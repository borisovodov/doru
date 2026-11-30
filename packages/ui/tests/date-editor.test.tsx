import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { DateEditor, emptyDate } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';
import type { DateDraft } from '../src/domain/person/draft';

function Harness({ initial, onChange }: { initial?: DateDraft; onChange?: (value: DateDraft) => void }) {
  const [value, setValue] = useState(initial ?? emptyDate());
  return (
    <DateEditor
      label="Birth"
      value={value}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
    />
  );
}

function withLocale<T>(locale: string, run: () => T): T {
  const previous = nls.locale;
  nls.setLocale(locale);
  try {
    return run();
  } finally {
    nls.setLocale(previous === 'ru' || previous === 'en' ? previous : 'en');
  }
}

function typeInto(label: string, text: string) {
  const input = screen.getByRole('textbox', { name: label });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
}

describe('DateEditor', () => {
  it('keeps the date field and the type select always visible, even when empty', () => {
    renderUi(<Harness />);

    expect(screen.getByRole('textbox', { name: 'Birth' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.kind') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.calculated') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.estimated') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.between') })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: nls.t('features.tree.date.phraseOnly') })).toBeInTheDocument();
    expect(screen.queryByLabelText('Place')).not.toBeInTheDocument();
  });

  it('keeps an imported extension month visible in the natural-input field', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), month: '_SPR' }} onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Birth' });
    expect(input).toHaveValue('_SPR');

    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('pads a low year when a month follows so the date round-trips', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '12', month: 'MAY' }} onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Birth' });
    expect(input).toHaveValue('05.0012');

    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('round-trips coded-calendar years below 100', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', '12 VEND 0003');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        year: '3',
        month: 'VEND',
        day: '12',
        calendar: 'french_republican',
        kind: 'exact',
      }),
    );
    expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('12 VEND 0003');
  });

  it('keeps a coded-calendar year without a day', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', 'VEND 0003');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        year: '3',
        month: 'VEND',
        day: '',
        calendar: 'french_republican',
      }),
    );
    expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('VEND 0003');
  });

  it('round-trips a month-only date through its localized name', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', 'May');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '', month: 'MAY', day: '', kind: 'exact' }),
    );
    const input = screen.getByRole('textbox', { name: 'Birth' });
    expect(input).toHaveValue('May');
    const calls = onChange.mock.calls.length;

    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(calls);
  });

  it('does not rewrite an unchanged partial date on focus and blur', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), day: '12' }} onChange={onChange} />,
    );
    let input = screen.getByRole('textbox', { name: 'Birth' });
    expect(input).toHaveValue('12');
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('12');

    fireEvent.change(input, { target: { value: '12 ' } });
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('12');

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', day: '12' }} onChange={onChange} />);
    input = screen.getByRole('textbox', { name: 'Birth' });
    expect(input).toHaveValue('12.1900');
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('12.1900');
  });

  it('parses a year typed into the field on blur', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', '1900');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '1900', month: '', day: '', kind: 'exact' }),
    );
    expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('1900');
  });

  it('moves a keyword into the type select and normalizes the text', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', 'abt 1850');

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1850', kind: 'about' }));
    expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('1850');
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.kind') })).toHaveValue('about');
  });

  it('uses the locale component order for a numeric date', () => {
    withLocale('ru', () => {
      const onChange = vi.fn();
      renderUi(<Harness onChange={onChange} />);

      typeInto('Birth', '12.05.1900');

      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ year: '1900', month: 'MAY', day: '12', kind: 'exact' }),
      );
      expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('12.05.1900');
    });
  });

  it('parses Russian qualifiers and between phrases', () => {
    withLocale('ru', () => {
      const onChange = vi.fn();
      renderUi(<Harness onChange={onChange} />);

      typeInto('Birth', 'ок. 1850');
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '1850', kind: 'about' }));
      expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('1850');

      typeInto('Birth', 'между 1900 и 1910');
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'range', year: '1900', endYear: '1910' }),
      );
      expect(screen.getByRole('textbox', { name: nls.t('features.tree.date.endDate') })).toHaveValue('1910');
    });
  });

  it('shows the recognized day and month for an ambiguous numeric date', () => {
    withLocale('ru', () => {
      renderUi(<Harness />);

      typeInto('Birth', '05.06.1900');

      expect(screen.getByText(nls.t('features.tree.date.readAs', '5 июн. 1900 г.'))).toBeInTheDocument();
    });
  });

  it('splits a between phrase into two fields', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', 'between 1900 and 1910');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'range', year: '1900', endYear: '1910' }),
    );
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.date.endDate') })).toHaveValue('1910');
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.kind') })).toHaveValue('range');
  });

  it('shows the end field when the type is changed manually and preserves its value', () => {
    const onChange = vi.fn();
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={onChange} />);

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.date.kind') }), {
      target: { value: 'period' },
    });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'period' }));

    rerender(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'period', year: '1900', endYear: '1910' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.date.endDate') })).toHaveValue('1910');

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.date.kind') }), {
      target: { value: 'exact' },
    });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'exact', endYear: '1910' }));
  });

  it('edits one bound of a range without collapsing it', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'range', year: '1900', endYear: '1910' }}
        onChange={onChange}
      />,
    );

    const start = screen.getByRole('textbox', { name: 'Birth' });
    fireEvent.change(start, { target: { value: '1901' } });
    fireEvent.blur(start);

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'range', year: '1901', endYear: '1910' }),
    );
  });

  it('reveals the calendar, era and phrase fields behind More and keeps them', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), year: '1900', calendar: 'julian', epoch: 'BCE', phrase: 'winter' }}
        onChange={onChange}
      />,
    );

    // Existing invisible values open the block so nothing is hidden.
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.calendar') })).toHaveValue('julian');
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.field.datePhrase') })).toHaveValue('winter');
    expect(screen.getByRole('checkbox', { name: nls.t('features.tree.date.bce') })).toBeChecked();

    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.field.datePhrase') }), {
      target: { value: 'hard winter' },
    });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ phrase: 'hard winter' }));
  });

  it('collapses the advanced block with Less', () => {
    renderUi(<Harness />);
    const more = screen.getByRole('button', { name: nls.t('features.tree.date.more') });
    fireEvent.click(more);
    expect(screen.getByRole('button', { name: nls.t('features.tree.date.less') })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.date.less') }));
    expect(screen.queryByRole('combobox', { name: nls.t('features.tree.date.calendar') })).not.toBeInTheDocument();
  });

  it('saves unparsed input as a phrase', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', 'the fire');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'unknown', phrase: 'the fire', year: '' }),
    );
    expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('the fire');
    expect(screen.getByText(nls.t('features.tree.date.savedAsWritten'))).toBeInTheDocument();
  });

  it('offers the range/period choice for a dash range', () => {
    const onChange = vi.fn();
    renderUi(<Harness onChange={onChange} />);

    typeInto('Birth', '1900–1910');

    expect(screen.getByText(nls.t('features.tree.date.ambiguousRange'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.date.periodOption') }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'period', endYear: '1910' }));
  });

  it('localizes the BCE marker in the text and sets the era', () => {
    withLocale('ru', () => {
      const onChange = vi.fn();
      renderUi(<Harness onChange={onChange} />);

      typeInto('Birth', '44 до н. э.');

      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '44', kind: 'exact', epoch: 'BCE' }));
      expect(screen.getByRole('textbox', { name: 'Birth' })).toHaveValue('44 до н. э.');
      expect(screen.getByRole('checkbox', { name: 'до н. э.' })).toBeChecked();
    });
  });

  it('keeps BCE when the edit omits an era marker, but honors explicit CE', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '44', epoch: 'BCE' }} onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Birth' });
    fireEvent.change(input, { target: { value: '45' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '45', epoch: 'BCE' }));

    fireEvent.change(input, { target: { value: '45 CE' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: '45', epoch: '' }));
  });

  it('opens More when a later value introduces advanced fields', () => {
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);
    expect(screen.queryByRole('combobox', { name: nls.t('features.tree.date.calendar') })).not.toBeInTheDocument();

    rerender(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', calendar: 'julian' }} onChange={vi.fn()} />,
    );
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.calendar') })).toHaveValue('julian');
  });

  it('rejects a two-bound expression in the end field', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'range', year: '1900', endYear: '1910' }}
        onChange={onChange}
      />,
    );

    const end = screen.getByRole('textbox', { name: nls.t('features.tree.date.endDate') });
    fireEvent.change(end, { target: { value: 'between 1910 and 1920' } });
    fireEvent.blur(end);

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(nls.t('features.tree.date.singleDate'))).toBeInTheDocument();
    expect(end).toHaveValue('1910');

    fireEvent.change(end, { target: { value: 'about 1910' } });
    fireEvent.blur(end);
    expect(onChange).not.toHaveBeenCalled();
    expect(end).toHaveValue('1910');
  });

  it('does not dirty the form when the field is focused and blurred unchanged', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), year: '1900', phrase: 'winter' }} onChange={onChange} />,
    );

    const input = screen.getByRole('textbox', { name: 'Birth' });
    fireEvent.focus(input);
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps hidden advanced values when the date components change', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), year: '1900', calendar: 'julian', phrase: 'winter' }}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Birth' });
    fireEvent.change(input, { target: { value: '1901' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '1901', calendar: 'julian', phrase: 'winter' }),
    );
  });

  it('clears the date but keeps the field in place', () => {
    const onChange = vi.fn();
    renderUi(<Harness initial={{ ...emptyDate(), year: '1900' }} onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Birth' }), { target: { value: '' } });

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '', month: '', day: '', phrase: '', kind: 'exact' }),
    );
    expect(screen.getByRole('textbox', { name: 'Birth' })).toBeInTheDocument();
  });

  it('keeps custom calendars selectable', () => {
    const { rerender } = renderUi(
      <DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'roman' }} onChange={vi.fn()} />,
    );
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian' }} onChange={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'roman' })).toBeInTheDocument();
  });

  it('offers the calendar only for dates where it makes sense', () => {
    const choose = nls.t('features.tree.date.chooseDate');
    const { rerender } = renderUi(<DateEditor label="Birth" value={emptyDate()} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button', { name: choose })).toHaveLength(1);

    rerender(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'range', year: '1900', endYear: '1910' }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button', { name: choose })).toHaveLength(2);

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), kind: 'about', year: '1900' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: choose })).not.toBeInTheDocument();

    rerender(<DateEditor label="Birth" value={{ ...emptyDate(), epoch: 'BCE', year: '44' }} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: choose })).not.toBeInTheDocument();

    rerender(
      <DateEditor label="Birth" value={{ ...emptyDate(), calendar: 'julian', year: '1900' }} onChange={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: choose })).not.toBeInTheDocument();
  });

  it('fills a date from the calendar popover', () => {
    const onChange = vi.fn();
    renderUi(<DateEditor label="Birth" value={{ ...emptyDate(), year: '1850' }} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.date.chooseDate') }));
    fireEvent.click(screen.getByRole('button', { name: /January 15, 1850/ }));

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: '1850', month: 'JAN', day: '15', kind: 'exact' }),
    );
  });

  it('opens an empty range end on the start month and fills only that bound', () => {
    const onChange = vi.fn();
    renderUi(
      <DateEditor
        label="Birth"
        value={{ ...emptyDate(), kind: 'range', year: '1900', month: 'MAY' }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.date.chooseDate') })[1]!);
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.year') })).toHaveValue('1900');
    expect(screen.getByRole('combobox', { name: nls.t('features.tree.date.month') })).toHaveValue('4');

    fireEvent.click(screen.getByRole('button', { name: /May 15, 1900/ }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'range', year: '1900', endYear: '1900', endMonth: 'MAY', endDay: '15' }),
    );
  });
});
