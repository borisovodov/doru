import { useState } from 'react';
import type { PlaceRecord, NewRecord } from '@doru/domain';
import { nls } from '../../nls';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { PlaceSection } from './PlaceSection';

const initialPlaces: NewRecord<PlaceRecord>[] = [
  { id: 'PL1', place: 'Moscow, Russia' },
  { id: 'PL2', place: 'Tula' },
];

function StatefulPlaceSection(args: Parameters<typeof PlaceSection>[0]) {
  const [places, setPlaces] = useState(args.places);
  const [placeId, setPlaceId] = useState(args.placeId);
  return (
    <PlaceSection
      {...args}
      places={places}
      placeId={placeId}
      api={args.api}
      onCreated={(place) =>
        setPlaces((current) => (current.some((entry) => entry.id === place.id) ? current : [...current, place]))
      }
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
