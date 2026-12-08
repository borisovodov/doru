import { useState, type ComponentProps } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import type { TargetRef } from '@doru/domain';
import { CITATION_TARGET_TYPES } from '@doru/domain';
import { TASK_TARGET_TYPES, type TargetData } from '../task/taskTargets';
import { TargetPicker } from './TargetPicker';

const data: TargetData = {
  persons: [
    {
      id: 'P1',
      sex: 'F',
      names: [
        {
          id: 'N1',
          primary: true,
          pieces: [
            { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Anna', position: 0 },
            { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanova', position: 1 },
          ],
        },
      ],
      facts: [],
    },
    {
      id: 'P2',
      sex: 'M',
      names: [
        {
          id: 'N2',
          pieces: [
            { id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Mikhail', position: 0 },
            { id: 'N2-SURN1', kind: 'SURN' as const, value: 'Petrov', position: 1 },
          ],
        },
      ],
      facts: [],
    },
  ],
  families: [
    {
      id: 'F1',
      partners: ['P1', 'P2'],
      children: [],
      partnerLinks: [
        { id: 'FP1', personId: 'P1' },
        { id: 'FP2', personId: 'P2' },
      ],
      childLinks: [],
      marriageStatuses: [{ id: 'FMS1', status: 'married' }],
    },
  ],
  sources: [{ id: 'S1', title: 'Ivanovka parish register, 1890–1910' }],
  places: [{ id: 'L1', place: 'Ivanovka, Tula Oblast' }],
  repositories: [{ id: 'R1', name: 'State Archive of Tula Oblast' }],
  facts: [],
  citations: [],
  media: [
    {
      id: 'M1',
      title: 'Ivanova family photograph',
      path: 'media/ivanova-1908.jpg',
    },
  ],
  addresses: [
    {
      id: 'A1',
      address: '3 Sadovaya Street',
      city: 'Tula',
      country: 'Russia',
    },
  ],
  tasks: [{ id: 'TASK1', text: 'Find the parish register', targets: [] }],
};

function StatefulTargetPicker(args: ComponentProps<typeof TargetPicker>) {
  const [value, setValue] = useState<TargetRef[]>([...args.value]);
  return (
    <div style={{ width: 380, paddingBottom: 340 }}>
      <TargetPicker {...args} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: 'Domain/TargetPicker',
  component: TargetPicker,
  args: {
    allowedTypes: TASK_TARGET_TYPES,
    data,
    value: [{ targetType: 'person', targetId: 'P1' }],
    onChange: () => undefined,
  },
  render: (args) => <StatefulTargetPicker {...(args as ComponentProps<typeof TargetPicker>)} />,
} satisfies DemoMeta<typeof TargetPicker>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const AllCitationTypes: DemoCase = {
  args: {
    allowedTypes: CITATION_TARGET_TYPES,
    value: [],
  },
};

export const NoSelection: DemoCase = {
  args: {
    value: [],
  },
};
