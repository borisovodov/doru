import { useState, type ComponentProps } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { DateEditor } from './DateEditor';
import { emptyDate } from '../person/draft';

function StatefulDateEditor(args: ComponentProps<typeof DateEditor>) {
  const [value, setValue] = useState(args.value);
  return <DateEditor {...args} value={value} onChange={setValue} />;
}

const meta = {
  title: 'Domain/DateEditor',
  component: DateEditor,
  decorators: [
    (Story) => (
      <div style={{ minHeight: 380, paddingLeft: 80 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    label: 'Birth date',
    value: emptyDate(),
    onChange: () => undefined,
  },
  render: (args) => <StatefulDateEditor {...(args as ComponentProps<typeof StatefulDateEditor>)} />,
} satisfies DemoMeta<typeof DateEditor>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const Exact: DemoCase = {
  args: {
    value: { ...emptyDate(), year: '1900', month: 'MAY', day: '12' },
  },
};

export const About: DemoCase = {
  args: {
    value: { ...emptyDate(), year: '1850', kind: 'about' },
  },
};

export const Between: DemoCase = {
  args: {
    label: 'Marriage date',
    value: { ...emptyDate(), year: '1890', month: 'MAY', day: '12', kind: 'range', endYear: '1891' },
  },
};

export const FromTo: DemoCase = {
  args: {
    label: 'Marriage date',
    value: { ...emptyDate(), year: '1890', kind: 'period', endYear: '1891' },
  },
};

export const PhraseOnly: DemoCase = {
  args: {
    value: { ...emptyDate(), kind: 'unknown', phrase: 'after the fire' },
  },
};

export const Advanced: DemoCase = {
  args: {
    value: { ...emptyDate(), year: '44', calendar: 'julian', phrase: 'according to the chronicle' },
  },
};
