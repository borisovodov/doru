import type { FocusEventHandler, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './EditorPage.module.css';

export interface EditorPageProps {
  /** Accessible name of the editor tab. */
  label?: string;
  children: ReactNode;
  className?: string;
  /** Observes focus leaving fields inside the editor (for autosave). */
  onBlur?: FocusEventHandler<HTMLElement> | undefined;
}

/**
 * The shared layout of an entity editor tab: full editor width, with section
 * cards in one column or two on wide editors and everything else full-width.
 */
export function EditorPage({ label, children, className, onBlur }: EditorPageProps) {
  return (
    <section className={cx(styles['page'], className)} aria-label={label} onBlur={onBlur}>
      <div className={styles['columns']}>{children}</div>
    </section>
  );
}
