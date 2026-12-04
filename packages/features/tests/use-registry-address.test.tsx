import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { emptyAddressDraft } from '@doru/ui/domain';
import { useRegistryAddress } from '../src/registries/useRegistryAddress';

describe('useRegistryAddress', () => {
  it('keeps the created id when the draft changes during the first save', async () => {
    const api = {
      getAddress: vi.fn(async () => undefined),
      addAddress: vi.fn(),
      updateAddress: vi.fn(async () => undefined),
      deleteAddress: vi.fn(async () => undefined),
    };
    let resolveAdd!: () => void;
    api.addAddress.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        }),
    );

    const { result } = renderHook(() => useRegistryAddress(api, undefined));
    await waitFor(() => expect(result.current.addressLoaded).toBe(true));

    act(() => result.current.setAddress({ ...emptyAddressDraft(), address: 'First' }));
    let firstSave!: Promise<string | undefined>;
    act(() => {
      firstSave = result.current.saveAddress();
    });
    act(() => result.current.setAddress({ ...result.current.address, address: 'Second' }));
    await act(async () => {
      resolveAdd();
      await firstSave;
    });

    expect(result.current.address).toMatchObject({ address: 'Second' });
    expect(result.current.address.id).toBeDefined();

    await act(async () => {
      await result.current.saveAddress();
    });
    expect(api.addAddress).toHaveBeenCalledTimes(1);
    expect(api.updateAddress).toHaveBeenCalledTimes(1);
  });
});
