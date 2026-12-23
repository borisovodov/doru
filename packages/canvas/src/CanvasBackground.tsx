import { dotPattern } from './dotPattern';
import { useCanvasViewport } from './useCanvas';
import styles from './canvas.module.css';

const DEFAULT_DOT_GAP = 20;
const DEFAULT_DOT_SIZE = 1;
const DEFAULT_DOT_MIN_GAP = 0;
const DEFAULT_DOT_MIN_SIZE = 1;
const DEFAULT_DOT_MIN_OPACITY = 0;

export interface CanvasBackgroundProps {
  gap?: number | undefined;
  /** Dot diameter in world units. */
  size?: number | undefined;
  color?: string | undefined;
  /**
   * Minimum on-screen gap in CSS pixels. Keeps the pattern readable when the
   * viewport is zoomed far out and the browser would otherwise rasterize the
   * tiny tiles as a solid tint.
   */
  minGap?: number | undefined;
  /** Minimum dot diameter in CSS pixels. */
  minSize?: number | undefined;
  /**
   * On-screen gap at which the pattern is fully opaque. Below it the pattern
   * fades toward `minOpacity` as the gap approaches `minGap`, so a dense grid
   * never turns into visual noise. Omit to keep a constant opacity. Values at
   * or below `minGap` disable the fade.
   */
  fadeGap?: number | undefined;
  /** Opacity floor for the fade. Defaults to 0 (fully transparent). */
  minOpacity?: number | undefined;
  className?: string | undefined;
}

/** A dots pattern that pans and zooms with the viewport. */
export function CanvasBackground({
  gap = DEFAULT_DOT_GAP,
  size = DEFAULT_DOT_SIZE,
  color = '#b1b1b7',
  minGap = DEFAULT_DOT_MIN_GAP,
  minSize = DEFAULT_DOT_MIN_SIZE,
  fadeGap,
  minOpacity = DEFAULT_DOT_MIN_OPACITY,
  className,
}: CanvasBackgroundProps) {
  const viewport = useCanvasViewport();
  const { gapPx, radiusPx, opacity } = dotPattern(viewport.zoom, {
    gap,
    size,
    minGap,
    minSize,
    fadeGap,
    minOpacity,
  });
  return (
    <div
      aria-hidden="true"
      className={[styles['background'], className].filter(Boolean).join(' ')}
      data-canvas-background
      style={{
        backgroundImage: `radial-gradient(circle, ${color} ${radiusPx}px, transparent ${radiusPx}px)`,
        backgroundSize: `${gapPx}px ${gapPx}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        opacity,
      }}
    />
  );
}
