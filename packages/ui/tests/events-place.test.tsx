import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FactRecord, FamilyRecord } from '@doru/core';
import { FactsSection } from '../src/domain/fact/FactsSection';
import { FamilySection } from '../src/domain/family/FamilySection';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function typeDate(label: string, value: string) {
  const input = screen.getByRole('textbox', { name: label });
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

describe('event entry keeps the place separate from the date', () => {
  it('adds a fact with a date and a place', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => {});
    renderUi(
      <FactsSection
        owner={{ personId: 'P1' }}
        events={[]}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        refresh={async () => {}}
        onAddFact={onAddFact}
        onUpdateFact={async () => {}}
        onDeleteFact={async () => {}}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tree.events.typeField')), {
      target: { value: 'BIRT' },
    });
    typeDate(nls.t('features.tree.events.dateField'), '1900');
    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.field.place') }), {
      target: { value: 'Moscow' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));

    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(1));
    const fact = onAddFact.mock.calls[0]?.[0] as FactRecord;
    expect(fact).toMatchObject({
      tag: 'BIRT',
      place: 'Moscow',
      date: { kind: 'exact', component: { year: 1900 } },
    });
    expect(fact.date).not.toHaveProperty('place');
  });

  it('adds a marriage with its own place field', async () => {
    const onAddFact = vi.fn(async (_fact: FactRecord) => {});
    const families: FamilyRecord[] = [{ id: 'F1', partners: ['P1'], children: [] }];
    renderUi(
      <FamilySection
        personId="P1"
        persons={[{ id: 'P1', sex: 'U', names: [], facts: [] }]}
        families={families}
        refresh={async () => {}}
        onAddFamily={async () => {}}
        onUpdateFamily={async () => {}}
        onDeleteFamily={async () => {}}
        getFacts={async () => []}
        onAddFact={onAddFact}
        onDeleteFact={async () => {}}
      />,
    );

    typeDate(nls.t('features.tree.events.dateField'), '1948');
    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.field.place') }), {
      target: { value: 'Kazan' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.events.add') }));

    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(1));
    expect(onAddFact.mock.calls[0]?.[0]).toMatchObject({
      familyId: 'F1',
      tag: 'MARR',
      place: 'Kazan',
      date: { kind: 'exact', component: { year: 1948 } },
    });
  });
});
