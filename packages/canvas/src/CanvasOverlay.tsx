import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { clampOverlayHorizontal, resolveOverlayPlacement } from './overlayPlacement';
import type { OverlayPosition, Rect } from './types';
import { useCanvasViewport } from './useCanvas';
import styles from './canvas.module.css';

const DEFAULT_OVERLAY_OFFSET = 8;

export interface CanvasOverlayProps {
  /** World-space rectangle the overlay is anchored to. */
  anchor: Rect;
  position?: OverlayPosition | undefined;
  /** Gap between the anchor and the overlay in screen pixels. */
  offset?: number | undefined;
  className?: string | undefined;
  children: ReactNode;
}

interface OverlayMeasurement {
  contentHeight: number;
  contentWidth: number;
  canvasHeight: number;
  canvasWidth: number;
}

/**
 * A screen-space element pinned to a world rectangle (a selected card's
 * toolbar, for example). It stays the same size at every zoom level.
 *
 * A top overlay flips below its anchor when the content does not fit above
 * but fits below; an explicit bottom overlay mirrors that. When neither side
 * fits, the overlay keeps the side with more space and scrolls inside a
 * max-height constrained box instead of spilling past the canvas edge.
 * The measurement runs in a layout effect before paint; the canvas still has
 * no per-node ResizeObserver.
 */
export function CanvasOverlay({
  anchor,
  position = 'top',
  offset = DEFAULT_OVERLAY_OFFSET,
  className,
  children,
}: CanvasOverlayProps) {
  const viewport = useCanvasViewport();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [measurement, setMeasurement] = useState<OverlayMeasurement>({
    contentHeight: 0,
    contentWidth: 0,
    canvasHeight: 0,
    canvasWidth: 0,
  });

  // Pan/zoom and anchor movement change the overlay's available width, which
  // can rewrap its content; remeasure so the placement decision follows the
  // current layout. The previous render may have constrained the height, so
  // read scrollHeight for the natural content size and add back the border.
  useLayoutEffect(() => {
    const element = overlayRef.current;
    if (element === null) {
      return;
    }
    const canvas = element.closest<HTMLElement>('[data-canvas-root]');
    const measure = (): void => {
      const canvasHeight = canvas?.clientHeight ?? element.ownerDocument.defaultView?.innerHeight ?? 0;
      const canvasWidth = canvas?.clientWidth ?? element.ownerDocument.defaultView?.innerWidth ?? 0;
      const contentHeight = element.scrollHeight + (element.offsetHeight - element.clientHeight);
      const contentWidth = element.offsetWidth;
      setMeasurement((current) =>
        current.contentHeight === contentHeight &&
        current.contentWidth === contentWidth &&
        current.canvasHeight === canvasHeight &&
        current.canvasWidth === canvasWidth
          ? current
          : { contentHeight, contentWidth, canvasHeight, canvasWidth },
      );
    };
    measure();
    if (canvas === null) {
      return;
    }
    // The canvas can resize without a viewport or anchor change; keep the
    // clamped width in sync while an overlay is mounted.
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [children, viewport.x, viewport.y, viewport.zoom, anchor.x, anchor.y, anchor.width, anchor.height, offset]);

  const anchorCenterX = anchor.x + anchor.width / 2;
  const desiredLeft = viewport.x + anchorCenterX * viewport.zoom;
  const horizontal = clampOverlayHorizontal({
    centerX: desiredLeft,
    contentWidth: measurement.contentWidth,
    canvasWidth: measurement.canvasWidth,
  });
  const left = horizontal.centerX;
  // Top overlays are translated up by their own height, so `above` is both
  // the top edge of a top-placed overlay and the space it can occupy.
  const above = viewport.y + anchor.y * viewport.zoom - offset;
  const below = viewport.y + (anchor.y + anchor.height) * viewport.zoom + offset;
  const placement = resolveOverlayPlacement({
    position,
    contentHeight: measurement.contentHeight,
    spaceAbove: above,
    spaceBelow: measurement.canvasHeight - below,
  });
  const top = placement.position === 'top' ? above : below;
  // Only a height-constrained overlay has its own scroll to run; an
  // unconstrained one stays in the canvas pan gesture.
  return (
    <div
      ref={overlayRef}
      className={[styles['overlay'], className].filter(Boolean).join(' ')}
      style={
        {
          left,
          top,
          '--canvas-overlay-shift': `${horizontal.shift}px`,
          maxHeight: placement.maxHeight === undefined ? undefined : `${placement.maxHeight}px`,
          overflowY: placement.maxHeight === undefined ? undefined : 'auto',
          transform: placement.position === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
        } as CSSProperties
      }
      data-canvas-overlay
      data-placement={placement.position}
      data-canvas-no-pan
      data-canvas-no-wheel={placement.maxHeight === undefined ? undefined : true}
    >
      {children}
    </div>
  );
}
