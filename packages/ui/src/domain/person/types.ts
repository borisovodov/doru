import type { NewMediaRecord } from '@doru/domain';

export type MediaWithPath = NewMediaRecord & {
  /** Absolute path of the single file; empty for external/unresolved media. */
  absolutePath: string;
};
