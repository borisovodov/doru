import { DEFAULT_TREE_LAYOUT_OPTIONS } from '@doru/tree-layout';

/** Must match the card size in TreeCanvas.css — the layout depends on it. */
export const CARD_WIDTH = 180;
export const CARD_HEIGHT = 64;
/** Default vertical gap between card rows; the layout may grow it dynamically. */
export const ROW_GAP = DEFAULT_TREE_LAYOUT_OPTIONS.rowGap;
