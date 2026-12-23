import type { OverlayPosition } from './types';

const DEFAULT_OVERLAY_EDGE_MARGIN = 8;

export interface OverlayPlacementInput {
  /** The side requested by the caller. */
  position: OverlayPosition;
  /** Natural (unconstrained) height of the overlay content. */
  contentHeight: number;
  /** Distance from the canvas top to the top edge of a top-placed overlay. */
  spaceAbove: number;
  /** Distance from the bottom anchor line to the canvas bottom. */
  spaceBelow: number;
}

export interface OverlayPlacement {
  position: OverlayPosition;
  /** Applied when neither side fits; the caller scrolls the overlay. */
  maxHeight: number | undefined;
}

export interface HorizontalClampInput {
  /** The desired overlay centre in canvas coordinates. */
  centerX: number;
  /** Measured overlay width in screen pixels. */
  contentWidth: number;
  /** Canvas root width in screen pixels. */
  canvasWidth: number;
  /** Minimum distance between the overlay and either canvas edge. */
  margin?: number | undefined;
}

export interface HorizontalClamp {
  /** The centre the overlay should use, clamped inside the canvas. */
  centerX: number;
  /** How far the overlay moved from its desired centre (positive = right). */
  shift: number;
}

/**
 * Keeps a screen-space overlay inside the canvas. The returned `shift` lets a
 * caller keep an arrow pointing at the original anchor after the surface has
 * been nudged away from an edge. Zero-sized measurements (jsdom, the first
 * render) leave the desired position untouched.
 */
export function clampOverlayHorizontal({
  centerX,
  contentWidth,
  canvasWidth,
  margin = DEFAULT_OVERLAY_EDGE_MARGIN,
}: HorizontalClampInput): HorizontalClamp {
  if (contentWidth <= 0 || canvasWidth <= 0) {
    return { centerX, shift: 0 };
  }

  const halfWidth = contentWidth / 2;
  const minimum = margin + halfWidth;
  const maximum = canvasWidth - margin - halfWidth;
  if (minimum > maximum) {
    const centered = canvasWidth / 2;
    return { centerX: centered, shift: centered - centerX };
  }

  const clamped = Math.min(Math.max(centerX, minimum), maximum);
  return { centerX: clamped, shift: clamped - centerX };
}

/**
 * Chooses which side of the anchor shows the overlay.
 *
 * The requested side wins when the content fits there. Otherwise the overlay
 * flips to the opposite side, but only when it fits there too. When neither
 * side has enough room, the side with more space wins and the caller
 * constrains the height so the overlay scrolls instead of spilling past the
 * canvas edge.
 */
export function resolveOverlayPlacement({
  position,
  contentHeight,
  spaceAbove,
  spaceBelow,
}: OverlayPlacementInput): OverlayPlacement {
  // Before the first layout measurement, keep the requested side unconstrained.
  if (contentHeight <= 0) {
    return { position, maxHeight: undefined };
  }

  const fitsAbove = contentHeight <= spaceAbove;
  const fitsBelow = contentHeight <= spaceBelow;
  if (position === 'top' ? fitsAbove : fitsBelow) {
    return { position, maxHeight: undefined };
  }

  const opposite: OverlayPosition = position === 'top' ? 'bottom' : 'top';
  const oppositeSpace = position === 'top' ? spaceBelow : spaceAbove;
  if (contentHeight <= oppositeSpace) {
    return { position: opposite, maxHeight: undefined };
  }

  // Neither side fits: keep the roomier one and let the overlay scroll.
  const useBottom = spaceBelow > spaceAbove || (spaceBelow === spaceAbove && position === 'bottom');
  return {
    position: useBottom ? 'bottom' : 'top',
    maxHeight: Math.max(useBottom ? spaceBelow : spaceAbove, 0),
  };
}
