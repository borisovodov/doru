import { useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { DatePicker } from './DatePicker';
import { nls } from '../../nls';

const labels = {
  chooseDate: nls.t('features.tree.date.chooseDate'),
  previousMonth: nls.t('features.tree.date.previousMonth'),
  nextMonth: nls.t('features.tree.date.nextMonth'),
  today: nls.t('features.tree.date.today'),
  clear: nls.t('features.tree.date.clearDate'),
  month: nls.t('features.tree.date.month'),
  year: nls.t('features.tree.date.year'),
};

function StatefulDatePicker({ initialOpen = false }: { initialOpen?: boolean }) {
  const [selected, setSelected] = useState<Date | undefined>(new Date(1850, 2, 4));
  return (
    <div style={{ minHeight: 360 }}>
      <DatePicker
        visibleMonth={{ year: 1850, month: 2 }}
        selected={selected}
        locale={nls.locale}
        labels={labels}
        initialOpen={initialOpen}
        onSelect={setSelected}
        onClear={() => setSelected(undefined)}
      />
    </div>
  );
}

const meta = {
  title: 'Domain/DatePicker',
  component: DatePicker,
  render: () => <StatefulDatePicker />,
} satisfies DemoMeta<typeof DatePicker>;

export default meta;
type DemoCase = Demo;

export const Closed: DemoCase = {};

export const Open: DemoCase = {
  render: () => <StatefulDatePicker initialOpen />,
};
