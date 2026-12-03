import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { RepositoryRecord } from '@doru/core';
import { emptySourceDraft } from '@doru/ui/domain';
import { SourceEditor } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function renderEditor(
  overrides: {
    onSave?: () => void;
    onCancel?: () => void;
    repositories?: RepositoryRecord[];
    draft?: ReturnType<typeof emptySourceDraft>;
    onChange?: (draft: ReturnType<typeof emptySourceDraft>) => void;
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
      onAddRepository={async () => {}}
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

    expect(screen.queryByRole('combobox', { name: nls.t('features.tree.source.repository') })).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(nls.t('features.tree.source.repository.new'))).toBeInTheDocument();
  });

  it('edits the source text and repository', () => {
    const { onChange } = renderEditor({ repositories: [{ id: 'R1', name: 'Archive' }] });

    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.source.text') }), {
      target: { value: 'entry 14' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ text: 'entry 14' }));

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.source.repository') }), {
      target: { value: 'R1' },
    });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ repositoryId: 'R1' }));
  });
});
