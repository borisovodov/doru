import { useRef, useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import { nls } from '../../nls';
import { Input } from '../form/Input';
import { ClearButton } from './ClearButton';

function StatefulClearButton() {
  const [value, setValue] = useState('12.05.1900');
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: 220 }}>
      <Input ref={inputRef} value={value} onChange={(event) => setValue(event.target.value)} />
      {value !== '' && (
        <ClearButton size="sm" label={nls.t('ui.date.clear')} focusRef={inputRef} onClear={() => setValue('')} />
      )}
    </div>
  );
}

const meta = {
  title: 'Atoms/ClearButton',
  component: ClearButton,
  render: () => <StatefulClearButton />,
} satisfies DemoMeta<typeof ClearButton>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};
