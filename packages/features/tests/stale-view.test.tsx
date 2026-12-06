import { describe, expect, it } from 'vitest';
import { shouldClearStaleView } from '../src/tree/TreeCanvas';

describe('shouldClearStaleView', () => {
  it('clears the notice when the reload published and no newer write committed', () => {
    expect(shouldClearStaleView(true, 2, 2)).toBe(true);
  });

  it('keeps the notice when the reload was discarded as obsolete', () => {
    expect(shouldClearStaleView(false, 2, 2)).toBe(false);
  });

  it('keeps the notice when a newer relative write committed during the retry', () => {
    expect(shouldClearStaleView(true, 2, 3)).toBe(false);
  });
});
