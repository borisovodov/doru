import { useEffect, useRef, useState } from 'react';
import type { AddressRecord } from '@doru/core';
import {
  addressDraftEmpty,
  addressDraftMatches,
  addressDraftToRecord,
  addressToDraft,
  emptyAddressDraft,
  type AddressDraft,
} from '@doru/ui/domain';

/** The address operations shared by the owner editors. */
export interface RegistryAddressApi {
  getAddress(id: string): Promise<AddressRecord | undefined>;
  addAddress(address: AddressRecord): Promise<unknown>;
  updateAddress(before: AddressRecord, after: AddressRecord): Promise<unknown>;
  deleteAddress(address: AddressRecord): Promise<unknown>;
}

/** An empty address draft whose first line carries the tab's default title. */
function emptyAddressDraftWithLine(line: string): AddressDraft {
  const draft = emptyAddressDraft();
  const first = draft.lines[0];
  return first === undefined || line === ''
    ? draft
    : { ...draft, lines: [{ ...first, value: line }, ...draft.lines.slice(1)] };
}

/**
 * The private address sub-form state shared by the owner editors. An
 * `addressId` loads the owner's only address into an editable draft; an empty
 * draft removes the stored record. Addresses are never shared between
 * owners, so there is no picker and no unlink-only state.
 */
export function useRegistryAddress(api: RegistryAddressApi, addressId: string | undefined, defaultLine = '') {
  const defaultLineRef = useRef(defaultLine);
  const [address, setAddress] = useState<AddressDraft>(() => emptyAddressDraftWithLine(defaultLineRef.current));
  const [addressLoaded, setAddressLoaded] = useState(false);
  const [addressLoadFailed, setAddressLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [addressBefore, setAddressBefore] = useState<AddressRecord | undefined>(undefined);
  const [addressSaveFailed, setAddressSaveFailed] = useState(false);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    let cancelled = false;
    setAddressLoadFailed(false);
    if (addressId !== undefined) {
      setAddressLoaded(false);
      void apiRef.current
        .getAddress(addressId)
        .then((loaded) => {
          if (cancelled) {
            return;
          }
          if (loaded) {
            setAddress(addressToDraft(loaded));
            setAddressBefore(loaded);
          } else {
            setAddress(emptyAddressDraftWithLine(defaultLineRef.current));
            setAddressBefore(undefined);
          }
          setAddressLoaded(true);
        })
        .catch(() => {
          if (!cancelled) {
            setAddressLoaded(false);
            setAddressLoadFailed(true);
          }
        });
    } else {
      setAddress(emptyAddressDraftWithLine(defaultLineRef.current));
      setAddressBefore(undefined);
      setAddressLoaded(true);
    }
    setAddressSaveFailed(false);
    return () => {
      cancelled = true;
    };
  }, [addressId, loadAttempt]);

  const retryLoad = () => {
    setAddressLoadFailed(false);
    setAddressLoaded(false);
    setLoadAttempt((current) => current + 1);
  };

  /** Persists a new/edited private address and returns the id to store. */
  const saveAddress = async (): Promise<string | undefined> => {
    if (!addressLoaded) {
      return addressId;
    }
    if (addressDraftEmpty(address)) {
      if (addressBefore !== undefined) {
        try {
          await api.deleteAddress(addressBefore);
        } catch (error) {
          setAddressSaveFailed(true);
          throw error;
        }
      }
      setAddressBefore(undefined);
      setAddress(emptyAddressDraftWithLine(defaultLineRef.current));
      return undefined;
    }
    const submitted = address;
    if (addressBefore !== undefined && addressDraftMatches(submitted, addressBefore)) {
      return addressBefore.id;
    }
    const record = addressDraftToRecord(submitted);
    if (addressBefore) {
      try {
        await api.updateAddress(addressBefore, record);
      } catch (error) {
        setAddressSaveFailed(true);
        // The stored address may have been deleted since it was loaded. Drop
        // the stale baseline so a retry recreates the row instead of calling
        // the same doomed update forever. A failed diagnostic lookup must not
        // replace the original save error.
        try {
          const checkedId = addressBefore.id;
          if ((await api.getAddress(checkedId)) === undefined) {
            setAddressBefore((current) => (current?.id === checkedId ? undefined : current));
          }
        } catch {
          // The diagnostic is best effort; keep the stale baseline.
        }
        throw error;
      }
    } else {
      try {
        await api.addAddress(record);
      } catch (error) {
        setAddressSaveFailed(true);
        throw error;
      }
    }
    setAddressSaveFailed(false);
    const idBySubmittedIndex = new Map<number, string>();
    let storedIndex = 0;
    submitted.lines.forEach((line, index) => {
      if (line.value.trim() === '') {
        return;
      }
      const stored = record.lines[storedIndex];
      storedIndex += 1;
      if (stored !== undefined) {
        idBySubmittedIndex.set(index, stored.id);
      }
    });
    setAddress((current) => {
      const linesUnchanged =
        current.lines.length === submitted.lines.length &&
        current.lines.every((line, index) => {
          const submittedLine = submitted.lines[index];
          return submittedLine !== undefined && line.id === submittedLine.id && line.value === submittedLine.value;
        });
      return {
        ...current,
        id: record.id,
        lines: linesUnchanged
          ? current.lines.map((line, index) => {
              const id = idBySubmittedIndex.get(index);
              return id === undefined ? line : { ...line, id };
            })
          : current.lines,
      };
    });
    setAddressBefore(record);
    return record.id;
  };

  /** Deletes the stored address and resets the editor to an empty draft. */
  const deleteAddress = async (): Promise<void> => {
    if (addressBefore === undefined) {
      return;
    }
    try {
      await api.deleteAddress(addressBefore);
    } catch (error) {
      setAddressSaveFailed(true);
      throw error;
    }
    setAddressBefore(undefined);
    setAddress(emptyAddressDraftWithLine(defaultLineRef.current));
    setAddressLoaded(true);
    setAddressSaveFailed(false);
  };

  /** Removes a fresh address after the owner that would reference it failed to save. */
  const rollbackAddress = async (id: string): Promise<void> => {
    const record = await api.getAddress(id);
    if (record !== undefined) {
      await api.deleteAddress(record);
    }
    // Keep the edited draft so the user can retry against a fresh row.
    setAddressBefore(undefined);
    setAddressLoaded(true);
    setAddressSaveFailed(false);
  };

  const clearAddressSaveFailure = () => setAddressSaveFailed(false);

  return {
    address,
    setAddress,
    addressLoaded,
    addressLoadFailed,
    addressBefore,
    addressSaveFailed,
    retryLoad,
    saveAddress,
    deleteAddress,
    rollbackAddress,
    clearAddressSaveFailure,
  };
}
