import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '../../atoms/button/Button';
import { Tooltip } from '../../atoms/tooltip/Tooltip';
import { cx } from '../../lib/cx';
import styles from './Menu.module.css';

export interface MenuButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'aria-label' | 'children' | 'title'> {
  /** Required accessible name; also rendered as the tooltip text. */
  label: string;
  icon: ReactNode;
  /** Whether the attached menu is open. */
  open?: boolean | undefined;
}

/**
 * The compact menu trigger: an icon button with a chevron that advertises the
 * popup menu. The required label names the control for assistive technology
 * and doubles as the hover tooltip.
 */
export function MenuButton({ label, icon, open = false, className, disabled, ...rest }: MenuButtonProps) {
  return (
    <Tooltip label={label} disabled={disabled}>
      <Button
        {...rest}
        size="sm"
        variant="ghost"
        className={cx(styles['trigger'], className)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        icon={icon}
      >
        <ChevronDown size={12} aria-hidden="true" className={styles['triggerChevron']} />
      </Button>
    </Tooltip>
  );
}
