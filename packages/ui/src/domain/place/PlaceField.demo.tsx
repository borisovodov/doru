import { useState, type ComponentProps } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { PlaceField } from './PlaceField';

function StatefulPlaceField(args: ComponentProps<typeof PlaceField>) {
  const [value, setValue] = useState(args.value);
  const [placeId, setPlaceId] = useState(args.placeId);
  return (
    <PlaceField
      {...args}
      value={value}
      placeId={placeId}
      onChange={(next) => {
        setValue(next.value);
        setPlaceId(next.placeId);
      }}
    />
  );
}

const meta = {
  title: 'Domain/PlaceField',
  component: PlaceField,
  args: {
    label: 'Place',
    value: '',
    onChange: () => undefined,
  },
  render: (args) => <StatefulPlaceField {...(args as unknown as ComponentProps<typeof StatefulPlaceField>)} />,
} satisfies DemoMeta<typeof PlaceField>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const WithKnownPlaces: DemoCase = {
  args: {
    value: 'Moscow',
    places: [
      { id: 'PL1', names: [{ id: 'PN1', position: 0, value: 'Moscow' }] },
      { id: 'PL2', names: [{ id: 'PN2', position: 0, value: 'Tula' }] },
    ],
  },
};
