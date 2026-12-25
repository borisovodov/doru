import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { CitationRecord, NewRecord } from '@doru/domain';
import { CitationAttachments } from '../src/attachments';
import type { AttachmentsApi } from '../src/person/types';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function apiStub(overrides: Partial<AttachmentsApi> = {}): AttachmentsApi {
  return stubApi<AttachmentsApi>({
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    ...overrides,
  });
}

const citation: NewRecord<CitationRecord> = {
  id: 'C1',
  sourceId: 'S1',
  targetType: 'person',
  targetId: 'P1',
};

describe('CitationAttachments', () => {
  it('renders only citation notes with their own title', () => {
    renderUi(<CitationAttachments citation={citation} api={apiStub()} />);

    expect(screen.getByRole('region', { name: nls.t('features.tree.citation.notes') })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tree.notes.title') })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: nls.t('features.tree.sources.citationsTitle') }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tree.contacts.title') })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tree.media.title') })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tasks.title') })).not.toBeInTheDocument();
  });

  it('adds a note scoped to the citation', async () => {
    const addNote = vi.fn(async () => undefined);
    renderUi(<CitationAttachments citation={citation} api={apiStub({ addNote })} />);

    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tree.notes.placeholder')), {
      target: { value: 'Census entry note' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.add') }));

    await waitFor(() =>
      expect(addNote).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'Census entry note', targetType: 'citation', targetId: 'C1' }),
      ),
    );
  });

  it('edits an existing citation note', async () => {
    const note = { id: 'N1', text: 'Old note', targetType: 'citation', targetId: 'C1' };
    const updateNote = vi.fn(async () => undefined);
    renderUi(<CitationAttachments citation={citation} api={apiStub({ getNotes: async () => [note], updateNote })} />);

    expect(await screen.findByText('Old note')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.notes.edit') }));
    fireEvent.change(screen.getByDisplayValue('Old note'), { target: { value: 'Updated note' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() =>
      expect(updateNote).toHaveBeenCalledWith(note, expect.objectContaining({ text: 'Updated note' })),
    );
  });
});
