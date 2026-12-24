import { InlineError, useAutoFocusSelect } from '@doru/ui';
import { useState, type ReactNode } from 'react';
import { Input } from '@doru/ui';
import { Textarea } from '@doru/ui';
import { SectionCard } from '@doru/ui';
import { Field, FieldGrid } from '@doru/ui';
import { AttachExisting, AttachmentRow, IconButton, RowList } from '@doru/ui';
import { BookOpenText, Unlink } from 'lucide-react';
import type { NewRecord, RepositoryRecord } from '@doru/domain';
import { normalizeText } from '@doru/domain';
import { nls } from '../nls';
import '../sidebar/sidebar.css';
import './SourceEditor.css';
import { DateEditor } from '@doru/ui/domain';
import { Button } from '@doru/ui';
import { EntityViewCard } from '@doru/ui';
import { compareRepositoriesByLabel, entityUnnamedLabel, repositoryLabel, type SourceDraft } from '@doru/ui/domain';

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
  repositoriesLoaded = true,
  onAddRepository,
  onOpenRepository,
  onSave,
  onCancel,
  notice,
}: {
  draft: SourceDraft;
  /** A draft that has not been saved yet; affects the header placeholder. */
  isNew?: boolean;
  onChange: (draft: SourceDraft) => void;
  repositories: NewRecord<RepositoryRecord>[];
  /** False while the repository list is still loading. */
  repositoriesLoaded?: boolean;
  onAddRepository: (repository: NewRecord<RepositoryRecord>) => Promise<void>;
  /** Opens the linked repository tab when the host wires it. */
  onOpenRepository?: ((repositoryId: string) => void) | undefined;
  onSave: () => void;
  onCancel?: (() => void) | undefined;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
}) {
  const titleRef = useAutoFocusSelect<HTMLInputElement>(isNew);
  const set = (patch: Partial<SourceDraft>) => onChange({ ...draft, ...patch });

  const authorText = normalizeText(draft.author, 'author') ?? '';
  const publicationText = normalizeText(draft.publication, 'publication') ?? '';
  const titleText = normalizeText(draft.title, 'title') ?? '';
  const abbreviationText = normalizeText(draft.abbreviation, 'abbreviation') ?? '';
  const subtitle = [authorText, publicationText].filter((part) => part !== '').join(' · ');
  const displayTitle =
    titleText !== '' ? titleText : isNew ? nls.t('features.tree.source.newSource') : entityUnnamedLabel('source');
  const selectedRepository = repositories.find((repository) => repository.id === draft.repositoryId);
  const repositoryUnresolved = draft.repositoryId !== '' && selectedRepository === undefined;
  const selectedRepositoryLabel = selectedRepository !== undefined ? repositoryLabel(selectedRepository) : '';
  const sortedRepositories = [...repositories].sort(compareRepositoriesByLabel);

  return (
    <>
      <EntityViewCard
        media={<BookOpenText size={20} aria-hidden="true" />}
        title={displayTitle}
        subtitle={
          <>
            {subtitle !== '' ? subtitle : null}
            {subtitle !== '' && abbreviationText !== '' ? <br /> : null}
            {abbreviationText !== '' ? abbreviationText : null}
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
        {selectedRepository !== undefined ? (
          <RowList>
            <AttachmentRow
              value={
                onOpenRepository === undefined ? (
                  <span className="source-repository-label">{selectedRepositoryLabel}</span>
                ) : (
                  <Button
                    variant="link"
                    size="sm"
                    className="source-repository-link"
                    aria-label={nls.t('features.tree.source.repository.open', selectedRepositoryLabel)}
                    onClick={() => onOpenRepository(selectedRepository.id)}
                  >
                    <span className="source-repository-label">{selectedRepositoryLabel}</span>
                  </Button>
                )
              }
              actions={
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.source.repository.unlink')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => set({ repositoryId: '' })}
                />
              }
            />
          </RowList>
        ) : !repositoriesLoaded ? null : repositoryUnresolved ? (
          <RowList>
            <AttachmentRow
              value={nls.t('features.tree.repository.notFound')}
              actions={
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.source.repository.unlink')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => set({ repositoryId: '' })}
                />
              }
            />
          </RowList>
        ) : (
          <>
            <div className="source-actions">
              <NewRepositoryInput onAddRepository={onAddRepository} />
            </div>
            <AttachExisting
              label={nls.t('features.tree.source.repository.attachExisting')}
              actionLabel={nls.t('features.tree.source.repository.attach')}
              options={sortedRepositories.map((repository) => ({
                id: repository.id,
                label: repositoryLabel(repository),
              }))}
              onAttach={async (repositoryId) => {
                set({ repositoryId });
              }}
            />
          </>
        )}
      </SectionCard>
    </>
  );
}

/** Creates a repository by name only — the full repository editor comes later. */
function NewRepositoryInput({
  onAddRepository,
}: {
  onAddRepository: (repository: NewRecord<RepositoryRecord>) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);
  const create = async () => {
    const repositoryName = normalizeText(name, 'name');
    if (repositoryName === undefined) {
      return;
    }
    setFailed(false);
    try {
      await onAddRepository({ id: crypto.randomUUID(), name: repositoryName });
      setName('');
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="source-sub-row new-repository">
      <Input
        placeholder={nls.t('features.tree.repository.newRepository')}
        value={name}
        onChange={(event) => {
          setFailed(false);
          setName(event.target.value);
        }}
      />
      <Button variant="secondary" disabled={normalizeText(name, 'name') === undefined} onClick={() => void create()}>
        {nls.t('features.tree.repository.add')}
      </Button>
      {failed ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </div>
  );
}
