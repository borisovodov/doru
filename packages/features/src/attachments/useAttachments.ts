import { useCallback, useEffect, useState } from 'react';
import type { CitationRecord, ContactRecord, NoteRecord } from '@doru/core';

/** The read methods every entity editor needs for its attachment sections. */
export interface AttachmentApi {
  getNotes(targetType: string, targetId: string): Promise<NoteRecord[]>;
  getCitations(targetType: string, targetId: string): Promise<CitationRecord[]>;
  getContacts(targetType: string, targetId: string): Promise<ContactRecord[]>;
}

export interface AttachmentData {
  notes: NoteRecord[];
  citations: CitationRecord[];
  contacts: ContactRecord[];
}

const emptyAttachments = (): AttachmentData => ({
  notes: [],
  citations: [],
  contacts: [],
});

/**
 * Loads the attachment lists of one entity. The loader itself is pure (it
 * only returns data); the effect commits it through a promise callback, so
 * the React Compiler's synchronous-setState-in-effect rule stays satisfied.
 * `refresh` is for mutation callbacks, not for effects.
 */
export function useAttachments(
  targetType: string,
  targetId: string | undefined,
  api: AttachmentApi,
): AttachmentData & { refresh: () => Promise<void> } {
  const [data, setData] = useState<AttachmentData>(emptyAttachments);

  const load = useCallback(async (): Promise<AttachmentData> => {
    if (targetId === undefined) {
      return emptyAttachments();
    }
    const [notes, citations, contacts] = await Promise.all([
      api.getNotes(targetType, targetId),
      api.getCitations(targetType, targetId),
      api.getContacts(targetType, targetId),
    ]);
    return { notes, citations, contacts };
  }, [targetType, targetId, api]);

  useEffect(() => {
    let cancelled = false;
    void load().then((loaded) => {
      if (!cancelled) {
        setData(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const refresh = useCallback(async () => {
    setData(await load());
  }, [load]);

  return { ...data, refresh };
}
