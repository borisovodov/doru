import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MediaWithPath } from '@doru/ui/domain';

/** The read method needed to reload one target's media list. */
export interface TargetMediaApi {
  getMediaFor(targetType: string, targetId: string): Promise<MediaWithPath[]>;
}

interface MediaOverride {
  source: MediaWithPath[];
  targetId: string;
  items: MediaWithPath[];
}

/**
 * The media list of one target: the tree snapshot filtered by link, plus a
 * target-scoped read on open and after each mutation. The latest read keeps
 * stale tiles from surviving a failed tree refresh; a newer tree snapshot
 * still wins, and only the newest in-flight read may update the list.
 */
export function useTargetMedia(
  targetType: string,
  targetId: string | undefined,
  treeMedia: MediaWithPath[],
  api: TargetMediaApi,
): { media: MediaWithPath[]; refresh: () => Promise<void> } {
  const filtered = useMemo(
    () =>
      targetId === undefined
        ? []
        : treeMedia.filter((item) =>
            item.links?.some((link) => link.targetType === targetType && link.targetId === targetId),
          ),
    [targetId, targetType, treeMedia],
  );
  const [override, setOverride] = useState<MediaOverride | null>(null);
  const requestSequenceRef = useRef(0);

  const load = useCallback(
    async (source: MediaWithPath[]): Promise<void> => {
      if (targetId === undefined) {
        return;
      }
      const sequence = ++requestSequenceRef.current;
      const items = await api.getMediaFor(targetType, targetId);
      if (sequence !== requestSequenceRef.current) {
        return;
      }
      setOverride({ source, targetId, items });
    },
    [api, targetId, targetType],
  );

  useEffect(() => {
    if (targetId === undefined) {
      requestSequenceRef.current += 1;
      return;
    }
    void load(filtered).catch(() => undefined);
    return () => {
      requestSequenceRef.current += 1;
    };
  }, [filtered, load, targetId]);

  const refresh = useCallback(() => load(filtered), [filtered, load]);
  const media =
    override !== null && targetId !== undefined && override.source === filtered && override.targetId === targetId
      ? override.items
      : filtered;
  return { media, refresh };
}
