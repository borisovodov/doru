import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { EventsSection, factTypeLabel } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const noop = async () => undefined;

function renderEvents(
  onAddFact: (fact: FactRecord) => Promise<void> = noop,
  refresh: () => Promise<FactRecord[]> = async () => [],
  facts: FactRecord[] = [],
  onUpdateFact: (before: FactRecord, after: FactRecord) => Promise<void> = noop,
) {
  renderUi(
    <EventsSection
      owner={{ personId: 'P1' }}
      facts={facts}
      refresh={refresh}
      onAddFact={onAddFact}
      onUpdateFact={onUpdateFact}
      onDeleteFact={noop}
    />,
  );
}

describe('EventsSection', () => {
  it('offers only event types in the add menu', () => {
    renderEvents();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    const menu = screen.getByRole('menu', { name: nls.t('features.tree.events.add') });
    expect(within(menu).getByRole('menuitem', { name: factTypeLabel('BIRT') })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: factTypeLabel('DEAT') })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: factTypeLabel('OCCU') })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: factTypeLabel('RESI') })).toBeNull();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.deathStatus.dead') })).toBeNull();
  });

  it('creates the chosen event immediately and opens its quick editor', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => undefined);
    function Harness() {
      const [facts, setFacts] = useState<FactRecord[]>([]);
      return (
        <EventsSection
          owner={{ personId: 'P1' }}
          facts={facts}
          refresh={async () => facts}
          onAddFact={async (fact) => {
            await onAddFact(fact);
            setFacts((current) => [...current, fact]);
          }}
          onUpdateFact={noop}
          onDeleteFact={noop}
        />
      );
    }
    renderUi(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('BIRT') }));

    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(1));
    expect(onAddFact.mock.calls[0]?.[0]).toMatchObject({ personId: 'P1', type: 'BIRT' });
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.events.descriptionField'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
  });

  it('ignores a second add while the first insert is in flight', async () => {
    let resolveInsert!: () => void;
    const insert = new Promise<void>((resolve) => {
      resolveInsert = resolve;
    });
    const onAddFact = vi.fn().mockReturnValueOnce(insert).mockResolvedValue(undefined);
    renderEvents(onAddFact);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('BIRT') }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('DEAT') }));

    expect(onAddFact).toHaveBeenCalledTimes(1);

    resolveInsert();
    await act(async () => {
      await insert;
    });
  });

  it('reports a failed add and keeps the add control available', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => {
      throw new Error('offline');
    });
    renderEvents(onAddFact);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    fireEvent.click(screen.getByRole('menuitem', { name: factTypeLabel('BIRT') }));

    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.events.add') })).toBeEnabled();
  });

  it('quick-edits only the date and description and preserves the rest', async () => {
    const birth: FactRecord = {
      id: 'B1',
      personId: 'P1',
      type: 'BIRT',
      date: { kind: 'exact', component: { year: 1890 } },
      placeId: 'PL1',
      cause: 'Old cause',
    };
    const onUpdateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    renderEvents(noop, async () => [birth], [birth], onUpdateFact);

    fireEvent.click(screen.getByText(factTypeLabel('BIRT')));
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.events.descriptionField'))).toBeTruthy();
    expect(screen.queryByText(nls.t('features.tree.fact.cause'))).toBeNull();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.save') })).toBeNull();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.fact.cancel') })).toBeNull();

    const description = screen.getByLabelText(nls.t('features.tree.events.descriptionField'));
    fireEvent.change(description, { target: { value: 'In Kostroma' } });
    fireEvent.blur(description, { relatedTarget: document.body });

    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));
    expect(onUpdateFact.mock.calls[0]?.[1]).toMatchObject({
      id: 'B1',
      type: 'BIRT',
      value: 'In Kostroma',
      placeId: 'PL1',
      cause: 'Old cause',
    });
  });

  it('does not let a pending save close a replacement editor', async () => {
    const birth: FactRecord = { id: 'B1', personId: 'P1', type: 'BIRT', value: 'Born' };
    const death: FactRecord = { id: 'D1', personId: 'P1', type: 'DEAT', value: 'Died' };
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onUpdateFact = vi.fn(() => pending);
    renderEvents(noop, async () => [birth, death], [birth, death], onUpdateFact);

    fireEvent.click(screen.getByText(factTypeLabel('BIRT')));
    const first = screen.getByLabelText(nls.t('features.tree.events.descriptionField'));
    fireEvent.change(first, { target: { value: 'Born somewhere' } });
    fireEvent.blur(first, { relatedTarget: document.body });
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: new RegExp(factTypeLabel('DEAT')) }));
    const value = screen.getByLabelText(nls.t('features.tree.events.descriptionField'));
    fireEvent.change(value, { target: { value: 'Edited while B1 saves' } });

    await act(async () => {
      finish();
      await pending;
    });
    expect(screen.getByLabelText(nls.t('features.tree.events.descriptionField'))).toHaveValue('Edited while B1 saves');
  });

  it('shows attachment badges without the fact fields in the row', () => {
    const birth: FactRecord = { id: 'B1', personId: 'P1', type: 'BIRT', placeId: 'PL1' };
    renderUi(
      <EventsSection
        owner={{ personId: 'P1' }}
        facts={[birth]}
        refresh={async () => []}
        onAddFact={noop}
        onUpdateFact={noop}
        onDeleteFact={noop}
        countsFor={() => ({ notes: 1, sources: 0, media: 4, contacts: 0, tasks: 2 })}
      />,
    );
    const row = screen.getByRole('listitem');
    const value = within(row);
    expect(value.getByText(factTypeLabel('BIRT'))).toBeTruthy();
    expect(value.queryByText('1890')).toBeNull();
    expect(value.getByLabelText(`${nls.t('features.tree.notes.title')}: 1`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tree.media.title')}: 4`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tasks.title')}: 2`)).toBeTruthy();
  });
});
