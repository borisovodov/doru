import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { emptyFactDraft, factDraftToRecord } from '@doru/ui/domain';
import { FactEditor } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const placeApi = { addPlace: async () => undefined };

function makeFact(): FactRecord {
  return { ...factDraftToRecord(emptyFactDraft({ personId: 'person-1' })), type: 'BIRT' };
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
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={onCancel}
        onDelete={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByLabelText(nls.t('features.tree.fact.value')).tagName).toBe('TEXTAREA');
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

  it('shows only the add button when the fact has no address', () => {
    renderUi(
      <FactEditor
        fact={makeFact()}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onAddAddress={async (address) => address}
        onSave={async () => {}}
        onCancel={vi.fn()}
        onDelete={async () => {}}
      />,
    );

    expect(document.querySelector('.fact-address-summary')).toBeNull();
    expect(screen.getByText(nls.t('features.tree.fact.addressLink'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.newAddress') }));
    expect(screen.getByLabelText(nls.t('features.tree.address.title')).tagName).toBe('TEXTAREA');
  });

  it('changes the fact type and keeps the fact owner', async () => {
    const fact = makeFact();
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.events.typeField')), {
      target: { value: 'DEAT' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'DEAT', personId: fact.personId, familyId: undefined }),
    );
  });

  it('shows and preserves a negated family event on a person fact', async () => {
    const fact: FactRecord = { ...makeFact(), type: 'MARR', negation: true };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    const select = screen.getByLabelText(nls.t('features.tree.events.typeField'));
    expect(within(select).queryByRole('option', { name: nls.t('features.tree.fact.type.MARR') })).not.toBeNull();
    expect(screen.getByLabelText(nls.t('features.tree.fact.negation'))).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 'MARR', negation: true }));
  });

  it('clears negation when the type changes', async () => {
    const fact: FactRecord = { ...makeFact(), type: 'DEAT', negation: true };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.events.typeField')), {
      target: { value: 'BIRT' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 'BIRT', negation: undefined }));
  });

  it('passes the event family through to the save callback', async () => {
    const fact = { ...makeFact(), type: 'ADOP' as const, eventFamilyId: 'F1', adoptedBy: 'WIFE' as const };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ eventFamilyId: 'F1', adoptedBy: 'WIFE' }));
  });

  it('clears the linked place through the place section', async () => {
    const fact = { ...makeFact(), placeId: 'PL1' };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[{ id: 'PL1', place: 'Tula' }]}
        placeApi={placeApi}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.unlink') }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ placeId: undefined }));
  });

  it('stages a new place and passes it to the save callback', async () => {
    const fact = makeFact();
    const addPlace = vi.fn(async () => undefined);
    const onSave = vi.fn(async (_fact: unknown, _place?: unknown) => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={{ addPlace }}
        addresses={[]}
        onSave={onSave}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.newPlace')), {
      target: { value: 'Tula' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.add') }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(addPlace).not.toHaveBeenCalled();
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ placeId: expect.any(String) });
    expect(onSave.mock.calls[0]?.[1]).toMatchObject({ place: 'Tula' });
  });

  it('does not commit a staged place when the fact is canceled', () => {
    const addPlace = vi.fn(async () => undefined);
    const onSave = vi.fn(async () => {});
    const onCancel = vi.fn();
    renderUi(
      <FactEditor
        fact={makeFact()}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={{ addPlace }}
        addresses={[]}
        onSave={onSave}
        onCancel={onCancel}
        onDelete={vi.fn(async () => {})}
      />,
    );

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.place.newPlace')), {
      target: { value: 'Tula' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.place.add') }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.fact.cancel') }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(addPlace).not.toHaveBeenCalled();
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
        placeApi={placeApi}
        addresses={[]}
        onSave={vi.fn(async () => {})}
        onCancel={vi.fn()}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.fact.delete') }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(fact));
  });

  it('offers only person fact types to a person fact', () => {
    renderUi(
      <FactEditor
        fact={makeFact()}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={vi.fn(async () => {})}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    const select = screen.getByLabelText(nls.t('features.tree.events.typeField'));
    expect(within(select).queryByRole('option', { name: nls.t('features.tree.fact.type.BIRT') })).not.toBeNull();
    expect(within(select).queryByRole('option', { name: nls.t('features.tree.fact.type.MARR') })).toBeNull();
  });

  it('offers only family fact types to a family fact', () => {
    renderUi(
      <FactEditor
        fact={{ ...makeFact(), personId: undefined, familyId: 'F1', type: 'MARR' }}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={placeApi}
        addresses={[]}
        onSave={vi.fn(async () => {})}
        onCancel={vi.fn()}
        onDelete={vi.fn(async () => {})}
      />,
    );

    const select = screen.getByLabelText(nls.t('features.tree.events.typeField'));
    expect(within(select).queryByRole('option', { name: nls.t('features.tree.fact.type.MARR') })).not.toBeNull();
    expect(within(select).queryByRole('option', { name: nls.t('features.tree.fact.type.BIRT') })).toBeNull();
  });
});
