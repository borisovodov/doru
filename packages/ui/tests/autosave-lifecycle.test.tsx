import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useState, useRef, type ReactNode } from 'react';
import {
  AutoSaveTabProvider,
  flushAllAutoSaves,
  flushAutoSaves,
  registerAutoSaveFlush,
  useAutoSaveOnBlur,
} from '../src/lib';

function provider(tabId: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AutoSaveTabProvider tabId={tabId}>{children}</AutoSaveTabProvider>;
  };
}

function DeferredField({ onSave }: { onSave: (value: string) => void }) {
  const [text, setText] = useState('');
  const [draft, setDraft] = useState('');
  const savedRef = useRef('');
  const auto = useAutoSaveOnBlur({
    enabled: true,
    isDirty: () => draft !== savedRef.current,
    save: () => {
      savedRef.current = draft;
      onSave(draft);
    },
  });
  return (
    <div onBlur={auto.onBlur}>
      <input
        aria-label="deferred"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => setDraft(text)}
      />
    </div>
  );
}

describe('autosave lifecycle', () => {
  it('saveSoon reads the latest render after an onChange update', async () => {
    const saves: string[] = [];
    function Harness() {
      const [value, setValue] = useState('before');
      const savedRef = useRef('');
      const auto = useAutoSaveOnBlur({
        enabled: true,
        isDirty: () => value !== savedRef.current,
        save: () => {
          savedRef.current = value;
          saves.push(value);
        },
      });
      return { auto, setValue };
    }

    const { result } = renderHook(() => Harness(), { wrapper: provider('person:p1') });
    act(() => {
      result.current.setValue('after');
      result.current.auto.saveSoon();
    });

    await waitFor(() => expect(saves).toEqual(['after']));
  });

  it('keeps a cancelled editor dirty and blocks closing until its delete is released', async () => {
    const dirty = { value: true };
    const save = vi.fn(async () => undefined);
    const { result, unmount } = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => dirty.value,
          save,
        }),
      { wrapper: provider('person:p1') },
    );

    act(() => result.current.cancel());
    expect(await flushAutoSaves('person:p1')).toBe(false);
    expect(save).not.toHaveBeenCalled();

    act(() => result.current.release());
    expect(await flushAutoSaves('person:p1')).toBe(true);
    unmount();
  });

  it('closes after a successful save clears the dirty state', async () => {
    const dirty = { value: true };
    const save = vi.fn(async () => {
      dirty.value = false;
    });
    const { unmount } = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => dirty.value,
          save,
        }),
      { wrapper: provider('task:t1') },
    );

    expect(await flushAutoSaves('task:t1')).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('discards an invalid draft without saving and lets the tab close', async () => {
    const dirty = { value: true };
    const valid = { value: false };
    const save = vi.fn(async () => {
      dirty.value = false;
    });
    const { result, unmount } = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => dirty.value,
          isValid: () => valid.value,
          save,
        }),
      { wrapper: provider('task:t1') },
    );

    expect(await flushAutoSaves('task:t1')).toBe(true);
    expect(save).not.toHaveBeenCalled();
    expect(result.current.failed).toBe(false);

    valid.value = true;
    expect(await flushAutoSaves('task:t1')).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('closes after discarding an invalid queued draft even when the earlier write failed', async () => {
    const dirty = { value: true };
    const valid = { value: true };
    let rejectSave!: () => void;
    const save = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSave = () => reject(new Error('write failed'));
        }),
    );
    const { unmount } = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => dirty.value,
          isValid: () => valid.value,
          save,
        }),
      { wrapper: provider('task:t1') },
    );

    const first = flushAutoSaves('task:t1');
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);

    valid.value = false;
    const second = flushAutoSaves('task:t1');
    rejectSave();

    expect(await first).toBe(true);
    expect(await second).toBe(true);
    unmount();
  });

  it('rechecks tabs that became dirty while another tab was still saving', async () => {
    let releaseSlow!: () => void;
    const slow = new Promise<void>((resolve) => {
      releaseSlow = resolve;
    });
    const dirty = { value: false };
    const unregisterFast = registerAutoSaveFlush('person:fast', {
      flush: async () => true,
      isDirty: () => dirty.value,
    });
    const unregisterSlow = registerAutoSaveFlush('person:slow', {
      flush: async () => {
        await slow;
        return true;
      },
      isDirty: () => false,
    });

    const closing = flushAllAutoSaves();
    // Let the fast tab finish its clean check while the slow one is pending,
    // then make the fast tab dirty as if the user typed again.
    await new Promise((resolve) => setTimeout(resolve, 10));
    dirty.value = true;
    releaseSlow();

    expect(await closing).toBe(false);
    unregisterFast();
    unregisterSlow();
  });

  it('saves a draft reverted while its previous write was pending', async () => {
    const dirty = { value: true };
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const second = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    let saves = 0;
    const save = vi.fn(async () => {
      saves += 1;
      if (saves === 1) {
        await first;
      } else if (saves === 2) {
        await second;
      }
    });
    const { unmount } = renderHook(() => useAutoSaveOnBlur({ enabled: true, isDirty: () => dirty.value, save }), {
      wrapper: provider('person:p1'),
    });

    let firstSettled = false;
    let secondSettled = false;
    const firstFlush = flushAutoSaves('person:p1').then((result) => {
      firstSettled = true;
      return result;
    });
    expect(save).toHaveBeenCalledTimes(1);
    dirty.value = false;
    const secondFlush = flushAutoSaves('person:p1').then((result) => {
      secondSettled = true;
      return result;
    });
    releaseFirst();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(firstSettled).toBe(false);
    expect(secondSettled).toBe(false);
    expect(save).toHaveBeenCalledTimes(2);

    releaseSecond();
    expect(await firstFlush).toBe(true);
    expect(await secondFlush).toBe(true);
    unmount();
  });

  it('fails both flushes when the follow-up write rejects', async () => {
    const dirty = { value: true };
    let releaseFirst!: () => void;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let saves = 0;
    const save = vi.fn(async () => {
      saves += 1;
      if (saves === 1) {
        await first;
      } else {
        throw new Error('follow-up failed');
      }
    });
    const { unmount } = renderHook(() => useAutoSaveOnBlur({ enabled: true, isDirty: () => dirty.value, save }), {
      wrapper: provider('person:p1'),
    });

    const firstFlush = flushAutoSaves('person:p1');
    dirty.value = false;
    const secondFlush = flushAutoSaves('person:p1');
    releaseFirst();

    expect(await firstFlush).toBe(false);
    expect(await secondFlush).toBe(false);
    expect(save).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('does not report clean while a registered write is still unsettled', async () => {
    let flushes = 0;
    const unregister = registerAutoSaveFlush('task:t1', {
      flush: async () => {
        flushes += 1;
        return true;
      },
      isDirty: () => false,
      isSaving: () => flushes < 2,
    });

    expect(await flushAllAutoSaves()).toBe(true);
    expect(flushes).toBe(2);
    unregister();
  });

  it('flushes every registered tab before a window closes', async () => {
    const firstDirty = { value: true };
    const secondDirty = { value: true };
    const first = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => firstDirty.value,
          save: async () => {
            firstDirty.value = false;
          },
        }),
      { wrapper: provider('person:p1') },
    );
    const second = renderHook(
      () =>
        useAutoSaveOnBlur({
          enabled: true,
          isDirty: () => secondDirty.value,
          save: async () => {
            secondDirty.value = false;
          },
        }),
      { wrapper: provider('person:p2') },
    );

    expect(await flushAllAutoSaves()).toBe(true);
    expect(firstDirty.value).toBe(false);
    expect(secondDirty.value).toBe(false);
    first.unmount();
    second.unmount();
  });

  it('commits the focused field before flushing', async () => {
    const onSave = vi.fn();
    render(
      <AutoSaveTabProvider tabId="person:deferred">
        <DeferredField onSave={onSave} />
      </AutoSaveTabProvider>,
    );

    const input = screen.getByLabelText('deferred');
    act(() => input.focus());
    fireEvent.change(input, { target: { value: '1900' } });

    expect(await flushAllAutoSaves()).toBe(true);
    expect(onSave).toHaveBeenCalledWith('1900');
  });
});
