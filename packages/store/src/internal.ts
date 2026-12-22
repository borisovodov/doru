/**
 * Internal entry point for `@doru/core` and test fixtures: the SQLite
 * repository, the mutation ops and the undo/redo queue. Product code outside
 * core must go through the genealogy service facade instead.
 */
export * from './db/repository';
export * from './ops';
export { sameRecord } from './ops/restore';
export type { NestedAttachments } from './ops/op';
