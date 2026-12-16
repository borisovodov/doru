import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { CitationRecord, NewRecord } from '@doru/domain';
import { CitationEditor } from '../src/domain/citation/CitationEditor';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const citation: NewRecord<CitationRecord> = {
  id: 'C1',
  sourceId: 'S1',
  targetType: 'person',
  targetId: 'P1',
  page: 'p. 12',
  quality: 3,
  text: 'The 1850 census entry',
};

describe('CitationEditor', () => {
  it('edits the citation page, quality and text with only standard levels', () => {
    renderUi(<CitationEditor citation={citation} onSave={vi.fn(async () => undefined)} onCancel={vi.fn()} />);

    expect(screen.getByLabelText(nls.t('features.tree.citation.page')).tagName).toBe('INPUT');
    expect(screen.getByLabelText(nls.t('features.tree.citation.text')).tagName).toBe('TEXTAREA');
    const quality = screen.getByLabelText<HTMLSelectElement>(nls.t('features.tree.citation.quality'));
    expect(quality.tagName).toBe('SELECT');
    expect([...quality.options].map((option) => option.value)).toEqual(['', '0', '1', '2', '3']);
    expect(quality.value).toBe('3');
  });
});
