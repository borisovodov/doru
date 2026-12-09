import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { emptyFactDraft, factDraftToRecord } from '@doru/ui/domain';
import { FactEditor } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const placeApi = { addPlace: async () => undefined };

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

  it('uppercases the event tag and keeps the fact owner', async () => {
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
      target: { value: 'deat' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ tag: 'DEAT', personId: fact.personId, familyId: undefined }),
    );
  });

  it('drops an event family that disappeared while the editor was open', async () => {
    const fact = {
      ...makeFact(),
      eventFamilyId: 'F-MISSING',
      adoptedBy: 'BOTH' as const,
      adoptionPhrase: 'both parents',
    };
    const onSave = vi.fn(async (_fact: unknown) => {});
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

    const saved = onSave.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(saved).not.toHaveProperty('eventFamilyId');
    expect(saved).not.toHaveProperty('adoptedBy');
    expect(saved).not.toHaveProperty('adoptionPhrase');
  });

  it('keeps the event family while the family list is still loading', async () => {
    const fact = { ...makeFact(), eventFamilyId: 'F1', adoptedBy: 'WIFE' as const };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[]}
        familiesLoaded={false}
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

  it('keeps an event family that still exists', async () => {
    const fact = { ...makeFact(), eventFamilyId: 'F1', adoptedBy: 'WIFE' as const };
    const onSave = vi.fn(async () => {});
    renderUi(
      <FactEditor
        fact={fact}
        persons={[]}
        families={[{ id: 'F1', partners: [], children: [] }]}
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
});
