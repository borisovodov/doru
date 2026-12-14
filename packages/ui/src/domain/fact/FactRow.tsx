import type { ReactNode } from 'react';
import {
  BookOpenText,
  ChevronDown,
  ChevronRight,
  Contact,
  ExternalLink,
  Image as ImageIcon,
  ListChecks,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { FactRecord } from '@doru/domain';
import { Badge } from '../../atoms/display/Badge';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Tooltip } from '../../atoms/tooltip/Tooltip';
import { cx } from '../../lib/cx';
import { AttachmentRow } from '../../patterns/row-list/RowList';
import { nls } from '../../nls';
import { factTypeLabel } from './factTypeLabels';
import type { FactAttachmentCounts } from './factSection';
import styles from './FactRow.module.css';

function CountBadge({ icon, label, count }: { icon: ReactNode; label: string; count: number }) {
  const description = `${label}: ${count}`;
  return (
    <Tooltip label={description}>
      <span className={styles['badgeAnchor']} role="img" aria-label={description}>
        <Badge icon={icon}>{count}</Badge>
      </span>
    </Tooltip>
  );
}

/**
 * One fact row shared by the events and facts sections. The row is a compact
 * type label plus attachment badges; the editable fields live in the quick
 * editor and the full tab.
 */
export function FactRow({
  fact,
  counts,
  expanded,
  removeLabel,
  onOpen,
  onToggle,
  onRemove,
  children,
}: {
  fact: FactRecord;
  counts?: FactAttachmentCounts | undefined;
  expanded: boolean;
  removeLabel: string;
  onOpen?: (() => void) | undefined;
  onToggle: () => void;
  onRemove: () => void;
  children?: ReactNode;
}) {
  return (
    <AttachmentRow
      value={
        <button
          type="button"
          className={cx(styles['row'], expanded && styles['expanded'])}
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <span className={styles['chevron']} aria-hidden="true">
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </span>
          <span className={styles['type']}>{factTypeLabel(fact.type)}</span>
          {counts !== undefined && (
            <span className={styles['badges']}>
              {counts.notes > 0 && (
                <CountBadge
                  icon={<StickyNote size={11} aria-hidden="true" />}
                  label={nls.t('features.tree.notes.title')}
                  count={counts.notes}
                />
              )}
              {counts.sources > 0 && (
                <CountBadge
                  icon={<BookOpenText size={11} aria-hidden="true" />}
                  label={nls.t('features.tree.sources.title')}
                  count={counts.sources}
                />
              )}
              {counts.media > 0 && (
                <CountBadge
                  icon={<ImageIcon size={11} aria-hidden="true" />}
                  label={nls.t('features.tree.media.title')}
                  count={counts.media}
                />
              )}
              {counts.contacts > 0 && (
                <CountBadge
                  icon={<Contact size={11} aria-hidden="true" />}
                  label={nls.t('features.tree.contacts.title')}
                  count={counts.contacts}
                />
              )}
              {counts.tasks > 0 && (
                <CountBadge
                  icon={<ListChecks size={11} aria-hidden="true" />}
                  label={nls.t('features.tasks.title')}
                  count={counts.tasks}
                />
              )}
            </span>
          )}
        </button>
      }
      actions={
        <>
          {onOpen !== undefined && (
            <IconButton
              size="sm"
              label={nls.t('features.tree.fact.open')}
              icon={<ExternalLink size={14} aria-hidden="true" />}
              onClick={onOpen}
            />
          )}
          <IconButton size="sm" label={removeLabel} icon={<Trash2 size={14} aria-hidden="true" />} onClick={onRemove} />
        </>
      }
    >
      {children}
    </AttachmentRow>
  );
}
