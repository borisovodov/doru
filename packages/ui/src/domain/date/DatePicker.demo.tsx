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
        chooseDate: nls.t('features.tree.date.chooseDate'),
        previousMonth: nls.t('features.tree.date.previousMonth'),
        nextMonth: nls.t('features.tree.date.nextMonth'),
        month: nls.t('features.tree.date.month'),
        year: nls.t('features.tree.date.year'),
        today: nls.t('features.tree.date.today'),
        clear: nls.t('features.tree.date.clearDate'),
      }}
      onSelect={setValue}
      onClear={() => setValue(undefined)}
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
