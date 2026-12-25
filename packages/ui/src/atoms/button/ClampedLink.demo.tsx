import type { Demo, DemoMeta } from '../../../gallery/types';
import { ClampedLink } from './ClampedLink';

const meta = {
  title: 'Atoms/Clamped Link',
  component: ClampedLink,
  render: () => (
    <div style={{ width: 220 }}>
      <ClampedLink onClick={() => undefined}>Aleksandra Vladimirovna Romanova-Konstantinopolskaya</ClampedLink>
    </div>
  ),
} satisfies DemoMeta<typeof ClampedLink>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
