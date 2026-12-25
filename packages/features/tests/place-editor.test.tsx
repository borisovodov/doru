import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { PlaceRecord, NewRecord } from '@doru/domain';
import { PlaceEditor } from '../src/place/PlaceEditor';
import { emptyPlaceDraft, placeDraftValid, placeToDraft } from '../src/place/placeDraft';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const located: NewRecord<PlaceRecord> = {
  id: 'PL1',
  place: 'Moscow',
  latitude: 55.7558,
  longitude: 37.6173,
};

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('PlaceEditor', () => {
  it('labels the first section Details and places coordinates after it', () => {
    renderUi(
      <PlaceEditor draft={placeToDraft(located)} onChange={vi.fn()} saved onSave={vi.fn()} coordinatesVisible />,
    );

    expect(sectionNames()).toEqual([nls.t('features.tree.details'), nls.t('features.tree.place.coordinates')]);
    expect(screen.queryByRole('heading', { name: 'Place details' })).not.toBeInTheDocument();
  });

  it('hides the coordinates while the map layer is pending', () => {
    renderUi(<PlaceEditor draft={placeToDraft(located)} onChange={vi.fn()} saved onSave={vi.fn()} />);

    expect(screen.queryByText(nls.t('features.tree.place.coordinates'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.place.latitude'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.place.longitude'))).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('55.7558')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('37.6173')).not.toBeInTheDocument();
  });

  it('keeps the five visible place fields', () => {
    renderUi(<PlaceEditor draft={placeToDraft(located)} onChange={vi.fn()} saved onSave={vi.fn()} />);

    for (const key of [
      'features.tree.field.place',
      'features.tree.field.municipality',
      'features.tree.field.county',
      'features.tree.field.state',
      'features.tree.field.country',
    ] as const) {
      expect(screen.getByLabelText(nls.t(key))).toBeInTheDocument();
    }
  });

  it('shows the coordinate fields and blocks an incomplete pair when coordinates are visible', () => {
    const draft = { ...emptyPlaceDraft(), place: 'Tula', latitude: '54.19' };
    const onChange = vi.fn();
    renderUi(<PlaceEditor draft={draft} onChange={onChange} saved={false} onSave={vi.fn()} coordinatesVisible />);

    expect(screen.getByLabelText(nls.t('features.tree.place.latitude'))).toHaveValue('54.19');
    expect(screen.getByLabelText(nls.t('features.tree.place.longitude'))).toHaveValue('');
    expect(placeDraftValid(draft, true)).toBe(false);
    expect(screen.getByRole('button', { name: nls.t('features.tree.create') })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.longitude')), {
      target: { value: '37,6' },
    });
    expect(onChange).toHaveBeenCalledWith({ ...draft, longitude: '37,6' });
    expect(placeDraftValid({ ...draft, longitude: '37,6' }, true)).toBe(true);
  });

  it('allows clearing both visible coordinates', () => {
    const draft = { ...placeToDraft(located), latitude: '', longitude: '' };
    renderUi(<PlaceEditor draft={draft} onChange={vi.fn()} saved={false} onSave={vi.fn()} coordinatesVisible />);
    expect(placeDraftValid(draft, true)).toBe(true);
    expect(screen.getByRole('button', { name: nls.t('features.tree.create') })).toBeEnabled();
  });
});
