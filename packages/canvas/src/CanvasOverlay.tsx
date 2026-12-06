import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { OverlayPosition, Rect } from './types';
import { useCanvasViewport } from './useCanvas';
import styles from './canvas.module.css';

export interface CanvasOverlayProps {
  /** World-space rectangle the overlay is anchored to. */
  anchor: Rect;
  position?: OverlayPosition | undefined;
  /** Gap between the anchor and the overlay in screen pixels. */
  offset?: number | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/**
 * A screen-space element pinned to a world rectangle (a selected card's
 * toolbar, for example). It stays the same size at every zoom level.
 *
 * Top overlays flip below their anchor when the measured content would extend
 * past the canvas top, so a tall overlay near the edge stays fully visible.
 * The measurement runs in a layout effect before paint; the canvas still has
 * no per-node ResizeObserver.
 */
export function CanvasOverlay({ anchor, position = 'top', offset = 8, className, children }: CanvasOverlayProps) {
  const viewport = useCanvasViewport();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState(0);

  // Viewport pan/zoom only moves the overlay; it does not change its measured
  // content, so only the children are a dependency.
  useLayoutEffect(() => {
    const element = overlayRef.current;
    if (element === null) {
      return;
    }
    const height = element.offsetHeight;
    setMeasuredHeight((current) => (current === height ? current : height));
  }, [children]);

  const centerX = anchor.x + anchor.width / 2;
  const left = viewport.x + centerX * viewport.zoom;
  const above = viewport.y + anchor.y * viewport.zoom - offset;
  // A top overlay is translated up by its own height, so it is fully visible
  // only when the anchor line is at least that far below the canvas top.
  const flip = position === 'top' && measuredHeight > 0 && above - measuredHeight < 0;
  const resolvedPosition: OverlayPosition = flip ? 'bottom' : position;
  const top = resolvedPosition === 'top' ? above : viewport.y + (anchor.y + anchor.height) * viewport.zoom + offset;
  return (
    <div
      ref={overlayRef}
      className={[styles['overlay'], className].filter(Boolean).join(' ')}
      style={{
        left,
        top,
        transform: resolvedPosition === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
      }}
      data-canvas-overlay
      data-canvas-no-pan
    >
      {children}
    </div>
  );
}
