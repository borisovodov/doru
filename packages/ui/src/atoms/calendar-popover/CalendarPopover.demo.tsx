import { useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { nls } from '../../nls';
import { CalendarPopover } from './CalendarPopover';

function StatefulCalendarPopover() {
  const [value, setValue] = useState(() => new Date(1900, 4, 12));
  return (
    <CalendarPopover
      value={value}
      locale={nls.locale}
      labels={{
        chooseDate: nls.t('ui.date.chooseDate'),
        previousMonth: nls.t('ui.date.previousMonth'),
        nextMonth: nls.t('ui.date.nextMonth'),
        today: nls.t('ui.date.today'),
        month: nls.t('ui.date.month'),
        year: nls.t('ui.date.year'),
      }}
      onSelect={setValue}
    />
  );
}

const meta = {
  title: 'Atoms/CalendarPopover',
  component: CalendarPopover,
  decorators: [
    (Story) => (
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'flex-end',
          width: 280,
          minHeight: 380,
        }}
      >
        <Story />
      </div>
    ),
  ],
  render: () => <StatefulCalendarPopover />,
} satisfies DemoMeta<typeof CalendarPopover>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
