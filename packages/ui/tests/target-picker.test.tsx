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
          pieces: [
            { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
            { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Petrov', position: 1 },
          ],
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
          pieces: [
            { id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Anna', position: 0 },
            { id: 'N2-SURN1', kind: 'SURN' as const, value: 'Petrova', position: 1 },
          ],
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
  addresses: [],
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
