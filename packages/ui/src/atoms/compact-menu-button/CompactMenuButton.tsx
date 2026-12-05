import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from '../../lib/cx';
import { Button } from '../button/Button';
import { Tooltip, type TooltipPlacement } from '../tooltip/Tooltip';
import styles from './CompactMenuButton.module.css';

export interface CompactMenuButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'aria-label' | 'children' | 'title' | 'value'
> {
  /** Required accessible name; also rendered as the tooltip text. */
  label: string;
  /** The icon shown while the button is in its default state. */
  icon: ReactNode;
  /** The current value; when set, the button shows a compact chip instead of the icon. */
  value?: string | undefined;
  /** Whether the attached menu is open. */
  open?: boolean | undefined;
  /** Preferred tooltip side; the tooltip flips when there is no room. */
  tooltipPlacement?: TooltipPlacement | undefined;
}

/**
 * The compact menu trigger: an icon-only button in its default state and a
 * value chip with a chevron when a value is set. One button element is reused
 * across the state change, so focus survives a menu selection that replaces
 * the icon with the chip.
 */
export function CompactMenuButton({
  label,
  icon,
  value,
  open = false,
  tooltipPlacement,
  className,
  disabled,
  ...rest
}: CompactMenuButtonProps) {
  const compact = value === undefined;
  return (
    <Tooltip label={label} placement={tooltipPlacement} disabled={disabled}>
      <Button
        {...rest}
        size="sm"
        variant={open ? 'secondary' : 'ghost'}
        className={cx(compact ? styles['icon'] : styles['chip'], className)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        icon={compact ? icon : undefined}
      >
        {compact ? undefined : (
          <>
            <span className={styles['value']}>{value}</span>
            <ChevronDown size={12} aria-hidden="true" />
          </>
        )}
      </Button>
    </Tooltip>
  );
}
