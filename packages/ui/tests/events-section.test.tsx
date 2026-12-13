import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { EventsSection } from '@doru/ui/domain';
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
  it('offers only event types for a person after opening the add form', () => {
    renderEvents();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));
    const select = screen.getByLabelText<HTMLSelectElement>(nls.t('features.tree.fact.typeField'));
    const types = [...select.options].map((option) => option.value);
    expect(types).toContain('BIRT');
    expect(types).toContain('DEAT');
    expect(types).not.toContain('OCCU');
    expect(types).not.toContain('RESI');
  });

  it('does not clear the death preset guard while the insert is in flight', async () => {
    let resolveInsert!: () => void;
    const insert = new Promise<void>((resolve) => {
      resolveInsert = resolve;
    });
    const onAddFact = vi.fn().mockReturnValueOnce(insert).mockResolvedValue(undefined);
    const refresh = vi.fn(async () => [] as FactRecord[]);
    renderEvents(onAddFact, refresh);

    const dead = screen.getByRole('button', { name: nls.t('features.tree.deathStatus.dead') });
    fireEvent.click(dead);
    fireEvent.click(dead);

    expect(onAddFact).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();

    resolveInsert();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));

    fireEvent.click(dead);
    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(2));
  });

  it('quick-edits only the creation fields and preserves the rest', async () => {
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

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.BIRT')));
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByLabelText(nls.t('features.tree.events.descriptionField'))).toBeTruthy();
    expect(screen.queryByText(nls.t('features.tree.fact.cause'))).toBeNull();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.events.descriptionField')), {
      target: { value: 'In Kostroma' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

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

    fireEvent.click(screen.getByText(nls.t('features.tree.fact.type.BIRT')));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(onUpdateFact).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: new RegExp(nls.t('features.tree.fact.type.DEAT')) }));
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
    expect(value.getByText(nls.t('features.tree.fact.type.BIRT'))).toBeTruthy();
    expect(value.queryByText('1890')).toBeNull();
    expect(value.getByLabelText(`${nls.t('features.tree.notes.title')}: 1`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tree.media.title')}: 4`)).toBeTruthy();
    expect(value.getByLabelText(`${nls.t('features.tasks.title')}: 2`)).toBeTruthy();
  });
});
