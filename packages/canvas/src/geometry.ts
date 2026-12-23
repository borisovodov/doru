import type { FitOptions, Point, Rect, Viewport } from './types';

const DEFAULT_FIT_PADDING = 0.1;
const DEFAULT_MIN_ZOOM = 0.1;
const DEFAULT_MAX_ZOOM = 2;
const MIN_CANVAS_SIZE = 1;
const DEFAULT_REVEAL_MARGIN = 16;
const MAC_PINCH_FACTOR = 10;
const WHEEL_LINE_SCALE = 0.05;
const WHEEL_PAGE_SCALE = 1;
const WHEEL_PIXEL_SCALE = 0.002;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Converts a point in screen (canvas-relative) coordinates to world coordinates. */
export function screenToWorld(point: Point, viewport: Viewport): Point {
  return {
    x: (point.x - viewport.x) / viewport.zoom,
    y: (point.y - viewport.y) / viewport.zoom,
  };
}

/** Converts a point in world coordinates to screen (canvas-relative) coordinates. */
export function worldToScreen(point: Point, viewport: Viewport): Point {
  return {
    x: point.x * viewport.zoom + viewport.x,
    y: point.y * viewport.zoom + viewport.y,
  };
}

/**
 * Computes the viewport that fits `bounds` into a `width` x `height` canvas:
 * the whole bounds centered, with a padding fraction, never beyond maxZoom.
 */
export function fitViewport(bounds: Rect, width: number, height: number, options: FitOptions = {}): Viewport {
  const padding = options.padding ?? DEFAULT_FIT_PADDING;
  const minZoom = options.minZoom ?? DEFAULT_MIN_ZOOM;
  const maxZoom = options.maxZoom ?? DEFAULT_MAX_ZOOM;
  const safeWidth = Math.max(MIN_CANVAS_SIZE, width);
  const safeHeight = Math.max(MIN_CANVAS_SIZE, height);
  const fit = Math.min(safeWidth / bounds.width, safeHeight / bounds.height);
  const zoom = clamp(fit * (1 - padding), minZoom, maxZoom);
  return {
    x: (safeWidth - bounds.width * zoom) / 2 - bounds.x * zoom,
    y: (safeHeight - bounds.height * zoom) / 2 - bounds.y * zoom,
    zoom,
  };
}

/**
 * Returns the viewport that centers `bounds` in a `width` x `height` canvas
 * while preserving the current zoom.
 */
export function centerViewport(
  viewport: Viewport,
  viewportWidth: number,
  viewportHeight: number,
  bounds: Rect,
): Viewport {
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  return {
    x: viewportWidth / 2 - centerX * viewport.zoom,
    y: viewportHeight / 2 - centerY * viewport.zoom,
    zoom: viewport.zoom,
  };
}

/**
 * Returns the viewport that brings `bounds` inside the visible canvas. The
 * zoom is preserved and only the minimum pan is applied; bounds already
 * inside the margin are returned unchanged.
 */
export function revealViewport(
  viewport: Viewport,
  viewportWidth: number,
  viewportHeight: number,
  bounds: Rect,
  margin = DEFAULT_REVEAL_MARGIN,
): Viewport {
  const left = viewport.x + bounds.x * viewport.zoom;
  const top = viewport.y + bounds.y * viewport.zoom;
  const right = left + bounds.width * viewport.zoom;
  const bottom = top + bounds.height * viewport.zoom;
  let x = viewport.x;
  let y = viewport.y;
  if (left < margin) {
    x += margin - left;
  } else if (right > viewportWidth - margin) {
    x -= right - (viewportWidth - margin);
  }
  if (top < margin) {
    y += margin - top;
  } else if (bottom > viewportHeight - margin) {
    y -= bottom - (viewportHeight - margin);
  }
  return { x, y, zoom: viewport.zoom };
}

export function isMacOs(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac');
}

interface WheelLike {
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
}

/**
 * Normalizes a wheel delta the way `d3-zoom` expects it. Trackpad pinch on
 * macOS arrives as ctrl+wheel with small deltas and is amplified to feel like
 * the native pinch gesture.
 */
export function wheelDelta(event: WheelLike): number {
  const factor = event.ctrlKey && isMacOs() ? MAC_PINCH_FACTOR : 1;
  return (
    -event.deltaY *
    (event.deltaMode === 1 ? WHEEL_LINE_SCALE : event.deltaMode ? WHEEL_PAGE_SCALE : WHEEL_PIXEL_SCALE) *
    factor
  );
}
