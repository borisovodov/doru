import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CitationDetails, CitationRecord, NewRecord, SourceRecord } from '@doru/domain';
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

function interactiveSection({
  sources = [],
  citations = [],
  onAddSource = vi.fn(async () => undefined),
  onAttachSource = vi.fn(async () => undefined),
}: {
  sources?: NewRecord<SourceRecord>[];
  citations?: NewRecord<CitationRecord>[];
  onAddSource?: (
    source: NewRecord<SourceRecord>,
    targetType: string,
    targetId: string,
    citation?: CitationDetails,
  ) => Promise<void>;
  onAttachSource?: (
    sourceId: string,
    targetType: string,
    targetId: string,
    citation?: CitationDetails,
  ) => Promise<void>;
} = {}) {
  return (
    <SourcesSection
      targetType="person"
      targetId="P1"
      sources={sources}
      citations={citations}
      refresh={noop}
      onAddSource={onAddSource}
      onAttachSource={onAttachSource}
      onDetachCitation={noop}
      onUpdateCitation={noop}
      onOpenSource={vi.fn()}
    />
  );
}

describe('SourcesSection citation form', () => {
  it('keeps the citation form collapsed until Add citation is pressed', () => {
    renderUi(interactiveSection());

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
    expect(within(sources).queryByLabelText(nls.t('features.tree.citation.page'))).toBeNull();

    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    expect(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeInTheDocument();
    expect(within(sources).getByLabelText(nls.t('features.tree.citation.page'))).toBeInTheDocument();

    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.fact.cancel') }));
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
    expect(
      within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }),
    ).toBeInTheDocument();
  });

  it('adds new sources only to the current target', async () => {
    const onAddSource = vi.fn(async () => undefined);
    renderUi(interactiveSection({ onAddSource }));

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField')), {
      target: { value: 'Book' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.page')), {
      target: { value: 'p. 12' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(onAddSource).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Book' }),
        'person',
        'P1',
        expect.objectContaining({ page: 'p. 12' }),
      ),
    );
    expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull();
  });

  it('locks the citation form while the source request is pending', async () => {
    let resolveAdd!: () => void;
    const onAddSource = vi.fn(
      async () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        }),
    );
    renderUi(interactiveSection({ onAddSource }));

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField')), {
      target: { value: 'Book' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));

    expect(within(sources).getByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeDisabled();
    expect(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') })).toBeDisabled();
    expect(within(sources).getByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeDisabled();

    await act(async () => {
      resolveAdd();
    });
    await waitFor(() =>
      expect(within(sources).queryByLabelText(nls.t('features.tree.sources.newTitleField'))).toBeNull(),
    );
    expect(onAddSource).toHaveBeenCalledTimes(1);
  });

  it('attaches an existing source with citation fields', async () => {
    const onAttachSource = vi.fn(async () => undefined);
    renderUi(interactiveSection({ sources: [source('S1', 'Book')], onAttachSource }));

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.sourceField')), {
      target: { value: 'S1' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.quality')), {
      target: { value: '3' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.text')), {
      target: { value: 'entry 14' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(onAttachSource).toHaveBeenCalledWith(
        'S1',
        'person',
        'P1',
        expect.objectContaining({ text: 'entry 14', quality: 3 }),
      ),
    );
  });

  it('allows citing an already cited source again with new citation fields', async () => {
    const onAttachSource = vi.fn(async () => undefined);
    renderUi(
      interactiveSection({
        sources: [source('S1', 'Book')],
        citations: [{ id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1', page: 'p. 1' }],
        onAttachSource,
      }),
    );

    const sources = screen.getByRole('region', { name: nls.t('features.tree.sources.citationsTitle') });
    await screen.findByRole('button', { name: nls.t('features.tree.citation.edit') });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    expect(within(sources).getByRole('option', { name: 'Book' })).toBeInTheDocument();
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.sources.sourceField')), {
      target: { value: 'S1' },
    });
    fireEvent.change(within(sources).getByLabelText(nls.t('features.tree.citation.page')), {
      target: { value: 'p. 2' },
    });
    fireEvent.click(within(sources).getByRole('button', { name: nls.t('features.tree.sources.addCitation') }));
    await waitFor(() =>
      expect(onAttachSource).toHaveBeenCalledWith('S1', 'person', 'P1', expect.objectContaining({ page: 'p. 2' })),
    );
  });
});
