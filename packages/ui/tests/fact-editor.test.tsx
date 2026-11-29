import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FactRecord } from '@doru/core';
import { emptyFactDraft, factDraftToRecord } from '@doru/ui/domain';
import { FactEditor } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function makeFact() {
  const record = factDraftToRecord(emptyFactDraft({ personId: 'person-1' }));
  return { ...record, tag: 'BIRT' };
}

describe('FactEditor', () => {
  it('saves the edited value and cancels without saving', async () => {
    const fact = makeFact();
    const onSave = vi.fn(async () => {});
    const onCancel = vi.fn();
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        onSave={onSave}
        onCancel={onCancel}
        onDelete={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByLabelText(nls.t('features.tree.fact.value')).tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText(nls.t('features.tree.fact.sentence')).tagName).toBe('TEXTAREA');
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), {
      target: { value: '1850 census' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: fact.id, value: '1850 census' }));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.fact.cancel') }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('uppercases the event tag and keeps the fact owner', async () => {
    const fact = makeFact();
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.events.typeField')), {
      target: { value: 'deat' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ tag: 'DEAT', personId: fact.personId, familyId: undefined }),
    );
  });

  it('shows and saves the FH flags and the primary marker separately', async () => {
    const fact = { ...makeFact(), flags: ['private' as const], primary: true };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByLabelText(nls.t('features.tree.fact.flags.private'))).toBeChecked();
    expect(screen.getByLabelText(nls.t('features.tree.fact.primaryEvent'))).toBeChecked();

    fireEvent.click(screen.getByLabelText(nls.t('features.tree.fact.primaryEvent')));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ flags: ['private'], primary: undefined }));
  });

  it('deletes the fact through the callback', async () => {
    const fact = makeFact();
    const onDelete = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        onSave={vi.fn(async () => {})}
        onCancel={vi.fn()}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.fact.delete') }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(fact));
  });

  it('shows one date editor and no sort-date editor', () => {
    const fact = {
      ...makeFact(),
      sortDate: { kind: 'exact' as const, component: { year: 1899 } },
    };
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        addresses={[]}
        onSave={vi.fn(async () => {})}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    expect(screen.getAllByRole('combobox', { name: nls.t('features.tree.date.kind') })).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.events.dateField') })).toBeInTheDocument();
  });

  it('edits the place separately from the date', async () => {
    const fact = {
      ...makeFact(),
      date: { kind: 'exact' as const, component: { year: 1923 } },
      place: 'Tula',
      placeId: 'PL1',
    };
    const onSave = vi.fn(async (_fact: FactRecord) => {});
    const places = [{ id: 'PL1', names: [{ id: 'PN1', position: 0, value: 'Tula' }] }];
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={places}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.field.place') }), {
      target: { value: 'Kazan' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ place: 'Kazan', placeId: undefined });
    expect(onSave.mock.calls[0]?.[0]?.date).toEqual(fact.date);
  });
});
