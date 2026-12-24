import { Button } from '../../atoms/button/Button';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { InlineError } from '../../atoms/feedback/InlineError';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SourceLink } from './SourceLink';
import { useRef, useState, type ReactNode } from 'react';
import { Pencil, Plus, Unlink } from 'lucide-react';
import type { CitationDetails, CitationRecord, NewRecord, SourceRecord } from '@doru/domain';
import { normalizeMultilineText, normalizeText } from '@doru/domain';
import { nls } from '../../nls';
import { CitationEditor, CitationFields, type CitationFieldValues } from '../citation';
import { citationLabel, compareCitationsByLabel, compareSourcesByLabel, sourceLabel } from '../labels';
import styles from './SourcesSection.module.css';

interface SourcesSectionProps {
  sectionTitle?: string | undefined;
  targetType: string;
  targetId: string;
  sources: NewRecord<SourceRecord>[];
  citations: NewRecord<CitationRecord>[];
  refresh: () => Promise<void>;
  onAddSource: (
    source: NewRecord<SourceRecord>,
    targetType: string,
    targetId: string,
    citation?: CitationDetails,
  ) => Promise<void>;
  onAttachSource: (sourceId: string, targetType: string, targetId: string, citation?: CitationDetails) => Promise<void>;
  onDetachCitation: (citationId: string) => Promise<void>;
  onUpdateCitation: (before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>) => Promise<void>;
  onOpenSource: (sourceId: string) => void;
  renderCitationAttachments?: ((citation: NewRecord<CitationRecord>) => ReactNode) | undefined;
}

const emptyCitationFields = (): CitationFieldValues => ({ page: '', text: '', quality: '' });

/** Stored citation fields of the add form; blank values stay absent. */
function citationDetails(fields: CitationFieldValues): CitationDetails | undefined {
  const page = normalizeText(fields.page, 'page');
  const text = normalizeMultilineText(fields.text, 'text');
  const details: CitationDetails = {
    ...(page !== undefined ? { page } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(fields.quality !== '' ? { quality: fields.quality } : {}),
  };
  return details.page === undefined && details.text === undefined && details.quality === undefined
    ? undefined
    : details;
}

export function SourcesSection({
  sectionTitle,
  targetType,
  targetId,
  sources,
  citations,
  refresh,
  onAddSource,
  onAttachSource,
  onDetachCitation,
  onUpdateCitation,
  onOpenSource,
  renderCitationAttachments,
}: SourcesSectionProps) {
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [citation, setCitation] = useState<CitationFieldValues>(emptyCitationFields);
  const [sourceError, setSourceError] = useState(false);
  const [adding, setAdding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const resetForm = () => {
    setSelectedSourceId('');
    setTitle('');
    setAuthor('');
    setCitation(emptyCitationFields());
    setSourceError(false);
  };

  const closeForm = () => {
    resetForm();
    setAdding(false);
  };

  const add = async () => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSourceError(false);
    try {
      if (selectedSourceId === '') {
        const titleText = normalizeText(title, 'title');
        const authorText = normalizeText(author, 'author');
        const source = {
          id: crypto.randomUUID(),
          ...(titleText !== undefined ? { title: titleText } : {}),
          ...(authorText !== undefined ? { author: authorText } : {}),
        };
        await onAddSource(source, targetType, targetId, citationDetails(citation));
      } else {
        await onAttachSource(selectedSourceId, targetType, targetId, citationDetails(citation));
      }
      closeForm();
      await refresh();
    } catch {
      setSourceError(true);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const detach = async (citationId: string) => {
    await onDetachCitation(citationId);
    if (expandedId === citationId) {
      setExpandedId(null);
    }
    await refresh();
  };

  const saveCitation = async (before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>) => {
    await onUpdateCitation(before, after);
    setExpandedId(null);
    await refresh();
  };

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const sortedCitations = [...citations].sort((left, right) => compareCitationsByLabel(left, right, sourceById));
  const sortedSources = [...sources].sort(compareSourcesByLabel);

  return (
    <SectionCard title={sectionTitle ?? nls.t('features.tree.sources.citationsTitle')}>
      {citations.length === 0 && <EmptyText>{nls.t('features.tree.sources.empty')}</EmptyText>}
      <RowList>
        {sortedCitations.map((citation) => (
          <AttachmentRow
            key={citation.id}
            value={
              <SourceLink title={citationLabel(citation, sourceById)} onClick={() => onOpenSource(citation.sourceId)} />
            }
            actions={
              <>
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.citation.edit')}
                  icon={<Pencil size={13} aria-hidden="true" />}
                  onClick={() => setExpandedId(expandedId === citation.id ? null : citation.id)}
                />
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.sources.detach')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => void detach(citation.id)}
                />
              </>
            }
          >
            {expandedId === citation.id && (
              <CitationEditor
                citation={citation}
                attachments={renderCitationAttachments?.(citation)}
                onSave={(after) => saveCitation(citation, after)}
                onDelete={async () => {
                  await onDetachCitation(citation.id);
                  setExpandedId(null);
                }}
                onCancel={() => setExpandedId(null)}
              />
            )}
          </AttachmentRow>
        ))}
      </RowList>
      {adding ? (
        <fieldset className={styles['sourcesNew']} disabled={submitting}>
          <Field label={nls.t('features.tree.sources.sourceField')}>
            <Select
              value={selectedSourceId}
              onChange={(event) => {
                setSourceError(false);
                setSelectedSourceId(event.target.value);
              }}
            >
              <option value="">{nls.t('features.tree.sources.add')}</option>
              {sortedSources.map((source) => (
                <option key={source.id} value={source.id}>
                  {sourceLabel(source)}
                </option>
              ))}
            </Select>
          </Field>
          {selectedSourceId === '' ? (
            <FieldGrid columns={2}>
              <Field label={nls.t('features.tree.sources.newTitleField')}>
                <Input
                  value={title}
                  onChange={(event) => {
                    setSourceError(false);
                    setTitle(event.target.value);
                  }}
                />
              </Field>
              <Field label={nls.t('features.tree.sources.authorField')}>
                <Input
                  value={author}
                  onChange={(event) => {
                    setSourceError(false);
                    setAuthor(event.target.value);
                  }}
                />
              </Field>
            </FieldGrid>
          ) : null}
          <CitationFields value={citation} onChange={(patch) => setCitation({ ...citation, ...patch })} />
          <div className={styles['sourcesNewActions']}>
            <Button variant="primary" onClick={() => void add()}>
              {nls.t('features.tree.sources.addCitation')}
            </Button>
            <Button variant="secondary" onClick={closeForm}>
              {nls.t('features.tree.fact.cancel')}
            </Button>
          </div>
        </fieldset>
      ) : (
        <div className={styles['sourcesAddTrigger']}>
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus size={13} aria-hidden="true" />
            {nls.t('features.tree.sources.addCitation')}
          </Button>
        </div>
      )}
      {sourceError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </SectionCard>
  );
}
