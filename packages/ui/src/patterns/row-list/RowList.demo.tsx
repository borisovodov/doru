import type { Demo, DemoMeta } from '../../../gallery/types';
import { Pencil, Trash2 } from 'lucide-react';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { nls } from '../../nls';
import { AttachmentRow, RowList } from './RowList';

const meta = {
  title: 'Patterns/RowList',
  component: RowList,
  args: {
    children: (
      <>
        <AttachmentRow
          kind="UID"
          value="550e8400-e29b-41d4-a716-446655440000"
          actions={
            <>
              <IconButton label={nls.t('gallery.demo.edit')} size="sm" icon={<Pencil size={13} />} />
              <IconButton label={nls.t('gallery.demo.delete')} size="sm" icon={<Trash2 size={13} />} />
            </>
          }
        />
        <AttachmentRow kind="SOSA" value="12345" />
      </>
    ),
  },
} satisfies DemoMeta<typeof RowList>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const MultilineWithDetails: DemoCase = {
  args: {
    children: (
      <>
        <AttachmentRow
          kind="NOTE"
          value="A longer note that wraps onto a second line instead of being truncated with an ellipsis."
          actions={
            <>
              <IconButton label={nls.t('gallery.demo.edit')} size="sm" icon={<Pencil size={13} />} />
              <IconButton label={nls.t('gallery.demo.delete')} size="sm" icon={<Trash2 size={13} />} />
            </>
          }
        >
          <p style={{ margin: 0, color: 'var(--doru-fg-muted)' }}>Expanded details under the row.</p>
        </AttachmentRow>
        <AttachmentRow
          kind="UID"
          truncate
          value="A very long plain-text value that stays on one line and ends with an ellipsis."
        />
        <AttachmentRow kind="SOSA" value="12345" />
      </>
    ),
  },
};
