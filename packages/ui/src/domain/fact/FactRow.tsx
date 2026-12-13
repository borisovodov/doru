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
import { cx } from '../../lib/cx';
import { AttachmentRow } from '../../patterns/row-list/RowList';
import { nls } from '../../nls';
import { factTypeLabel } from './factTypeLabels';
import type { FactAttachmentCounts } from './factSection';
import styles from './FactRow.module.css';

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
        <div className={cx(styles['row'], expanded && styles['expanded'])} onClick={onToggle}>
          <span className={styles['chevron']} aria-hidden="true">
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </span>
          <span className={styles['type']}>{factTypeLabel(fact.type)}</span>
          {counts !== undefined && (
            <span className={styles['badges']}>
              {counts.notes > 0 && (
                <Badge
                  icon={<StickyNote size={11} aria-hidden="true" />}
                  title={`${nls.t('features.tree.notes.title')}: ${counts.notes}`}
                >
                  {counts.notes}
                </Badge>
              )}
              {counts.sources > 0 && (
                <Badge
                  icon={<BookOpenText size={11} aria-hidden="true" />}
                  title={`${nls.t('features.tree.sources.title')}: ${counts.sources}`}
                >
                  {counts.sources}
                </Badge>
              )}
              {counts.media > 0 && (
                <Badge
                  icon={<ImageIcon size={11} aria-hidden="true" />}
                  title={`${nls.t('features.tree.media.title')}: ${counts.media}`}
                >
                  {counts.media}
                </Badge>
              )}
              {counts.contacts > 0 && (
                <Badge
                  icon={<Contact size={11} aria-hidden="true" />}
                  title={`${nls.t('features.tree.contacts.title')}: ${counts.contacts}`}
                >
                  {counts.contacts}
                </Badge>
              )}
              {counts.tasks > 0 && (
                <Badge
                  icon={<ListChecks size={11} aria-hidden="true" />}
                  title={`${nls.t('features.tasks.title')}: ${counts.tasks}`}
                >
                  {counts.tasks}
                </Badge>
              )}
            </span>
          )}
        </div>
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
