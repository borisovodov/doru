import { useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { nls } from '../../nls';
import { DatePicker } from './DatePicker';

function StatefulDatePicker() {
  const [value, setValue] = useState<{ year: number; month: string; day: number } | undefined>({
    year: 1900,
    month: 'MAY',
    day: 12,
  });
  return (
    <DatePicker
      value={value ?? {}}
      locale={nls.locale}
      labels={{
        chooseDate: nls.t('ui.date.chooseDate'),
        previousMonth: nls.t('ui.date.previousMonth'),
        nextMonth: nls.t('ui.date.nextMonth'),
        month: nls.t('ui.date.month'),
        year: nls.t('ui.date.year'),
        today: nls.t('ui.date.today'),
      }}
      onSelect={setValue}
    />
  );
}

const meta = {
  title: 'Domain/DatePicker',
  component: DatePicker,
  render: () => <StatefulDatePicker />,
} satisfies DemoMeta<typeof DatePicker>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
