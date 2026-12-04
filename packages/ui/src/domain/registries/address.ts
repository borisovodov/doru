import type { AddressRecord } from '@doru/core';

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

export function addressToDraft(address: AddressRecord): AddressDraft {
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
    draft.address.trim() === '' &&
    draft.city.trim() === '' &&
    draft.state.trim() === '' &&
    draft.postalCode.trim() === '' &&
    draft.country.trim() === ''
  );
}

/** The stored form of the address text: one normalized multiline payload. */
function normalizeAddressText(value: string): string | undefined {
  const text = value.replace(/\r\n?/g, '\n').trim();
  return text === '' ? undefined : text;
}

/** True when the draft holds the same address values as the stored record. */
export function addressDraftMatches(draft: AddressDraft, address: AddressRecord): boolean {
  return (
    (normalizeAddressText(draft.address) ?? '') === (normalizeAddressText(address.address ?? '') ?? '') &&
    draft.city.trim() === (address.city ?? '') &&
    draft.state.trim() === (address.state ?? '') &&
    draft.postalCode.trim() === (address.postalCode ?? '') &&
    draft.country.trim() === (address.country ?? '')
  );
}

export function addressDraftToRecord(draft: AddressDraft): AddressRecord {
  const address = normalizeAddressText(draft.address);
  return {
    id: draft.id ?? crypto.randomUUID(),
    ...(address !== undefined ? { address } : {}),
    ...(draft.city.trim() !== '' ? { city: draft.city.trim() } : {}),
    ...(draft.state.trim() !== '' ? { state: draft.state.trim() } : {}),
    ...(draft.postalCode.trim() !== '' ? { postalCode: draft.postalCode.trim() } : {}),
    ...(draft.country.trim() !== '' ? { country: draft.country.trim() } : {}),
  };
}

/** The display form of an address: the payload, or the structured parts. */
export function addressLabel(address: AddressRecord | undefined): string {
  if (!address) {
    return '';
  }
  const text = address.address?.trim();
  if (text !== undefined && text !== '') {
    return text.replace(/\n+/g, ', ');
  }
  return [address.city, address.state, address.postalCode, address.country]
    .filter((part) => part !== undefined && part !== '')
    .join(', ');
}
