import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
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
  return renderUi(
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
    expect(value.getByLabelText(`${nls.t('features.tree.notes.title')}: 2`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tree.sources.title')}: 1`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tree.media.title')}: 3`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tree.contacts.title')}: 1`)).toBeTruthy();
    expect(value.queryByTitle(`${nls.t('features.tree.notes.title')}: 2`)).toBeNull();
    expect(value.getByRole('button', { name: nls.t('features.tree.facts.remove') })).toBeTruthy();
    const toggle = value.getByRole('button', { name: new RegExp(nls.t('features.tree.fact.type.OCCU')) });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(value.getByLabelText(nls.t('features.tree.fact.value'))).toBeInTheDocument();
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

  it('does not let a pending submission close a replacement form', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onAddFact = vi.fn(() => pending);
    renderFacts(onAddFact);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.typeField')), { target: { value: 'OCCU' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));

    expect(screen.getByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeDisabled();
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField'))).toBeDisabled();
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeDisabled();

    await act(async () => {
      finish();
      await pending;
    });
    await waitFor(() => expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull());
  });

  it('disables the quick editor while its save is pending', async () => {
    const occupation: FactRecord = { id: 'F1', personId: 'P1', type: 'OCCU', value: 'Teacher' };
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onUpdateFact = vi.fn(() => pending);
    renderFacts(noop, async () => [occupation], [occupation], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.OCCU')));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeDisabled();
    expect(screen.getByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeDisabled();

    await act(async () => {
      finish();
      await pending;
    });
    await waitFor(() => expect(screen.queryByLabelText(nls.t('features.tree.fact.value'))).toBeNull());
  });

  it('does not let a pending save close a replacement editor', async () => {
    const occupation: FactRecord = { id: 'F1', personId: 'P1', type: 'OCCU', value: 'Teacher' };
    const residence: FactRecord = { id: 'F2', personId: 'P1', type: 'RESI', value: 'London' };
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onUpdateFact = vi.fn(() => pending);
    renderFacts(noop, async () => [occupation, residence], [occupation, residence], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.OCCU')));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: new RegExp(nls.t('features.tree.fact.type.RESI')) }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), {
      target: { value: 'Edited while F1 saves' },
    });

    await act(async () => {
      finish();
      await pending;
    });
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('Edited while F1 saves');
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

  it('does not restore a refreshed field the quick editor left untouched', async () => {
    const initial: FactRecord = {
      id: 'F1',
      personId: 'P1',
      type: 'BIRT',
      date: { kind: 'exact', component: { year: 1890 } },
    };
    const refreshed: FactRecord = {
      ...initial,
      date: { kind: 'exact', component: { year: 1900 } },
    };
    const onUpdateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    const { rerender } = renderFacts(noop, async () => [initial], [initial], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.BIRT')));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), { target: { value: 'Baptized' } });
    rerender(
      <FactsSection
        owner={{ personId: 'P1' }}
        facts={[refreshed]}
        refresh={async () => [refreshed]}
        onAddFact={noop}
        onUpdateFact={onUpdateFact}
        onDeleteFact={noop}
        countsFor={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({
      id: 'F1',
      value: 'Baptized',
      date: { kind: 'exact', component: { year: 1900 } },
    });
  });

  it('saves an explicit edit back to the value shown at mount', async () => {
    const initial: FactRecord = { id: 'F1', personId: 'P1', type: 'BIRT', value: 'A' };
    const refreshed: FactRecord = { ...initial, value: 'B' };
    const onUpdateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    const { rerender } = renderFacts(noop, async () => [initial], [initial], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.BIRT')));
    rerender(
      <FactsSection
        owner={{ personId: 'P1' }}
        facts={[refreshed]}
        refresh={async () => [refreshed]}
        onAddFact={noop}
        onUpdateFact={onUpdateFact}
        onDeleteFact={noop}
        countsFor={() => undefined}
      />,
    );
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'C' } });
    fireEvent.change(value, { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'F1', value: 'A' });
  });
});
