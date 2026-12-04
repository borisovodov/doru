import { InlineError, useAutoFocusSelect } from '@doru/ui';
import { useState, type ReactNode } from 'react';
import { Input } from '@doru/ui';
import { Select, Textarea } from '@doru/ui';
import { SectionCard } from '@doru/ui';
import { Field, FieldGrid } from '@doru/ui';
import { BookOpenText } from 'lucide-react';
import type { RepositoryRecord } from '@doru/core';
import { nls } from '../nls';
import '../sidebar/sidebar.css';
import './SourceEditor.css';
import { DateEditor } from '@doru/ui/domain';
import { Button } from '@doru/ui';
import { EntityViewCard } from '@doru/ui';
import { type SourceDraft } from '@doru/ui/domain';

/**
 * The full source form: bibliographic details, publication, the source text
 * and the one repository that holds it. The save/cancel/delete actions live
 * on the card, like the person editor.
 */
export function SourceEditor({
  draft,
  isNew = false,
  onChange,
  repositories,
  onAddRepository,
  onSave,
  onCancel,
  notice,
}: {
  draft: SourceDraft;
  /** A draft that has not been saved yet; affects the header placeholder. */
  isNew?: boolean;
  onChange: (draft: SourceDraft) => void;
  repositories: RepositoryRecord[];
  onAddRepository: (repository: RepositoryRecord) => Promise<void>;
  onSave: () => void;
  onCancel?: (() => void) | undefined;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
}) {
  const titleRef = useAutoFocusSelect<HTMLInputElement>(isNew);
  const set = (patch: Partial<SourceDraft>) => onChange({ ...draft, ...patch });

  const subtitle = [draft.author.trim(), draft.publication.trim()].filter((part) => part !== '').join(' · ');
  const displayTitle =
    draft.title.trim() !== '' ? draft.title.trim() : isNew ? nls.t('features.tree.source.newSource') : '—';

  return (
    <>
      <EntityViewCard
        media={<BookOpenText size={20} aria-hidden="true" />}
        title={displayTitle}
        subtitle={
          <>
            {subtitle !== '' ? subtitle : null}
            {subtitle !== '' && draft.abbreviation.trim() !== '' ? <br /> : null}
            {draft.abbreviation.trim() !== '' ? draft.abbreviation.trim() : null}
          </>
        }
        actions={
          isNew ? (
            <>
              <Button variant="primary" size="sm" data-autosave-skip="true" onClick={onSave}>
                {nls.t('features.tree.create')}
              </Button>
              {onCancel && (
                <Button variant="secondary" size="sm" data-autosave-skip="true" onClick={onCancel}>
                  {nls.t('features.tree.back')}
                </Button>
              )}
            </>
          ) : undefined
        }
      />
      {notice}

      <SectionCard title={nls.t('features.tree.source.details')}>
        <Field label={nls.t('features.tree.sources.titleField')}>
          <Input ref={titleRef} value={draft.title} onChange={(event) => set({ title: event.target.value })} />
        </Field>
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.sources.authorField')}>
            <Input value={draft.author} onChange={(event) => set({ author: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.source.abbreviation')}>
            <Input value={draft.abbreviation} onChange={(event) => set({ abbreviation: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.source.agency')}>
            <Input value={draft.agency} onChange={(event) => set({ agency: event.target.value })} />
          </Field>
        </FieldGrid>
        <Field label={nls.t('features.tree.source.publication')}>
          <Textarea rows={2} value={draft.publication} onChange={(event) => set({ publication: event.target.value })} />
        </Field>
        <DateEditor
          label={nls.t('features.tree.source.publicationDate')}
          value={draft.publicationDate}
          onChange={(publicationDate) => set({ publicationDate })}
        />
        <Field label={nls.t('features.tree.source.publicationPlace')}>
          <Input value={draft.publicationPlace} onChange={(event) => set({ publicationPlace: event.target.value })} />
        </Field>
      </SectionCard>

      <SectionCard title={nls.t('features.tree.source.text')}>
        <Textarea
          aria-label={nls.t('features.tree.source.text')}
          rows={3}
          value={draft.text}
          onChange={(event) => set({ text: event.target.value })}
        />
      </SectionCard>

      <SectionCard title={nls.t('features.tree.source.repository')}>
        {repositories.length > 0 ? (
          <Select
            aria-label={nls.t('features.tree.source.repository')}
            value={draft.repositoryId}
            onChange={(event) => set({ repositoryId: event.target.value })}
          >
            <option value="">{nls.t('features.tree.source.repository.none')}</option>
            {repositories.map((repository) => (
              <option key={repository.id} value={repository.id}>
                {repository.name}
              </option>
            ))}
          </Select>
        ) : null}
        <div className="source-actions">
          <NewRepositoryInput onAddRepository={onAddRepository} />
        </div>
      </SectionCard>
    </>
  );
}

/** Creates a repository by name only — the full repository editor comes later. */
function NewRepositoryInput({ onAddRepository }: { onAddRepository: (repository: RepositoryRecord) => Promise<void> }) {
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);
  const create = async () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      return;
    }
    setFailed(false);
    try {
      await onAddRepository({ id: crypto.randomUUID(), name: trimmed });
      setName('');
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="source-sub-row new-repository">
      <Input
        placeholder={nls.t('features.tree.source.repository.new')}
        value={name}
        onChange={(event) => {
          setFailed(false);
          setName(event.target.value);
        }}
      />
      <Button variant="secondary" onClick={() => void create()}>
        {nls.t('features.tree.source.repository.create')}
      </Button>
      {failed ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </div>
  );
}
