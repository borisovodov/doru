import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { ClampedText } from '../display/ClampedText';
import { Button } from './Button';
import styles from './ClampedLink.module.css';

export interface ClampedLinkProps {
  children: ReactNode;
  onClick: () => void;
  /** Accessible name when the visible label needs context. */
  ariaLabel?: string | undefined;
  /** Tooltip text, when the host supplies one. */
  title?: string | undefined;
  className?: string | undefined;
}

/** A link-style action whose label wraps onto at most two lines. */
export function ClampedLink({ children, onClick, ariaLabel, title, className }: ClampedLinkProps) {
  return (
    <Button
      variant="link"
      size="sm"
      className={cx(styles['link'], className)}
      aria-label={ariaLabel}
      title={title}
      onClick={onClick}
    >
      <ClampedText>{children}</ClampedText>
    </Button>
  );
}
