import { useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { DateTimePicker } from './DateTimePicker';
import { nls } from '../../nls';

function StatefulDateTimePicker({ initial, nullable = true }: { initial: string; nullable?: boolean }) {
  const [value, setValue] = useState(initial);
  const labels = {
    chooseDate: nls.t('ui.date.chooseDate'),
    previousMonth: nls.t('ui.date.previousMonth'),
    nextMonth: nls.t('ui.date.nextMonth'),
    today: nls.t('ui.date.today'),
    month: nls.t('ui.date.month'),
    year: nls.t('ui.date.year'),
    clear: nls.t('ui.date.clear'),
  };
  return (
    <div style={{ width: 260 }}>
      <DateTimePicker value={value} onChange={setValue} locale={nls.locale} labels={labels} nullable={nullable} />
    </div>
  );
}

const meta = {
  title: 'Atoms/DateTimePicker',
  component: DateTimePicker,
  decorators: [
    (Story) => (
      <div style={{ minHeight: 380, padding: 12 }}>
        <Story />
      </div>
    ),
  ],
} satisfies DemoMeta<typeof DateTimePicker>;

export default meta;
type DemoCase = Demo;

export const Nullable: DemoCase = {
  render: () => <StatefulDateTimePicker initial="2026-11-22T18:30" />,
};

export const Required: DemoCase = {
  render: () => <StatefulDateTimePicker initial="2026-11-22T09:00" nullable={false} />,
};
