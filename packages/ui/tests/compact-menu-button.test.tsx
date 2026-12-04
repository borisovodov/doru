import { createRef } from 'react';
import { Calendars } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { CompactMenuButton } from '../src/atoms/compact-menu-button/CompactMenuButton';
import { renderUi } from '../../../test/ui/harness';

afterEach(() => {
  vi.useRealTimers();
});

describe('CompactMenuButton', () => {
  it('renders an icon-only menu trigger with the label as its accessible name', () => {
    renderUi(<CompactMenuButton label="Calendar: Gregorian" icon={<Calendars aria-hidden="true" />} />);

    const trigger = screen.getByRole('button', { name: 'Calendar: Gregorian' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveTextContent('JUL');
  });

  it('shows the value chip on the same button and keeps focus', () => {
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = renderUi(
      <CompactMenuButton ref={ref} label="Calendar: Gregorian" icon={<Calendars aria-hidden="true" />} />,
    );
    const trigger = screen.getByRole('button', { name: 'Calendar: Gregorian' });
    trigger.focus();
    expect(trigger).toHaveFocus();

    rerender(
      <CompactMenuButton ref={ref} label="Calendar: Julian" icon={<Calendars aria-hidden="true" />} value="JUL" />,
    );

    const updated = screen.getByRole('button', { name: 'Calendar: Julian' });
    expect(updated).toBe(trigger);
    expect(updated).toHaveTextContent('JUL');
    expect(updated).toHaveFocus();
    expect(ref.current).toBe(updated);
  });

  it('shows the label as the tooltip', () => {
    vi.useFakeTimers();
    renderUi(<CompactMenuButton label="Calendar: Gregorian" icon={<Calendars aria-hidden="true" />} />);

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Calendar: Gregorian' }));
    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(screen.getByRole('tooltip')).toHaveTextContent('Calendar: Gregorian');
  });

  it('renders the open state as an expanded menu trigger', () => {
    renderUi(<CompactMenuButton label="Calendar: Julian" icon={<Calendars aria-hidden="true" />} value="JUL" open />);

    const trigger = screen.getByRole('button', { name: 'Calendar: Julian' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });
});
