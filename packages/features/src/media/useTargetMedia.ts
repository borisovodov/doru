import { useCallback, useMemo, useState } from 'react';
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
 * target-scoped reload after a mutation. The local reload keeps tiles current
 * when the tree refresh fails; a new tree snapshot always wins over it.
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
  const media =
    override !== null && targetId !== undefined && override.source === filtered && override.targetId === targetId
      ? override.items
      : filtered;
  const refresh = useCallback(async () => {
    if (targetId === undefined) {
      return;
    }
    const items = await api.getMediaFor(targetType, targetId);
    setOverride({ source: filtered, targetId, items });
  }, [api, filtered, targetId, targetType]);
  return { media, refresh };
}
