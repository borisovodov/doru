import { useState } from 'react';
import type { PlaceRecord } from '@doru/core';
import { nls } from '../../nls';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { PlaceSection } from './PlaceSection';

const initialPlaces: PlaceRecord[] = [
  { id: 'PL1', names: [{ id: 'PN1', kind: 'official', position: 0, value: 'Moscow, Russia' }] },
  { id: 'PL2', names: [{ id: 'PN2', kind: 'official', position: 0, value: 'Tula' }] },
];

function StatefulPlaceSection(args: Parameters<typeof PlaceSection>[0]) {
  const [places, setPlaces] = useState(args.places);
  const [placeId, setPlaceId] = useState(args.placeId);
  return (
    <PlaceSection
      {...args}
      places={places}
      placeId={placeId}
      api={{
        addPlace: async (place) => {
          setPlaces((current) => [...current, place]);
        },
      }}
      onCreated={(place) => setPlaces((current) => [...current, place])}
      onSelect={setPlaceId}
    />
  );
}

const meta = {
  title: 'Domain/PlaceSection',
  component: PlaceSection,
  args: {
    label: nls.t('features.tree.field.place'),
    placeId: 'PL1',
    places: initialPlaces,
    api: { addPlace: async () => undefined },
    onSelect: () => undefined,
  },
  render: (args) => <StatefulPlaceSection {...(args as unknown as Parameters<typeof PlaceSection>[0])} />,
} satisfies DemoMeta<typeof PlaceSection>;

export default meta;
type DemoCase = Demo;

export const Linked: DemoCase = {};

export const Unlinked: DemoCase = {
  args: { placeId: undefined },
};
