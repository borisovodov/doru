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

const places = [
  { id: 'PL1', names: [{ id: 'N1', kind: 'official' as const, position: 0, value: 'Moscow' }] },
  { id: 'PL2', names: [{ id: 'N2', kind: 'official' as const, position: 0, value: 'Saint Petersburg' }] },
];

const meta = {
  title: 'Domain/PlaceField',
  component: PlaceField,
  args: {
    label: 'Place',
    value: '',
    onChange: () => undefined,
  },
  render: (args) => <StatefulPlaceField {...(args as ComponentProps<typeof StatefulPlaceField>)} />,
} satisfies DemoMeta<typeof PlaceField>;

export default meta;
type DemoCase = Demo;

export const TextOnly: DemoCase = {};

export const Linked: DemoCase = {
  args: {
    value: 'Moscow',
    placeId: 'PL1',
    places,
  },
};
