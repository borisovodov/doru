import { useState, type ComponentProps } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { NamesSection } from './NamesSection';
import { emptyNameDraft } from './draft';

function StatefulNamesSection(args: ComponentProps<typeof NamesSection>) {
  const [names, setNames] = useState(args.names);
  return <NamesSection {...args} names={names} onChange={setNames} />;
}

const meta = {
  title: 'Domain/NamesSection',
  component: NamesSection,
  args: {
    names: [
      {
        ...emptyNameDraft(),
        type: 'birth',
        pieces: [
          { id: 'N1', kind: 'GIVN', value: 'Ivan', position: 0 },
          { id: 'N2', kind: 'GIVN', value: 'Petrovich', position: 1 },
          { id: 'N3', kind: 'SURN', value: 'Ivanov', position: 2 },
          { id: 'N4', kind: 'SURN', value: 'Sidorov', position: 3 },
          { id: 'N5', kind: 'NICK', value: 'Vanya', position: 4 },
        ],
      },
    ],
    onChange: () => undefined,
  },
  render: (args) => <StatefulNamesSection {...(args as ComponentProps<typeof StatefulNamesSection>)} />,
} satisfies DemoMeta<typeof NamesSection>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
