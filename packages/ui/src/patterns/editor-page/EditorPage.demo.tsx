import type { Demo, DemoMeta } from '../../../gallery/types';
import { EditorPage } from './EditorPage';
import { SectionCard } from '../section-card/SectionCard';

const meta = {
  title: 'Patterns/EditorPage',
  component: EditorPage,
  args: {
    children: <SectionCard title="Details">Editor content</SectionCard>,
  },
} satisfies DemoMeta<typeof EditorPage>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const TwoColumns: DemoCase = {
  render: () => (
    <div style={{ width: 1200 }}>
      <EditorPage label="Editor">
        <SectionCard title="Details">
          <p style={{ margin: 0 }}>A tall section with several lines of editor content.</p>
          <p style={{ margin: 0 }}>Another line to show how short cards keep flowing.</p>
          <p style={{ margin: 0 }}>The next card starts right below it in the same column.</p>
          <p style={{ margin: 0 }}>And the right column stacks independently.</p>
        </SectionCard>
        <SectionCard title="Events">No events yet.</SectionCard>
        <SectionCard title="Sources">No sources yet.</SectionCard>
        <SectionCard title="Notes">No notes yet.</SectionCard>
        <SectionCard title="Tasks">No tasks yet.</SectionCard>
      </EditorPage>
    </div>
  ),
};
