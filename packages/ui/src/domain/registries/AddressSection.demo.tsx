import { useState, type ComponentProps } from 'react';
import type { AddressRecord } from '@doru/core';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { AddressSection } from './AddressSection';
import { addressToDraft, emptyAddressDraft } from './address';

const record: AddressRecord = {
  id: 'A1',
  lines: [{ id: 'L1', value: '12 Archive Lane' }],
  city: 'Moscow',
  postalCode: '101000',
  country: 'Russia',
};

function StatefulAddressSection(args: ComponentProps<typeof AddressSection>) {
  const [address, setAddress] = useState(args.address);
  return <AddressSection {...args} address={address} onChange={setAddress} />;
}

const meta = {
  title: 'Domain/AddressSection',
  component: AddressSection,
  args: {
    address: addressToDraft(record),
    addressId: record.id,
    onChange: () => undefined,
    onDelete: () => undefined,
  },
  render: (args) => <StatefulAddressSection {...(args as ComponentProps<typeof StatefulAddressSection>)} />,
} satisfies DemoMeta<typeof AddressSection>;

export default meta;
type DemoCase = Demo;

export const Existing: DemoCase = {};
export const New: DemoCase = { args: { addressId: undefined, address: emptyAddressDraft(), onDelete: undefined } };
