import { describe, expect, it } from 'vitest';
import { DEFAULT_TREE_LAYOUT_OPTIONS } from '@doru/tree-layout';
import { CARD_HEIGHT, DRAFT_CARD_HEIGHT } from '../src/tree/sizes';

describe('tree card sizes', () => {
  it('keeps the card height in sync with the tree layout default', () => {
    expect(CARD_HEIGHT).toBe(80);
    expect(DEFAULT_TREE_LAYOUT_OPTIONS.cardHeight).toBe(CARD_HEIGHT);
    expect(DRAFT_CARD_HEIGHT).toBe(92);
  });
});
