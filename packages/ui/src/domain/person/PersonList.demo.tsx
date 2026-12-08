import type { Demo, DemoMeta } from '../../../gallery/types';
import type { PersonRecord } from '@doru/domain';
import { PersonList } from './PersonList';

const persons: PersonRecord[] = [
  {
    id: 'P1',
    names: [
      {
        id: 'N1',
        pieces: [
          { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
          { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
        ],
      },
    ],
    sex: 'M',
    facts: [],
  },
  {
    id: 'P2',
    names: [
      {
        id: 'N2',
        pieces: [
          { id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Maria', position: 0 },
          { id: 'N2-SURN1', kind: 'SURN' as const, value: 'Ivanova', position: 1 },
        ],
      },
    ],
    sex: 'F',
    facts: [],
  },
  {
    id: 'P3',
    names: [
      {
        id: 'N3',
        pieces: [
          { id: 'N3-GIVN0', kind: 'GIVN' as const, value: 'Petr', position: 0 },
          { id: 'N3-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
        ],
      },
    ],
    sex: 'M',
    facts: [],
  },
];

const meta = {
  title: 'Domain/PersonList',
  component: PersonList,
  args: { persons, onOpen: () => undefined },
  decorators: [
    (Story) => (
      <div style={{ width: 260, padding: 12 }}>
        <Story />
      </div>
    ),
  ],
} satisfies DemoMeta<typeof PersonList>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
