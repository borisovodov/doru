import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { AddressRecord, FactRecord, PlaceRecord } from '@doru/domain';
import { FactFields, factToDraft, type FactDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const placeApi = { addPlace: async (_place: PlaceRecord) => undefined };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function makeFact(overrides: Partial<FactRecord> = {}): FactRecord {
  return { id: 'F1', personId: 'person-1', type: 'BIRT', ...overrides };
}

function Harness({
  fact,
  onChange,
  addresses = [],
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  onSaveSoon,
  placesError,
  onRetryPlaces,
}: {
  fact: FactRecord;
  onChange: (draft: FactDraft) => void;
  addresses?: AddressRecord[] | undefined;
  onAddAddress?: ((address: AddressRecord) => Promise<AddressRecord>) | undefined;
  onUpdateAddress?: ((before: AddressRecord, after: AddressRecord) => Promise<AddressRecord>) | undefined;
  onDeleteAddress?: ((address: AddressRecord) => Promise<void>) | undefined;
  onSaveSoon?: (() => void) | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
}) {
  const [draft, setDraft] = useState<FactDraft>(() => factToDraft(fact));
  return (
    <FactFields
      draft={draft}
      onChange={(next) => {
        setDraft((current) => {
          const value = typeof next === 'function' ? next(current) : next;
          onChange(value);
          return value;
        });
      }}
      persons={[]}
      families={[]}
      places={[]}
      placeApi={placeApi}
      placesError={placesError}
      onRetryPlaces={onRetryPlaces}
      addresses={addresses}
      onAddAddress={onAddAddress}
      onUpdateAddress={onUpdateAddress}
      onDeleteAddress={onDeleteAddress}
      onSaveSoon={onSaveSoon}
    />
  );
}

function renderFields(fact: FactRecord, overrides: Omit<Parameters<typeof Harness>[0], 'fact' | 'onChange'> = {}) {
  const onChange = vi.fn((_draft: FactDraft) => undefined);
  renderUi(<Harness fact={fact} onChange={onChange} {...overrides} />);
  return { onChange };
}

describe('FactFields', () => {
  it('renders the standard labeled fields', () => {
    renderFields(makeFact());
    expect(screen.getByLabelText(nls.t('features.tree.fact.typeField')).tagName).toBe('SELECT');
    expect(screen.getByLabelText(nls.t('features.tree.fact.value')).tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.field.place'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.cause'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.agency'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.religiousAffiliation'))).toBeTruthy();
  });

  it('updates the value and keeps the owner', () => {
    const { onChange } = renderFields(makeFact());
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), {
      target: { value: '1850 census' },
    });
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('1850 census');
    expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
      personId: 'person-1',
      familyId: undefined,
      value: '1850 census',
    });
  });

  it('changes the type and resets the type-specific fields', () => {
    const { onChange } = renderFields(makeFact({ type: 'ADOP', eventFamilyId: 'F1', adoptedBy: 'HUSB' }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.typeField')), {
      target: { value: 'DEAT' },
    });
    expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
      type: 'DEAT',
      relatedFamilyId: '',
      adoptedBy: '',
      adoptionPhrase: '',
      personId: 'person-1',
    });
  });

  it('keeps a person-level negated family event selectable', () => {
    renderFields(makeFact({ type: 'MARR', negation: true }));
    const select = screen.getByLabelText<HTMLSelectElement>(nls.t('features.tree.fact.typeField'));
    expect([...select.options].map((option) => option.value)).toContain('MARR');
    expect(screen.getByLabelText(nls.t('features.tree.fact.negation'))).toBeChecked();
  });

  it('adds an address and requests a save of the link', async () => {
    const created: AddressRecord = { id: 'A1', address: '1 Main St' };
    const onAddAddress = vi.fn(async (_address: AddressRecord) => created);
    const onSaveSoon = vi.fn();
    renderFields(makeFact(), { onAddAddress, onSaveSoon });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.newAddress') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.address.title')), {
      target: { value: '1 Main St' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(onAddAddress).toHaveBeenCalledTimes(1));
    expect(onAddAddress.mock.calls[0]?.[0]).toMatchObject({ address: '1 Main St' });
    await waitFor(() => expect(onSaveSoon).toHaveBeenCalled());
  });

  it('keeps edits made while an address is saving', async () => {
    const pending = deferred<AddressRecord>();
    const onAddAddress = vi.fn(() => pending.promise);

    function LocalHarness() {
      const [draft, setDraft] = useState<FactDraft>(() => factToDraft(makeFact()));
      return (
        <>
          <button type="button" onClick={() => setDraft((current) => ({ ...current, value: 'Edited during save' }))}>
            change value
          </button>
          <FactFields
            draft={draft}
            onChange={setDraft}
            persons={[]}
            families={[]}
            places={[]}
            placeApi={placeApi}
            addresses={[]}
            onAddAddress={onAddAddress}
          />
        </>
      );
    }

    renderUi(<LocalHarness />);
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.newAddress') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.address.title')), {
      target: { value: '1 Main St' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    fireEvent.click(screen.getByRole('button', { name: 'change value' }));
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('Edited during save');

    await act(async () => {
      pending.resolve({ id: 'A1', address: '1 Main St' });
      await pending.promise;
    });
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('Edited during save');
  });

  it('reports an address save failure with the save message and clears it after a retry', async () => {
    const onAddAddress = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ id: 'A1', address: '1 Main St' });
    renderFields(makeFact(), { onAddAddress });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.newAddress') }));
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.address.title')), {
      target: { value: '1 Main St' },
    });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    expect(await screen.findByText(nls.t('features.tree.address.saveError'))).toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tree.deleteFailed'))).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
    await waitFor(() => expect(screen.queryByText(nls.t('features.tree.address.saveError'))).toBeNull());
  });

  it('keeps the delete message for an address delete failure', async () => {
    const address: AddressRecord = { id: 'A1', address: '1 Main St' };
    const onUpdateAddress = vi.fn(async (_before: AddressRecord, after: AddressRecord) => after);
    const onDeleteAddress = vi.fn(async (_address: AddressRecord) => {
      throw new Error('offline');
    });
    renderFields(makeFact({ addressId: 'A1' }), { addresses: [address], onUpdateAddress, onDeleteAddress });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.edit') }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.address.delete') }));

    expect(await screen.findByText(nls.t('features.tree.deleteFailed'))).toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tree.address.saveError'))).toBeNull();
  });

  it('offers a retry when the place list failed', () => {
    const onRetryPlaces = vi.fn();
    renderFields(makeFact({ placeId: 'PL1' }), { placesError: true, onRetryPlaces });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    expect(onRetryPlaces).toHaveBeenCalledTimes(1);
  });
});
