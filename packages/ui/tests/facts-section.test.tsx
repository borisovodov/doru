import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { FactsSection } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const noop = async () => undefined;

function renderFacts(
  onAddFact: (fact: FactRecord) => Promise<void> = noop,
  refresh: () => Promise<FactRecord[]> = async () => [],
  facts: FactRecord[] = [],
  onUpdateFact: (before: FactRecord, after: FactRecord) => Promise<void> = noop,
  countsFor: (
    factId: string,
  ) => { notes: number; sources: number; media: number; contacts: number; tasks: number } | undefined = () => undefined,
) {
  renderUi(
    <FactsSection
      owner={{ personId: 'P1' }}
      facts={facts}
      refresh={refresh}
      onAddFact={onAddFact}
      onUpdateFact={onUpdateFact}
      onDeleteFact={noop}
      countsFor={countsFor}
    />,
  );
}

describe('FactsSection', () => {
  it('offers only attribute types for a person after opening the add form', () => {
    renderFacts();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    const select = screen.getByLabelText<HTMLSelectElement>(nls.t('features.tree.fact.typeField'));
    const types = [...select.options].map((option) => option.value);
    expect(types).toContain('OCCU');
    expect(types).toContain('RESI');
    expect(types).not.toContain('BIRT');
    expect(types).not.toContain('MARR');
  });

  it('has no death presets', () => {
    renderFacts();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.deathStatus.dead') })).toBeNull();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.deathStatus.alive') })).toBeNull();
  });

  it('adds an attribute with its value and date', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => undefined);
    const refresh = vi.fn(async () => [] as FactRecord[]);
    renderFacts(onAddFact, refresh);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.typeField')), { target: { value: 'OCCU' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), { target: { value: 'Teacher' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));

    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(1));
    expect(onAddFact.mock.calls[0]?.[0]).toMatchObject({
      personId: 'P1',
      type: 'OCCU',
      value: 'Teacher',
    });
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('renders the row as a type label with attachment badges', () => {
    const occupation: FactRecord = { id: 'F1', personId: 'P1', type: 'OCCU', value: 'Teacher' };
    renderFacts(
      noop,
      async () => [occupation],
      [occupation],
      noop,
      () => ({
        notes: 2,
        sources: 1,
        media: 3,
        contacts: 1,
        tasks: 0,
      }),
    );
    const row = screen.getByRole('listitem');
    const value = within(row);
    expect(value.getByText(nls.t('features.tree.fact.type.OCCU'))).toBeTruthy();
    expect(value.queryByText('Teacher')).toBeNull();
    expect(value.getByTitle(`${nls.t('features.tree.notes.title')}: 2`)).toBeTruthy();
    expect(value.getByTitle(`${nls.t('features.tree.sources.title')}: 1`)).toBeTruthy();
    expect(value.getByTitle(`${nls.t('features.tree.media.title')}: 3`)).toBeTruthy();
    expect(value.getByTitle(`${nls.t('features.tree.contacts.title')}: 1`)).toBeTruthy();
    expect(value.getByRole('button', { name: nls.t('features.tree.facts.remove') })).toBeTruthy();
  });

  it('keeps the add form open and reports a failed submit', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => {
      throw new Error('offline');
    });
    renderFacts(onAddFact, async () => []);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.typeField')), { target: { value: 'OCCU' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));

    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField'))).toHaveValue('OCCU');
  });

  it('quick-edits only the creation fields and preserves the rest', async () => {
    const occupation: FactRecord = {
      id: 'F1',
      personId: 'P1',
      type: 'OCCU',
      value: 'Teacher',
      placeId: 'PL1',
      cause: 'Old cause',
    };
    const onUpdateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    renderFacts(noop, async () => [occupation], [occupation], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.OCCU')));
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeTruthy();
    expect(screen.queryByText(nls.t('features.tree.fact.cause'))).toBeNull();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), { target: { value: 'Head teacher' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({
      id: 'F1',
      type: 'OCCU',
      value: 'Head teacher',
      placeId: 'PL1',
      cause: 'Old cause',
    });
  });
});
