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
          givenName: 'Anna',
          surname: 'Ivanova',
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
          givenName: 'Mikhail',
          surname: 'Petrov',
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
  tasks: [{ id: 'TASK1', text: 'Find the parish register', targets: [] }],
};

const longData: TargetData = {
  ...data,
  persons: [
    ...data.persons,
    {
      id: 'P3',
      sex: 'F',
      names: [
        {
          id: 'N3',
          givenName: 'Aleksandra Vladimirovna',
          surname: 'Romanova-Konstantinopolskaya',
        },
      ],
      facts: [],
    },
  ],
  sources: [
    ...data.sources,
    {
      id: 'S2',
      title: 'Metric books of the Ivanovka parish church, Tula Oblast, 1890–1910',
    },
  ],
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

export const LongLabels: DemoCase = {
  args: {
    data: longData,
    value: [
      { targetType: 'person', targetId: 'P3' },
      { targetType: 'source', targetId: 'S2' },
    ],
  },
};
