import { DEFAULT_TREE_LAYOUT_OPTIONS } from '@doru/tree-layout';

/** Must match the card size in TreeCanvas.css — the layout depends on it. */
export const CARD_WIDTH = 180;
export const CARD_HEIGHT = 64;
/**
 * The taller in-canvas edit form: two name inputs plus the two-value sex
 * selector. It is a draft-only size; the tree layout still uses CARD_HEIGHT.
 */
export const DRAFT_CARD_HEIGHT = 92;
/** Default vertical gap between card rows; the layout may grow it dynamically. */
export const ROW_GAP = DEFAULT_TREE_LAYOUT_OPTIONS.rowGap;
