import { Button } from '../../atoms/button/Button';
import { useState, type ReactNode } from 'react';
import type { CitationRecord } from '@doru/core';
import { nls } from '../../nls';
import { citationDraftToRecord, citationToDraft, type CitationDraft } from './citationDraft';
import { CITATION_QUALITY_OPTIONS } from './quality';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import './CitationEditor.css';

/** The full citation form, shown inline under a cited source in the person's sources section. */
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
      <FieldGrid columns={2}>
        <Field label={nls.t('features.tree.citation.page')}>
          <Input value={draft.page} onChange={(event) => set({ page: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.citation.quality')}>
          <Select value={draft.quality} onChange={(event) => set({ quality: event.target.value })}>
            <option value="">{nls.t('features.tree.citation.quality.unset')}</option>
            {CITATION_QUALITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {nls.t(option.labelKey)}
              </option>
            ))}
            {draft.quality !== '' && !CITATION_QUALITY_OPTIONS.some((option) => option.value === draft.quality) && (
              <option value={draft.quality}>{draft.quality}</option>
            )}
          </Select>
        </Field>
      </FieldGrid>

      <Field label={nls.t('features.tree.citation.texts')}>
        <Textarea rows={3} value={draft.text} onChange={(event) => set({ text: event.target.value })} />
      </Field>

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
