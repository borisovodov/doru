import { useCallback, useEffect, useState } from 'react';
import type { CitationRecord, ContactRecord, NewRecord, NoteRecord } from '@doru/domain';

/** The read methods every entity editor needs for its attachment sections. */
export interface AttachmentApi {
  getNotes(targetType: string, targetId: string): Promise<NewRecord<NoteRecord>[]>;
  getCitations(targetType: string, targetId: string): Promise<NewRecord<CitationRecord>[]>;
  getContacts(targetType: string, targetId: string): Promise<NewRecord<ContactRecord>[]>;
}

export interface AttachmentData {
  notes: NewRecord<NoteRecord>[];
  citations: NewRecord<CitationRecord>[];
  contacts: NewRecord<ContactRecord>[];
}

export interface UseAttachmentsOptions {
  /** Load citations. Repository cards no longer show them and skip the read. */
  includeCitations?: boolean;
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
  { includeCitations = true }: UseAttachmentsOptions = {},
): AttachmentData & { refresh: () => Promise<void> } {
  const [data, setData] = useState<AttachmentData>(emptyAttachments);

  const load = useCallback(async (): Promise<AttachmentData> => {
    if (targetId === undefined) {
      return emptyAttachments();
    }
    const [notes, contacts, citations] = await Promise.all([
      api.getNotes(targetType, targetId),
      api.getContacts(targetType, targetId),
      includeCitations ? api.getCitations(targetType, targetId) : Promise.resolve([] as NewRecord<CitationRecord>[]),
    ]);
    return { notes, citations, contacts };
  }, [targetType, targetId, api, includeCitations]);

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
