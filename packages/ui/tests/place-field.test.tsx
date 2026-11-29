import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { PlaceRecord } from '@doru/core';
import { PlaceField, type PlaceFieldValue } from '../src/domain/place/PlaceField';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const places: PlaceRecord[] = [
  { id: 'PL1', names: [{ id: 'PN1', position: 0, value: 'Moscow' }] },
  { id: 'PL2', names: [{ id: 'PN2', position: 0, value: 'Tula' }] },
];

function Harness({ initial, onChange }: { initial: PlaceFieldValue; onChange?: (value: PlaceFieldValue) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <PlaceField
      label="Place"
      value={value.value}
      placeId={value.placeId}
      places={places}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
    />
  );
}

describe('PlaceField', () => {
  it('edits plain text when no known places are offered', () => {
    const onChange = vi.fn();
    renderUi(<PlaceField label="Place" value="" onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Place' }), { target: { value: 'Kazan' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Kazan', placeId: undefined });
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('links a known place and detaches the link when the text changes', () => {
    const onChange = vi.fn();
    renderUi(<Harness initial={{ value: '' }} onChange={onChange} />);

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.fact.placeLink') }), {
      target: { value: 'PL1' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Moscow', placeId: 'PL1' });
    expect(screen.getByRole('textbox', { name: 'Place' })).toHaveValue('Moscow');

    fireEvent.change(screen.getByRole('textbox', { name: 'Place' }), { target: { value: 'Kazan' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Kazan', placeId: undefined });
  });

  it('keeps the link while the text still matches the selected place', () => {
    const onChange = vi.fn();
    renderUi(<Harness initial={{ value: 'Mosc', placeId: 'PL1' }} onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Place' }), { target: { value: 'Moscow' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Moscow', placeId: 'PL1' });
  });
});
