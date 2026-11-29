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
  args: {
    label: 'Birth date',
    value: emptyDate(),
    onChange: () => undefined,
  },
  render: (args) => <StatefulDateEditor {...(args as ComponentProps<typeof StatefulDateEditor>)} />,
} satisfies DemoMeta<typeof DateEditor>;

export default meta;
type DemoCase = Demo;

export const Empty: DemoCase = {};

export const Exact: DemoCase = {
  args: {
    value: { ...emptyDate(), year: '1900', month: 'MAY', day: '12' },
  },
};

export const About: DemoCase = {
  args: {
    label: 'Death date',
    value: { ...emptyDate(), year: '1850', kind: 'about' },
  },
};

export const Between: DemoCase = {
  args: {
    label: 'Marriage date',
    value: { ...emptyDate(), year: '1900', endYear: '1910', kind: 'range' },
  },
};

export const Period: DemoCase = {
  args: {
    label: 'Occupation',
    value: { ...emptyDate(), year: '1900', endYear: '1910', kind: 'period' },
  },
};

export const PhraseOnly: DemoCase = {
  args: {
    value: { ...emptyDate(), kind: 'unknown', phrase: 'after the fire' },
  },
};

export const Advanced: DemoCase = {
  args: {
    label: 'Birth date',
    value: {
      ...emptyDate(),
      year: '44',
      calendar: 'julian',
      epoch: 'BCE',
      phrase: 'early spring',
    },
  },
};

export const WithCalendar: DemoCase = {
  args: {
    label: 'Death date',
    value: { ...emptyDate(), year: '1850', month: 'MAR', day: '4' },
  },
};
