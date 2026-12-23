import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { CitationRecord, NewRecord, SourceRecord } from '@doru/domain';
import { SourcesSection } from '../src/domain/sources/SourcesSection';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const noop = async () => undefined;

function source(id: string, title?: string): NewRecord<SourceRecord> {
  return { id, ...(title !== undefined ? { title } : {}) };
}

function citation(id: string, sourceId: string): NewRecord<CitationRecord> {
  return { id, sourceId, targetType: 'person', targetId: 'P1' };
}

describe('SourcesSection', () => {
  it('sorts citations by source label and uses the source placeholder for untitled sources', () => {
    renderUi(
      <SourcesSection
        targetType="person"
        targetId="P1"
        sources={[source('S1', 'Zeta'), source('S2'), source('S3', 'Alpha')]}
        citations={[citation('C2', 'S1'), citation('C1', 'S2'), citation('C3', 'S3')]}
        refresh={noop}
        onAddSource={noop}
        onAttachSource={noop}
        onDetachCitation={noop}
        onUpdateCitation={noop}
        onOpenSource={vi.fn()}
      />,
    );

    const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
    expect(rows[0]).toContain('Alpha');
    expect(rows[1]).toContain('Untitled source');
    expect(rows[2]).toContain('Zeta');
  });

  it('shows the missing citation placeholder without a target type or source id', () => {
    renderUi(
      <SourcesSection
        targetType="person"
        targetId="P1"
        sources={[source('S1', 'Parish register')]}
        citations={[citation('C1', 'missing-source-id')]}
        refresh={noop}
        onAddSource={noop}
        onAttachSource={noop}
        onDetachCitation={noop}
        onUpdateCitation={noop}
        onOpenSource={vi.fn()}
      />,
    );

    expect(screen.getByText('Missing citation')).toBeInTheDocument();
    expect(screen.queryByText(/missing-source-id/)).not.toBeInTheDocument();
    expect(screen.queryByText(/person/)).not.toBeInTheDocument();
  });

  it('sorts the source select by visible label with placeholders', () => {
    renderUi(
      <SourcesSection
        targetType="person"
        targetId="P1"
        sources={[source('S1', 'Zeta'), source('S2'), source('S3', 'Alpha')]}
        citations={[]}
        refresh={noop}
        onAddSource={noop}
        onAttachSource={noop}
        onDetachCitation={noop}
        onUpdateCitation={noop}
        onOpenSource={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    const select = screen.getByRole('combobox', { name: nls.t('features.tree.sources.sourceField') });
    const options = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual([nls.t('features.tree.sources.add'), 'Alpha', 'Untitled source', 'Zeta']);
  });
});
