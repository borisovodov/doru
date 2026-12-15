import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { FactsSection, factTypeLabel } from '@doru/ui/domain';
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
  it('offers only attribute types in the add menu', () => {
    renderFacts();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    const menu = screen.getByRole('menu', { name: nls.t('features.tree.facts.add') });
    expect(within(menu).getByRole('menuitem', { name: factTypeLabel('OCCU') })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: factTypeLabel('RESI') })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: factTypeLabel('BIRT') })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: factTypeLabel('MARR') })).toBeNull();
  });

  it('creates the chosen attribute immediately and opens its quick editor', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => undefined);
    const onUpdateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    function Harness() {
      const [facts, setFacts] = useState<FactRecord[]>([]);
      return (
        <FactsSection
          owner={{ personId: 'P1' }}
          facts={facts}
          refresh={async () => facts}
          onAddFact={async (fact) => {
            await onAddFact(fact);
            setFacts((current) => [...current, fact]);
          }}
          onUpdateFact={onUpdateFact}
          onDeleteFact={noop}
        />
      );
    }
    renderUi(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('OCCU') }));

    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(1));
    const added = onAddFact.mock.calls[0]?.[0];
    expect(added).toMatchObject({ personId: 'P1', type: 'OCCU' });
    expect(added?.value).toBeUndefined();
    expect(added?.date).toBeUndefined();
    const value = await screen.findByLabelText(nls.t('features.tree.fact.value'));
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    fireEvent.change(value, { target: { value: 'Teacher' } });
    fireEvent.blur(value, { relatedTarget: document.body });
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({ id: added?.id, type: 'OCCU', value: 'Teacher' });
  });

  it('reports a failed add and keeps the add control available', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => {
      throw new Error('offline');
    });
    renderFacts(onAddFact, async () => []);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.facts.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('OCCU') }));

    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.facts.add') })).toBeEnabled();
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
    expect(value.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
  });

  it('autosaves the quick editor without save or cancel buttons', async () => {
    const occupation: FactRecord = { id: 'F1', personId: 'P1', type: 'OCCU', value: 'Teacher' };
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onUpdateFact = vi.fn().mockReturnValueOnce(pending).mockResolvedValue(undefined);
    renderFacts(noop, async () => [occupation], [occupation], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.OCCU')));
    expect(screen.queryByRole('button', { name: nls.t('features.tree.save') })).toBeNull();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeNull();
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'Head teacher' } });
    fireEvent.blur(value, { relatedTarget: document.body });
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'F1', type: 'OCCU', value: 'Head teacher' });

    fireEvent.change(value, { target: { value: 'Edited while F1 saves' } });
    fireEvent.blur(value, { relatedTarget: document.body });
    await act(async () => {
      finish();
      await pending;
    });
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(2));
    expect(onUpdateFact.mock.calls[1]?.[0]).toMatchObject({ value: 'Head teacher' });
    expect(onUpdateFact.mock.calls[1]?.[1]).toMatchObject({ value: 'Edited while F1 saves' });
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('Edited while F1 saves');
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
    const first = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(first, { target: { value: 'Head teacher' } });
    fireEvent.blur(first, { relatedTarget: document.body });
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
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    expect(screen.getAllByText(factTypeLabel('OCCU')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toBeTruthy();
    expect(screen.queryByText(nls.t('features.tree.fact.cause'))).toBeNull();

    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'Head teacher' } });
    fireEvent.blur(value, { relatedTarget: document.body });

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
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.blur(value, { relatedTarget: document.body });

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
    fireEvent.blur(value, { relatedTarget: document.body });

    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'F1', value: 'A' });
  });

  it('does not resend a save when the editor closes while its save is pending', async () => {
    const occupation: FactRecord = { id: 'F1', personId: 'P1', type: 'OCCU', value: 'Teacher' };
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onUpdateFact = vi.fn(() => pending);
    renderFacts(noop, async () => [occupation], [occupation], onUpdateFact);

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.OCCU')));
    const value = screen.getByLabelText(nls.t('features.tree.fact.value'));
    fireEvent.change(value, { target: { value: 'Head teacher' } });
    fireEvent.blur(value, { relatedTarget: document.body });
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: new RegExp(nls.t('features.tree.fact.type.OCCU')) }));
    await act(async () => {
      finish();
      await pending;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onUpdateFact).toHaveBeenCalledTimes(1);
  });
});
