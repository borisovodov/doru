import type { Demo, DemoMeta } from '../../../gallery/types';
import type { NoteRecord, NewRecord } from '@doru/domain';
import { NotesSection } from './NotesSection';

const noop = async () => undefined;

const note: NewRecord<NoteRecord> = {
  id: 'N1',
  text: 'The family moved to Tula around 1905.',
  targetType: 'person',
  targetId: 'P1',
};

const otherNote: NewRecord<NoteRecord> = {
  id: 'N2',
  text: 'The 1890 register is water-damaged; compare with the 1905 copy.',
  targetType: 'person',
  targetId: 'P1',
};

const meta = {
  title: 'Domain/NotesSection',
  component: NotesSection,
  args: {
    notes: [note],
    onAdd: noop,
    onUpdate: async () => undefined,
    onDelete: noop,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 360, padding: 12 }}>
        <Story />
      </div>
    ),
  ],
} satisfies DemoMeta<typeof NotesSection>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const Empty: DemoCase = {
  args: { notes: [] },
};

export const Multiple: DemoCase = {
  args: { notes: [note, otherNote] },
};
