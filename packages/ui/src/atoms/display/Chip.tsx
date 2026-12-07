import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './display.module.css';

export type ChipVariant = 'accent' | 'neutral' | 'raised';

export interface ChipProps {
  variant?: ChipVariant;
  /** Let long content wrap instead of staying on one line. */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}

/** A small pill for tags, categories and dates. */
export function Chip({ variant = 'accent', wrap = false, className, children }: ChipProps) {
  return (
    <span className={cx(styles['chip'], styles[`chip-${variant}`], wrap && styles['chip-wrap'], className)}>
      {children}
    </span>
  );
}
