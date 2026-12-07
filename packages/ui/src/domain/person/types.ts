import type { MediaRecord } from '@doru/domain';

export interface MediaWithPath extends MediaRecord {
  /** Absolute path of the single file; empty for external/unresolved media. */
  absolutePath: string;
}

export type CardAction = 'child' | 'spouse' | 'parent' | 'sibling' | 'edit';
