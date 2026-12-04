import type { MediaLinkRecord } from '@doru/core';
import { isImagePath } from '@doru/core/model';

/** Primary photo URLs grouped by target type, then target id. */
export type TargetPhotos = ReadonlyMap<string, ReadonlyMap<string, string>>;

const EMPTY_BY_ID: ReadonlyMap<string, string> = new Map();

/** Media files that can supply a sidebar or card thumbnail. */
export interface MediaPhotoSource {
  path: string;
  absolutePath: string;
  links?: readonly Pick<MediaLinkRecord, 'targetType' | 'targetId' | 'primary'>[] | undefined;
}

/**
 * Resolves the primary media URL of every target. An explicit primary link
 * wins; otherwise the first linked file stays the effective main photo.
 */
export function buildTargetPhotos(media: readonly MediaPhotoSource[]): TargetPhotos {
  const fallback = new Map<string, Map<string, string>>();
  const explicit = new Map<string, Map<string, string>>();
  for (const item of media) {
    if (item.absolutePath === '' || !isImagePath(item.path)) {
      continue;
    }
    const url = `doru-media://local/?path=${encodeURIComponent(item.absolutePath)}`;
    for (const link of item.links ?? []) {
      const fallbackForType = fallback.get(link.targetType) ?? new Map<string, string>();
      const explicitForType = explicit.get(link.targetType) ?? new Map<string, string>();
      if (!fallbackForType.has(link.targetId)) {
        fallbackForType.set(link.targetId, url);
      }
      if (link.primary === true && !explicitForType.has(link.targetId)) {
        explicitForType.set(link.targetId, url);
      }
      fallback.set(link.targetType, fallbackForType);
      explicit.set(link.targetType, explicitForType);
    }
  }
  const photos = new Map<string, ReadonlyMap<string, string>>();
  for (const type of new Set([...fallback.keys(), ...explicit.keys()])) {
    photos.set(type, new Map([...(fallback.get(type) ?? []), ...(explicit.get(type) ?? [])]));
  }
  return photos;
}

/** The photo map of one target type, or an empty map when it has none. */
export function photosFor(targetPhotos: TargetPhotos | undefined, targetType: string): ReadonlyMap<string, string> {
  return targetPhotos?.get(targetType) ?? EMPTY_BY_ID;
}
