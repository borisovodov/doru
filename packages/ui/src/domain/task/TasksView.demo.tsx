import type { Demo, DemoMeta } from '../../../gallery/types';
import type { PersonRecord, TaskRecord } from '@doru/domain';
import { TasksView } from './TasksView';

const tasks: TaskRecord[] = [
  {
    id: 'T1',
    text: 'Find the parish register',
    targets: [],
    priority: 'high',
    status: 'open',
  },
  {
    id: 'T2',
    text: 'Translate the 1890 census',
    targets: [{ id: 'TL2', taskId: 'T2', targetType: 'person', targetId: 'P1' }],
    priority: 'medium',
    status: 'in-progress',
  },
];

const relatedPerson: PersonRecord = {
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
};

const relatedTask: TaskRecord = {
  id: 'T3',
  text: 'Check the census entry',
  status: 'open',
  targets: [{ id: 'TL3', taskId: 'T3', targetType: 'person', targetId: 'P1' }],
};

const meta = {
  title: 'Domain/TasksView',
  component: TasksView,
  args: {
    tasks,
    persons: [],
    families: [],
    sources: [],
    places: [],
    repositories: [],
    facts: [],
    citations: [],
    media: [],
    addresses: [],
    onOpenTask: () => undefined,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 260, padding: 12 }}>
        <Story />
      </div>
    ),
  ],
} satisfies DemoMeta<typeof TasksView>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const Empty: DemoCase = {
  args: { tasks: [] },
};

export const RelatedRecord: DemoCase = {
  args: {
    tasks: [relatedTask],
    persons: [relatedPerson],
    selectedId: relatedTask.id,
  },
};
