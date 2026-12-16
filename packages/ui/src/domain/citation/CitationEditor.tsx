import { Button } from '../../atoms/button/Button';
import { useState, type ReactNode } from 'react';
import type { CitationRecord, NewRecord } from '@doru/domain';
import { cx } from '../../lib/cx';
import { nls } from '../../nls';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { Subcard } from '../../patterns/subcard/Subcard';
import { citationDraftToRecord, citationToDraft, type CitationDraft } from './citationDraft';
import { CitationFields } from './CitationFields';
import styles from './CitationEditor.module.css';

/** The full citation form, shown inline under a cited source in the sources section. */
export function CitationEditor({
  citation,
  attachments,
  onSave,
  onDelete,
  onCancel,
}: {
  citation: NewRecord<CitationRecord>;
  attachments?: ReactNode;
  onSave: (citation: NewRecord<CitationRecord>) => Promise<void>;
  onDelete?: (() => Promise<void>) | undefined;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<CitationDraft>(() => citationToDraft(citation));
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<CitationDraft>) => setDraft({ ...draft, ...patch });

  const save = async () => {
    setSaving(true);
    try {
      await onSave(citationDraftToRecord(draft, citation));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Subcard className={cx(styles['editor'])}>
      <CitationFields value={draft} onChange={set} />

      {attachments}

      <ActionBar>
        <Button variant="primary" disabled={saving} onClick={() => void save()}>
          {nls.t('features.tree.save')}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {nls.t('features.tree.fact.cancel')}
        </Button>
        {onDelete !== undefined && (
          <Button
            variant="danger"
            onClick={() => {
              void onDelete();
            }}
          >
            {nls.t('features.tree.fact.delete')}
          </Button>
        )}
      </ActionBar>
    </Subcard>
  );
}
