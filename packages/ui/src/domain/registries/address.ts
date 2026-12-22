import type { AddressRecord, NewRecord } from '@doru/domain';
import { normalizeMultilineText, normalizeText } from '@doru/domain';
import { formatAddress } from '../format/format';

/** An editable address: the ADDR payload text plus the structured fields. */
export interface AddressDraft {
  id: string | undefined; // undefined = no stored address yet
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export function emptyAddressDraft(): AddressDraft {
  return { id: undefined, address: '', city: '', state: '', postalCode: '', country: '' };
}

export function addressToDraft(address: NewRecord<AddressRecord>): AddressDraft {
  return {
    id: address.id,
    address: address.address ?? '',
    city: address.city ?? '',
    state: address.state ?? '',
    postalCode: address.postalCode ?? '',
    country: address.country ?? '',
  };
}

export function addressDraftEmpty(draft: AddressDraft): boolean {
  return (
    normalizeMultilineText(draft.address, 'address') === undefined &&
    normalizeText(draft.city, 'city') === undefined &&
    normalizeText(draft.state, 'state') === undefined &&
    normalizeText(draft.postalCode, 'postalCode') === undefined &&
    normalizeText(draft.country, 'country') === undefined
  );
}

/** The stored form of the address text: one normalized multiline payload. */
function normalizeAddressText(value: string): string | undefined {
  return normalizeMultilineText(value, 'address');
}

/** True when the draft holds the same address values as the stored record. */
export function addressDraftMatches(draft: AddressDraft, address: NewRecord<AddressRecord>): boolean {
  return (
    (normalizeAddressText(draft.address) ?? '') === (normalizeAddressText(address.address ?? '') ?? '') &&
    (normalizeText(draft.city, 'city') ?? '') === (address.city ?? '') &&
    (normalizeText(draft.state, 'state') ?? '') === (address.state ?? '') &&
    (normalizeText(draft.postalCode, 'postalCode') ?? '') === (address.postalCode ?? '') &&
    (normalizeText(draft.country, 'country') ?? '') === (address.country ?? '')
  );
}

export function addressDraftToRecord(draft: AddressDraft): NewRecord<AddressRecord> {
  const address = normalizeAddressText(draft.address);
  const city = normalizeText(draft.city, 'city');
  const state = normalizeText(draft.state, 'state');
  const postalCode = normalizeText(draft.postalCode, 'postalCode');
  const country = normalizeText(draft.country, 'country');
  return {
    id: draft.id ?? crypto.randomUUID(),
    ...(address !== undefined ? { address } : {}),
    ...(city !== undefined ? { city } : {}),
    ...(state !== undefined ? { state } : {}),
    ...(postalCode !== undefined ? { postalCode } : {}),
    ...(country !== undefined ? { country } : {}),
  };
}

/** The display form of an address. */
export function addressLabel(address: NewRecord<AddressRecord> | undefined): string {
  return formatAddress(address);
}
