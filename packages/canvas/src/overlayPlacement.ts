import type { OverlayPosition } from './types';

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
