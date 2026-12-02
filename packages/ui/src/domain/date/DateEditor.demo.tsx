import { useState, type ComponentProps } from 'react';
import type { Demo, DemoDecorator, DemoMeta } from '../../../gallery/types';
import { DateEditor } from './DateEditor';
import { emptyDate } from '../person/draft';

function StatefulDateEditor(args: ComponentProps<typeof DateEditor>) {
  const [value, setValue] = useState(args.value);
  return <DateEditor {...args} value={value} onChange={setValue} />;
}

/** The narrow panel width where the two bounds drop below the date type. */
const narrow: DemoDecorator = (Story) => (
  <div style={{ width: 300 }}>
    <Story />
  </div>
);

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

const betweenArgs = {
  label: 'Marriage date',
  value: { ...emptyDate(), year: '1890', month: 'MAY', day: '12', kind: 'range', endYear: '1891' },
};

const fromToArgs = {
  label: 'Marriage date',
  value: { ...emptyDate(), year: '1890', kind: 'period', endYear: '1891' },
};

export const Between: DemoCase = {
  args: betweenArgs,
};

export const BetweenNarrow: DemoCase = {
  name: 'Between (narrow)',
  args: betweenArgs,
  decorators: [narrow],
};

export const FromTo: DemoCase = {
  args: fromToArgs,
};

export const FromToNarrow: DemoCase = {
  name: 'From–to (narrow)',
  args: fromToArgs,
  decorators: [narrow],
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
