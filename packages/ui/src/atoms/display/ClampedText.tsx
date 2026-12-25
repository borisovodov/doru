import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './display.module.css';

export interface ClampedTextProps {
  className?: string | undefined;
  children: ReactNode;
}

/** Text that wraps onto at most two lines and truncates any overflow. */
export function ClampedText({ className, children }: ClampedTextProps) {
  return <span className={cx(styles['clampedText'], className)}>{children}</span>;
}
