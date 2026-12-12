/** Resolves `true` when the reload published its snapshot, `false` when it was discarded. */
export type RefreshTree = () => Promise<boolean>;
