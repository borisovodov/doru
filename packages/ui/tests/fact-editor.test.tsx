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

  it('shows and saves the FH flags and the primary marker separately', async () => {
    const fact = { ...makeFact(), flags: ['private' as const], primary: true };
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

    expect(screen.getByLabelText(nls.t('features.tree.fact.flags.private'))).toBeChecked();
    expect(screen.getByLabelText(nls.t('features.tree.fact.primaryEvent'))).toBeChecked();

    fireEvent.click(screen.getByLabelText(nls.t('features.tree.fact.primaryEvent')));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ flags: ['private'], primary: undefined }));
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

  it('hides the event coordinates and preserves the stored map', async () => {
    const fact = { ...makeFact(), map: { latitude: 55.75, longitude: 37.61 } };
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

    expect(screen.queryByLabelText(nls.t('features.tree.fact.mapLatitude'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.mapLongitude'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ map: { latitude: 55.75, longitude: 37.61 } }));
  });
});
