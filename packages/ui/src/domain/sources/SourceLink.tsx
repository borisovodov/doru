import { Button } from '../../atoms/button/Button';
import { nls } from '../../nls';
import styles from './SourceLink.module.css';

export interface SourceLinkProps {
  title: string;
  onClick: () => void;
}

/** The title link that opens a source tab from a citation row. */
export function SourceLink({ title, onClick }: SourceLinkProps) {
  return (
    <Button
      variant="link"
      size="sm"
      className={styles['link']}
      title={nls.t('features.tree.citation.openSource')}
      onClick={onClick}
    >
      <span className={styles['label']}>{title}</span>
    </Button>
  );
}
