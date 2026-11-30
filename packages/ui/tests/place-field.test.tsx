import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { PlaceRecord } from '@doru/core';
import { PlaceField } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const places: PlaceRecord[] = [
  { id: 'PL1', names: [{ id: 'N1', kind: 'official', position: 0, value: 'Moscow' }] },
  { id: 'PL2', names: [{ id: 'N2', kind: 'official', position: 0, value: 'Tula' }] },
];

describe('PlaceField', () => {
  it('reports typed text and drops the link when the text changes', () => {
    const onChange = vi.fn();
    renderUi(<PlaceField label="Place" value="Moscow" placeId="PL1" places={places} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'Kazan' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Kazan', placeId: undefined, placeIdSelected: false });
  });

  it('retains the link when the typed text matches the linked place name', () => {
    const onChange = vi.fn();
    renderUi(<PlaceField label="Place" value="msk" placeId="PL1" places={places} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'Moscow' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Moscow', placeId: 'PL1', placeIdSelected: true });
  });

  it('fills the text and the link when a stored place is picked', () => {
    const onChange = vi.fn();
    renderUi(<PlaceField label="Place" value="" places={places} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.placeLink')), {
      target: { value: 'PL2' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ value: 'Tula', placeId: 'PL2', placeIdSelected: true });
  });

  it('renders only the text field without a place list', () => {
    renderUi(<PlaceField label="Place" value="Moscow" onChange={vi.fn()} />);

    expect(screen.getByLabelText('Place')).toHaveValue('Moscow');
    expect(screen.queryByLabelText(nls.t('features.tree.fact.placeLink'))).not.toBeInTheDocument();
  });
});
