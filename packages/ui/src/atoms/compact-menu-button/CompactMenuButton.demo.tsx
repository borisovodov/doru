import type { Demo, DemoMeta } from '../../../gallery/types';
import { Calendars } from 'lucide-react';
import { CompactMenuButton } from './CompactMenuButton';

const meta = {
  title: 'Atoms/Compact Menu Button',
  component: CompactMenuButton,
  args: {
    label: 'Calendar: Gregorian',
    icon: <Calendars size={14} aria-hidden="true" />,
    open: false,
  },
  decorators: [
    (Story) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Story />
      </div>
    ),
  ],
} satisfies DemoMeta<typeof CompactMenuButton>;

export default meta;
type DemoCase = Demo;

export const Icon: DemoCase = {};

export const Value: DemoCase = {
  args: {
    label: 'Calendar: Julian',
    value: 'JUL',
  },
};

export const Open: DemoCase = {
  args: {
    label: 'Calendar: Julian',
    value: 'JUL',
    open: true,
  },
};

export const Disabled: DemoCase = {
  args: {
    disabled: true,
  },
};
