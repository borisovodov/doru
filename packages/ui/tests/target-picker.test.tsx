import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { TargetRef } from '@doru/domain';
import { Field } from '../src/atoms/field/Field';
import { nls } from '../src/nls';
import { TargetDirectoryProvider, TargetNavigationProvider, TargetPicker } from '../src/domain/targets';
import type { TargetData } from '../src/domain/task/taskTargets';
import { renderUi } from '../../../test/ui/harness';

const data: TargetData = {
  persons: [
    {
      id: 'P1',
      names: [
        {
          id: 'N1',
          givenName: 'Ivan',
          surname: 'Petrov',
        },
      ],
      sex: 'M',
      facts: [],
    },
    {
      id: 'P2',
      names: [
        {
          id: 'N2',
          givenName: 'Anna',
          surname: 'Petrova',
        },
      ],
      sex: 'F',
      facts: [],
    },
  ],
  families: [],
  sources: [],
  places: [{ id: 'PL1', place: 'Moscow' }],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
  tasks: [],
};

function Picker() {
  const [value, setValue] = useState<TargetRef[]>([]);
  return <TargetPicker allowedTypes={['person', 'place']} value={value} onChange={setValue} />;
}

describe('TargetPicker', () => {
  it('offers every allowed record without a type selector', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <Picker />
      </TargetDirectoryProvider>,
    );

    fireEvent.focus(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: /Ivan Petrov/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Moscow/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: /Ivan Petrov/ }));
    expect(screen.getByText('Ivan Petrov')).toBeInTheDocument();
  });

  it('renders every matching option without a fixed per-type cap', () => {
    const places = Array.from({ length: 55 }, (_, index) => ({
      id: `PL${index + 1}`,
      place: `Place ${index + 1}`,
    }));
    renderUi(
      <TargetDirectoryProvider data={{ ...data, places }}>
        <TargetPicker allowedTypes={['place']} value={[]} onChange={vi.fn()} />
      </TargetDirectoryProvider>,
    );

    fireEvent.focus(screen.getByRole('combobox', { name: nls.t('features.search.field') }));
    expect(screen.getAllByRole('option')).toHaveLength(55);
    for (let index = 1; index <= 55; index += 1) {
      expect(screen.getByRole('option', { name: new RegExp(`Place ${index}(?!\\d)`) })).toBeInTheDocument();
    }
  });

  it('keeps options out of the Tab order and navigates them from the input', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <Picker />
      </TargetDirectoryProvider>,
    );

    const input = screen.getByRole('combobox', { name: nls.t('features.search.field') });
    fireEvent.focus(input);
    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThan(0);
    expect(options.every((option) => option.tabIndex === -1)).toBe(true);

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /Anna Petrova/ }).id);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /Ivan Petrov/ }).id);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('Ivan Petrov')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Ivan Petrov/ })).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    fireEvent.focus(input);
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
    fireEvent.blur(input, { relatedTarget: document.body });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('ignores picker shortcuts while an IME composition is active', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <Picker />
      </TargetDirectoryProvider>,
    );

    const input = screen.getByRole('combobox', { name: nls.t('features.search.field') });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const active = screen.getByRole('option', { name: /Anna Petrova/ });
    expect(input).toHaveAttribute('aria-activedescendant', active.id);

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(screen.getByRole('option', { name: /Anna Petrova/ })).toBeInTheDocument();
  });

  it('scrolls the active option into view', () => {
    const original = Element.prototype.scrollIntoView as typeof Element.prototype.scrollIntoView | undefined;
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      renderUi(
        <TargetDirectoryProvider data={data}>
          <Picker />
        </TargetDirectoryProvider>,
      );
      const input = screen.getByRole('combobox', { name: nls.t('features.search.field') });
      fireEvent.focus(input);
      fireEvent.keyDown(input, { key: 'End' });
      expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest' });
    } finally {
      if (original === undefined) {
        delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
      } else {
        Element.prototype.scrollIntoView = original;
      }
    }
  });

  it('filters by the display label and adds several targets as chips', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <Picker />
      </TargetDirectoryProvider>,
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'moscow' } });
    fireEvent.click(screen.getByRole('option', { name: /Moscow/ }));
    expect(screen.getByText('Moscow')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'anna' } });
    fireEvent.click(screen.getByRole('option', { name: /Anna Petrova/ }));
    expect(screen.getByText('Moscow')).toBeInTheDocument();
    expect(screen.getByText('Anna Petrova')).toBeInTheDocument();
  });

  it('orders selected chips by their visible label', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <TargetPicker
          allowedTypes={['person', 'place']}
          value={[
            { targetType: 'place', targetId: 'PL1' },
            { targetType: 'person', targetId: 'P1' },
          ]}
          onChange={vi.fn()}
        />
      </TargetDirectoryProvider>,
    );

    const labels = screen.getAllByText(/^(Ivan Petrov|Moscow)$/).map((element) => element.textContent);
    expect(labels).toEqual(['Ivan Petrov', 'Moscow']);
  });

  it('removes the rightmost displayed chip on Backspace', () => {
    const onChange = vi.fn();
    renderUi(
      <TargetDirectoryProvider data={data}>
        <TargetPicker
          allowedTypes={['person', 'place']}
          value={[
            { targetType: 'place', targetId: 'PL1' },
            { targetType: 'person', targetId: 'P1' },
          ]}
          onChange={onChange}
        />
      </TargetDirectoryProvider>,
    );

    const input = screen.getByRole('combobox', { name: nls.t('features.search.field') });
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith([{ targetType: 'person', targetId: 'P1' }]);
  });

  it('opens a selected target through the navigation provider', () => {
    const openTarget = vi.fn();
    renderUi(
      <TargetDirectoryProvider data={data}>
        <TargetNavigationProvider openTarget={openTarget}>
          <TargetPicker
            allowedTypes={['person']}
            value={[{ targetType: 'person', targetId: 'P1' }]}
            onChange={() => undefined}
          />
        </TargetNavigationProvider>
      </TargetDirectoryProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.open', 'Ivan Petrov') }));
    expect(openTarget).toHaveBeenCalledWith({ targetType: 'person', targetId: 'P1' });
  });

  it('keeps chip labels inert without a navigation provider', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <TargetPicker allowedTypes={['person']} value={[{ targetType: 'person', targetId: 'P1' }]} onChange={vi.fn()} />
      </TargetDirectoryProvider>,
    );

    expect(screen.queryByRole('button', { name: nls.t('features.targets.open', 'Ivan Petrov') })).toBeNull();
    expect(screen.getByText('Ivan Petrov')).toBeInTheDocument();
  });

  it('links the field label to the picker input', () => {
    renderUi(
      <TargetDirectoryProvider data={data}>
        <Field label="Related to">
          <TargetPicker allowedTypes={['person']} value={[]} onChange={() => undefined} />
        </Field>
      </TargetDirectoryProvider>,
    );

    const input = screen.getByRole('combobox');
    const label = screen.getByText('Related to');
    expect(input.id).not.toBe('');
    expect(label).toHaveAttribute('for', input.id);
  });

  it('does not remove selected targets while disabled', () => {
    const onChange = vi.fn();
    renderUi(
      <TargetDirectoryProvider data={data}>
        <TargetPicker
          allowedTypes={['person']}
          value={[{ targetType: 'person', targetId: 'P1' }]}
          onChange={onChange}
          disabled
        />
      </TargetDirectoryProvider>,
    );

    const remove = screen.getByRole('button', { name: nls.t('features.targets.remove') });
    expect(remove).toBeDisabled();
    fireEvent.click(remove);
    expect(onChange).not.toHaveBeenCalled();
  });
});
