import { Button } from '../../atoms/button/Button';
import { useState, type ReactNode } from 'react';
import type { CitationRecord } from '@doru/domain';
import { nls } from '../../nls';
import { citationDraftToRecord, citationToDraft, type CitationDraft } from './citationDraft';
import { CitationFields } from './CitationFields';
import './CitationEditor.css';

/** The full citation form, shown inline under a cited source in the sources section. */
export function CitationEditor({
  citation,
  attachments,
  onSave,
  onDelete,
  onCancel,
}: {
  citation: CitationRecord;
  attachments?: ReactNode;
  onSave: (citation: CitationRecord) => Promise<void>;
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
    <div className="citation-editor">
      <CitationFields value={draft} onChange={set} />

      {attachments}

      <div className="citation-actions">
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
      </div>
    </div>
  );
}
