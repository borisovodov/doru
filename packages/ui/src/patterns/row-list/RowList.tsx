import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './RowList.module.css';

export interface RowListProps {
  className?: string;
  children: ReactNode;
}

/** A compact list of attachment rows, separated by hairlines. */
export function RowList({ className, children }: RowListProps) {
  return <ul className={cx(styles['list'], className)}>{children}</ul>;
}

export interface AttachmentRowProps {
  kind?: string;
  value: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Use a div when the row is nested inside another list item. */
  as?: 'li' | 'div';
  /** Keep the value on one line and truncate it with an ellipsis. Use only for plain text: a link or button inside a truncated value loses its underline/focus ring. */
  truncate?: boolean;
  /** Content rendered under the row, inside the same bordered item. */
  children?: ReactNode;
}

/** One kind/value row with its edit and remove actions. */
export function AttachmentRow({
  kind,
  value,
  actions,
  className,
  as = 'li',
  truncate = false,
  children,
}: AttachmentRowProps) {
  const Tag = as;
  return (
    <Tag className={cx(styles['row'], truncate && styles['truncate'], className)}>
      <div className={styles['line']}>
        {kind ? <span className={styles['kind']}>{kind}</span> : null}
        <div className={styles['value']}>{value}</div>
        {actions ? <div className={styles['actions']}>{actions}</div> : null}
      </div>
      {children ? <div className={styles['details']}>{children}</div> : null}
    </Tag>
  );
}
