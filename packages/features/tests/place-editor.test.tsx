import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { PlaceRecord, NewRecord } from '@doru/domain';
import { PlaceEditor } from '../src/place/PlaceEditor';
import { placeToDraft } from '../src/place/placeDraft';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const located: NewRecord<PlaceRecord> = {
  id: 'PL1',
  place: 'Moscow',
  latitude: 55.7558,
  longitude: 37.6173,
};

describe('PlaceEditor', () => {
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
});
