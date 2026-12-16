import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { PlaceRecord, NewRecord } from '@doru/domain';
import { PlaceSection } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const moscow: NewRecord<PlaceRecord> = {
  id: 'PL1',
  place: 'Moscow',
};

describe('PlaceSection', () => {
  it('shows the linked place, opens it and unlinks it', () => {
    const onOpenPlace = vi.fn();
    const onSelect = vi.fn();
    renderUi(
      <PlaceSection
        label="Place"
        placeId="PL1"
        places={[moscow]}
        api={{ addPlace: async () => undefined }}
        onSelect={onSelect}
        onOpenPlace={onOpenPlace}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.open', 'Moscow') }));
    expect(onOpenPlace).toHaveBeenCalledWith('PL1');

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.unlink') }));
    expect(onSelect).toHaveBeenCalledWith(undefined);
  });

  it('creates a place with the typed name and selects it', async () => {
    const addPlace = vi.fn(async (_place: NewRecord<PlaceRecord>) => undefined);
    const onSelect = vi.fn();
    const onCreated = vi.fn();
    renderUi(<PlaceSection label="Place" places={[]} api={{ addPlace }} onSelect={onSelect} onCreated={onCreated} />);

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.newPlace')), {
      target: { value: '  Tula  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.add') }));

    await waitFor(() => expect(addPlace).toHaveBeenCalledTimes(1));
    const created = addPlace.mock.calls[0]?.[0];
    expect(created?.place).toBe('Tula');
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(created?.id));
    expect(onCreated).toHaveBeenCalledWith(created);
  });

  it('attaches an existing place', async () => {
    const onSelect = vi.fn();
    renderUi(
      <PlaceSection label="Place" places={[moscow]} api={{ addPlace: async () => undefined }} onSelect={onSelect} />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.attachExisting')), {
      target: { value: 'PL1' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.attach') }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith('PL1'));
  });

  it('does not treat a linked place as missing while places are loading', () => {
    renderUi(
      <PlaceSection
        label="Place"
        placeId="PL1"
        places={[]}
        placesLoaded={false}
        api={{ addPlace: async () => undefined }}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.queryByText(nls.t('features.tree.place.notFound'))).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.place.unlink') })).not.toBeInTheDocument();
  });

  it('shows a load error and retries instead of treating the place as missing', () => {
    const onRetryPlaces = vi.fn();
    renderUi(
      <PlaceSection
        label="Place"
        placeId="PL1"
        places={[]}
        placesError
        onRetryPlaces={onRetryPlaces}
        api={{ addPlace: async () => undefined }}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText(nls.t('features.tree.place.loadFailed'))).toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tree.place.notFound'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    expect(onRetryPlaces).toHaveBeenCalledTimes(1);
  });

  it('stages a new place for a draft owner without committing it', async () => {
    const addPlace = vi.fn(async () => undefined);
    const onCreatePlace = vi.fn();
    const onSelect = vi.fn();
    renderUi(
      <PlaceSection label="Place" places={[]} api={{ addPlace }} onCreatePlace={onCreatePlace} onSelect={onSelect} />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.newPlace')), {
      target: { value: 'Tula' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.add') }));

    expect(onCreatePlace).toHaveBeenCalledWith(expect.objectContaining({ place: 'Tula' }));
    expect(addPlace).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('offers unlink when the stored place is missing', () => {
    const onSelect = vi.fn();
    renderUi(
      <PlaceSection
        label="Place"
        placeId="gone"
        places={[moscow]}
        api={{ addPlace: async () => undefined }}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText(nls.t('features.tree.place.notFound'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.unlink') }));
    expect(onSelect).toHaveBeenCalledWith(undefined);
  });
});
