import { describe, expect, it } from 'vitest';
import {
  addressDraftEmpty,
  addressDraftMatches,
  addressDraftToRecord,
  addressToDraft,
  emptyAddressDraft,
} from '../src/domain/registries/address';
import { addressLabel } from '../src/domain/labels';

describe('address draft helpers', () => {
  it('round-trips an address record', () => {
    const stored = {
      id: 'A1',
      address: 'State Archive\nBuilding 3',
      city: 'Tula',
      state: 'Tula Oblast',
      postalCode: '300000',
      country: 'Russia',
    };
    const draft = addressToDraft(stored);
    expect(draft).toEqual({
      id: 'A1',
      address: 'State Archive\nBuilding 3',
      city: 'Tula',
      state: 'Tula Oblast',
      postalCode: '300000',
      country: 'Russia',
    });
    expect(addressDraftToRecord(draft)).toEqual(stored);
  });

  it('normalizes the address text and drops empty fields', () => {
    const draft = emptyAddressDraft();
    expect(draft.address).toBe('');
    const record = addressDraftToRecord({
      ...draft,
      address: '  Main street\r\nBuilding 3  ',
      city: '  Tula ',
      state: '   ',
    });
    expect(record.address).toBe('Main street\nBuilding 3');
    expect(record.city).toBe('Tula');
    expect(record.state).toBeUndefined();
  });

  it('detects changed address text', () => {
    const stored = { id: 'A1', address: 'Main street' };
    expect(addressDraftMatches(addressToDraft(stored), stored)).toBe(true);
    expect(addressDraftMatches({ ...addressToDraft(stored), address: 'Main Street' }, stored)).toBe(false);
  });

  it('detects emptiness', () => {
    expect(addressDraftEmpty(emptyAddressDraft())).toBe(true);
    expect(addressDraftEmpty({ ...emptyAddressDraft(), city: 'Tula' })).toBe(false);
    expect(addressDraftEmpty({ ...emptyAddressDraft(), address: 'Main street' })).toBe(false);
  });

  it('formats the display label', () => {
    expect(
      addressLabel({
        id: 'A1',
        address: 'Building 3\nMain street',
        city: 'Tula',
        postalCode: '300000',
        country: 'Russia',
      }),
    ).toBe('Building 3, Main street, Tula, 300000, Russia');
    expect(
      addressLabel({
        id: 'A1',
        city: 'Tula',
        postalCode: '300000',
        country: 'Russia',
      }),
    ).toBe('Tula, 300000, Russia');
    expect(
      addressLabel({
        id: 'A1',
        address: 'Building 3, Main street, Tula, 300000, Russia',
        city: 'Tula',
        postalCode: '300000',
        country: 'Russia',
      }),
    ).toBe('Building 3, Main street, Tula, 300000, Russia');
    expect(addressLabel(undefined)).toBe('Unnamed address');
  });
});
