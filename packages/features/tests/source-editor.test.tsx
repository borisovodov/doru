import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { RepositoryRecord, NewRecord } from '@doru/domain';
import { emptySourceDraft } from '@doru/ui/domain';
import { SourceEditor } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function renderEditor(
  overrides: {
    onSave?: () => void;
    onCancel?: () => void;
    repositories?: NewRecord<RepositoryRecord>[];
    draft?: ReturnType<typeof emptySourceDraft>;
    onChange?: (draft: ReturnType<typeof emptySourceDraft>) => void;
    onOpenRepository?: (repositoryId: string) => void;
    repositoriesLoaded?: boolean;
  } = {},
) {
  const draft = overrides.draft ?? emptySourceDraft();
  const onChange = overrides.onChange ?? vi.fn();

  renderUi(
    <SourceEditor
      draft={draft}
      isNew
      onChange={onChange}
      repositories={overrides.repositories ?? []}
      repositoriesLoaded={overrides.repositoriesLoaded ?? true}
      onAddRepository={async () => {}}
      onOpenRepository={overrides.onOpenRepository}
      onSave={overrides.onSave ?? vi.fn()}
      onCancel={overrides.onCancel}
    />,
  );

  return { draft, onChange };
}

describe('SourceEditor', () => {
  it('renders the bibliographic fields and the header actions', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    renderEditor({ onSave, onCancel });

    expect(screen.getByLabelText(nls.t('features.tree.sources.titleField'))).toBeInTheDocument();
    for (const label of [nls.t('features.tree.source.publication')]) {
      expect(screen.getByLabelText(label).tagName).toBe('TEXTAREA');
    }
    expect(screen.getByLabelText(nls.t('features.tree.source.publicationPlace')).tagName).toBe('INPUT');

    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.create') })[0]!);
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.back') }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('reports field edits through onChange', () => {
    const { onChange } = renderEditor();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.sources.titleField')), {
      target: { value: 'Parish register' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ title: 'Parish register' }));

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.sources.authorField')), {
      target: { value: 'St Mary' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ author: 'St Mary' }));
  });

  it('hides the repository picker when there is nothing to pick', () => {
    renderEditor();

    expect(
      screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
    ).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(nls.t('features.tree.repository.newRepository'))).toBeInTheDocument();
  });

  it('hides the create and attach controls until the repository list loads', () => {
    renderEditor({ repositoriesLoaded: false });

    expect(
      screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
    ).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(nls.t('features.tree.repository.newRepository'))).not.toBeInTheDocument();
  });

  it('keeps a linked repository hidden while the list is loading', () => {
    renderEditor({
      draft: { ...emptySourceDraft(), repositoryId: 'R1' },
      repositories: [],
      repositoriesLoaded: false,
    });

    expect(
      screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
    ).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(nls.t('features.tree.repository.newRepository'))).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: nls.t('features.tree.source.repository.unlink') }),
    ).not.toBeInTheDocument();
  });

  it('keeps an unresolved repository link distinct from an empty one', () => {
    renderEditor({
      draft: { ...emptySourceDraft(), repositoryId: 'R1' },
      repositories: [],
      repositoriesLoaded: true,
    });

    expect(screen.getByText(nls.t('features.tree.repository.notFound'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.source.repository.unlink') })).toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
    ).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(nls.t('features.tree.repository.newRepository'))).not.toBeInTheDocument();
  });

  it('disables repository creation until a name is entered', () => {
    renderEditor();

    const add = screen.getByRole('button', { name: nls.t('features.tree.repository.add') });
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tree.repository.newRepository')), {
      target: { value: 'Archive' },
    });
    expect(add).toBeEnabled();
  });

  it('edits the source text and attaches a repository in two steps', async () => {
    const { onChange } = renderEditor({ repositories: [{ id: 'R1', name: 'Archive' }] });

    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.source.text') }), {
      target: { value: 'entry 14' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ text: 'entry 14' }));

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }), {
      target: { value: 'R1' },
    });
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ repositoryId: 'R1' }));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.source.repository.attach') }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ repositoryId: 'R1' })));
  });

  it('shows the linked repository row and unlinks it', () => {
    const onChange = vi.fn();
    renderEditor({
      draft: { ...emptySourceDraft(), repositoryId: 'R1' },
      repositories: [{ id: 'R1', name: 'Archive' }],
      onChange,
    });

    expect(screen.getByText('Archive')).toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository.attachExisting') }),
    ).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(nls.t('features.tree.repository.newRepository'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.source.repository.unlink') }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ repositoryId: '' }));
  });

  it('links the repository name to its tab when the host can open it', () => {
    const onOpenRepository = vi.fn();
    renderEditor({
      draft: { ...emptySourceDraft(), repositoryId: 'R1' },
      repositories: [{ id: 'R1', name: 'Archive' }],
      onOpenRepository,
    });

    const link = screen.getByRole('button', {
      name: nls.t('features.tree.source.repository.open', 'Archive'),
    });
    expect(link).toHaveTextContent('Archive');
    fireEvent.click(link);
    expect(onOpenRepository).toHaveBeenCalledWith('R1');
  });
});
