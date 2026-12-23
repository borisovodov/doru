import { describe, expect, it } from 'vitest';
import { centerViewport, fitViewport, revealViewport, screenToWorld, worldToScreen, type Rect } from '../src';

function bounds(width: number, height: number, x = 0, y = 0): Rect {
  return { x, y, width, height };
}

describe('fitViewport', () => {
  it('centers the bounds in the canvas', () => {
    const viewport = fitViewport(bounds(200, 100, 50, 10), 1000, 500);
    expect(viewport.x).toBeCloseTo((1000 - 200 * viewport.zoom) / 2 - 50 * viewport.zoom);
    expect(viewport.y).toBeCloseTo((500 - 100 * viewport.zoom) / 2 - 10 * viewport.zoom);
  });

  it('never zooms in beyond maxZoom for small charts', () => {
    const viewport = fitViewport(bounds(100, 50), 2000, 2000, { maxZoom: 1 });
    expect(viewport.zoom).toBe(1);
  });

  it('zooms out for large charts and stays above the floor', () => {
    const viewport = fitViewport(bounds(10_000, 10_000), 1000, 800);
    expect(viewport.zoom).toBeGreaterThanOrEqual(0.1);
    expect(viewport.zoom).toBeLessThan(1);
  });

  it('keeps zoom at the floor for enormous charts', () => {
    const viewport = fitViewport(bounds(1_000_000, 1_000_000), 1000, 800);
    expect(viewport.zoom).toBe(0.1);
  });

  it('respects custom min and max zoom', () => {
    const viewport = fitViewport(bounds(10, 10), 1000, 800, { minZoom: 0.5, maxZoom: 0.75 });
    expect(viewport.zoom).toBe(0.75);
  });
});

describe('centerViewport', () => {
  it('centers the bounds at the current zoom', () => {
    const viewport = { x: 40, y: -12, zoom: 1.5 };
    const centered = centerViewport(viewport, 800, 600, bounds(180, 64, 100, 50));
    // Bounds center is world (190, 82); it should land at screen (400, 300).
    expect(centered.zoom).toBe(1.5);
    expect(centered.x).toBeCloseTo(400 - 190 * 1.5);
    expect(centered.y).toBeCloseTo(300 - 82 * 1.5);
  });

  it('maps the bounds center to the canvas center', () => {
    const centered = centerViewport({ x: 0, y: 0, zoom: 0.75 }, 1024, 768, bounds(200, 100, -40, -60));
    const point = worldToScreen({ x: -40 + 100, y: -60 + 50 }, centered);
    expect(point.x).toBeCloseTo(512);
    expect(point.y).toBeCloseTo(384);
  });

  it('preserves zoom even when the bounds are already centered', () => {
    const viewport = { x: 100, y: 50, zoom: 2 };
    const centered = centerViewport(viewport, 800, 600, bounds(160, 80, -80, -40));
    expect(centered).toEqual({ x: 400, y: 300, zoom: 2 });
  });
});

describe('revealViewport', () => {
  const viewport = { x: 0, y: 0, zoom: 1 };

  it('leaves bounds inside the margin untouched', () => {
    expect(revealViewport(viewport, 800, 600, bounds(180, 92, 100, 100))).toEqual(viewport);
  });

  it('pans the minimum amount for bounds outside the right and bottom edges', () => {
    expect(revealViewport(viewport, 800, 600, bounds(180, 92, 700, 500))).toEqual({ x: -96, y: -8, zoom: 1 });
  });

  it('pans the minimum amount for bounds outside the left and top edges', () => {
    expect(revealViewport(viewport, 800, 600, bounds(180, 92, -100, -50))).toEqual({ x: 116, y: 66, zoom: 1 });
  });

  it('preserves the current zoom', () => {
    const zoomed = { x: 0, y: 0, zoom: 2 };
    expect(revealViewport(zoomed, 800, 600, bounds(180, 92, 100, 100))).toEqual(zoomed);
  });
});

describe('coordinate conversion', () => {
  it('round-trips screen and world points', () => {
    const viewport = { x: 40, y: -12, zoom: 1.5 };
    const point = { x: 320, y: 180 };
    const roundTrip = worldToScreen(screenToWorld(point, viewport), viewport);
    expect(roundTrip.x).toBeCloseTo(point.x);
    expect(roundTrip.y).toBeCloseTo(point.y);
  });
});
