import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import { registerAutoSaveFlush, useAutoSaveTabId } from './autosaveRegistry';

export interface AutoSaveOnBlurOptions {
  /** Autosave is off for new-entity forms; they are created explicitly. */
  enabled: boolean;
  /** True when the current draft differs from the persisted record. */
  isDirty: () => boolean;
  /** False while the draft has a validation error; the write is skipped. */
  isValid?: () => boolean;
  save: () => void | Promise<void>;
}

/**
 * Saves an existing entity when the user leaves one of its fields.
 *
 * Moving between fields coalesces through a short delay, so tabbing across a
 * form produces one write. Leaving the editor or clicking outside flushes
 * immediately. Controls marked `data-autosave-skip` (Save, Create, Delete)
 * are ignored so an explicit action is never preceded by an extra write.
 * A pending save is flushed when the editor unmounts unless `cancel` was
 * called first (the tab is deleting the entity); `cancel` also blocks closing
 * until the delete settles.
 *
 * A draft that fails `isValid` is never written: the editor shows the field
 * error, and closing the tab discards the invalid draft instead of blocking.
 */
export function useAutoSaveOnBlur({ enabled, isDirty, isValid, save }: AutoSaveOnBlurOptions) {
  const tabId = useAutoSaveTabId();
  const saveRef = useRef(save);
  const dirtyRef = useRef(isDirty);
  const validRef = useRef(isValid);
  const cancelledRef = useRef<boolean>(false);
  const closeBlockedRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushPromiseRef = useRef<Promise<boolean> | null>(null);
  const queuedRef = useRef<boolean>(false);
  const deletePendingRef = useRef<boolean>(false);
  const deletedRef = useRef<boolean>(false);
  const [failed, setFailed] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [saveSoonNonce, setSaveSoonNonce] = useState(0);
  const saveSoonPendingRef = useRef(false);

  useEffect(() => {
    saveRef.current = save;
    dirtyRef.current = isDirty;
    validRef.current = isValid;
  }, [save, isDirty, isValid]);

  const setFailure = useCallback((value: boolean) => {
    if (mountedRef.current) {
      setFailed(value);
    }
  }, []);

  const clearTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
  }, []);

  const flush = useCallback((): Promise<boolean> => {
    if (!enabled || cancelledRef.current) {
      return Promise.resolve(true);
    }
    if (flushPromiseRef.current !== null) {
      queuedRef.current = true;
      return flushPromiseRef.current;
    }
    const run = async (): Promise<boolean> => {
      let success = true;
      let again = true;
      let forceSave = false;
      while (again) {
        again = false;
        if (cancelledRef.current) {
          break;
        }
        const valid = validRef.current;
        if (valid !== undefined && !valid()) {
          // The editor owns the field error; a validation failure is not a
          // write failure and must never reach the database. The discarded
          // draft also makes any queued close successful.
          queuedRef.current = false;
          success = true;
          setFailure(false);
          break;
        }
        if (!forceSave && !dirtyRef.current()) {
          queuedRef.current = false;
          setFailure(false);
          break;
        }
        forceSave = false;
        try {
          await saveRef.current();
          success = true;
          setFailure(false);
        } catch {
          // The editor owns the error UI; keep the draft for the next attempt.
          success = false;
          setFailure(true);
        }
        // A concurrent flush marks the queue while this run is awaiting.
        // oxlint-disable-next-line typescript/no-unnecessary-condition
        if (queuedRef.current && !cancelledRef.current) {
          queuedRef.current = false;
          again = true;
          // A request that arrived during the write may describe a draft
          // edited after the write captured its values. Save it even when the
          // stale dirty callback now compares equal to the old baseline.
          forceSave = true;
          // Let React commit the saved baseline before the next dirty check.
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
      return success;
    };
    const promise = run().finally(() => {
      if (flushPromiseRef.current === promise) {
        flushPromiseRef.current = null;
      }
    });
    flushPromiseRef.current = promise;
    return promise;
  }, [enabled, setFailure]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const flushForClose = useCallback(async (): Promise<boolean> => {
    if (closeBlockedRef.current) {
      return false;
    }
    clearTimer();
    const success = await flush();
    return success && !closeBlockedRef.current;
  }, [clearTimer, flush]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    closeBlockedRef.current = true;
    deletePendingRef.current = true;
    deletedRef.current = false;
    queuedRef.current = false;
    if (mountedRef.current) {
      setPendingDelete(true);
    }
    clearTimer();
  }, [clearTimer]);

  const resume = useCallback(() => {
    cancelledRef.current = false;
    closeBlockedRef.current = false;
    deletePendingRef.current = false;
    deletedRef.current = false;
    if (mountedRef.current) {
      setPendingDelete(false);
    }
  }, []);

  /** Allows a successful deletion to close the tab while autosave stays off. */
  const release = useCallback(() => {
    closeBlockedRef.current = false;
    deletePendingRef.current = false;
    deletedRef.current = true;
    if (mountedRef.current) {
      setPendingDelete(false);
    }
  }, []);

  /** Saves after the current render, for edits whose trigger disappears. */
  const saveSoon = useCallback(() => {
    if (!enabled || cancelledRef.current) {
      return;
    }
    clearTimer();
    saveSoonPendingRef.current = true;
    setSaveSoonNonce((value) => value + 1);
  }, [clearTimer, enabled]);

  useEffect(() => {
    if (!saveSoonPendingRef.current) {
      return;
    }
    saveSoonPendingRef.current = false;
    void flushRef.current();
  }, [saveSoonNonce]);

  const retry = useCallback(() => {
    if (deletePendingRef.current) {
      return;
    }
    cancelledRef.current = false;
    closeBlockedRef.current = false;
    deletedRef.current = false;
    void flush();
  }, [flush]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
      if (!cancelledRef.current) {
        // The tab is closing before the draft was persisted; flush it now.
        void flushRef.current();
      }
    };
  }, [clearTimer]);

  useEffect(() => {
    if (!enabled || tabId === null) {
      return undefined;
    }
    return registerAutoSaveFlush(tabId, {
      flush: flushForClose,
      // A pending delete keeps the editor registered and dirty; only a
      // successful release (the entity is gone) makes the draft clean. An
      // invalid draft is discarded on close, so it never blocks the tab.
      isDirty: () => !deletedRef.current && validRef.current?.() !== false && dirtyRef.current(),
      isSaving: () => flushPromiseRef.current !== null || queuedRef.current,
    });
  }, [enabled, flushForClose, tabId]);

  const onBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (!enabled || cancelledRef.current) {
        return;
      }
      const next = event.relatedTarget;
      if (next instanceof Element && next.closest('[data-autosave-skip]') !== null) {
        clearTimer();
        return;
      }
      const target = event.target;
      const composite = target instanceof Element ? target.closest('[data-autosave-field]') : null;
      if (composite !== null && next instanceof Node && composite.contains(next)) {
        return;
      }
      const isField =
        (target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]')) ||
        composite !== null;
      const leftEditor = next === null || !event.currentTarget.contains(next);
      if (!isField && !leftEditor) {
        return;
      }
      clearTimer();
      if (leftEditor) {
        void flush();
        return;
      }
      timerRef.current = setTimeout(() => void flush(), 250);
    },
    [clearTimer, enabled, flush],
  );

  return { onBlur, failed, pendingDelete, retry, cancel, resume, release, saveSoon };
}
