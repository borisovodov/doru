import { describe, expect, it } from 'vitest';
import { clampOverlayHorizontal } from '../src/overlayPlacement';

describe('clampOverlayHorizontal', () => {
  it('leaves an overlay that already fits untouched', () => {
    expect(clampOverlayHorizontal({ centerX: 400, contentWidth: 304, canvasWidth: 1000 })).toEqual({
      centerX: 400,
      shift: 0,
    });
  });

  it('moves an overlay away from the right canvas edge and reports a negative shift', () => {
    const result = clampOverlayHorizontal({ centerX: 980, contentWidth: 304, canvasWidth: 1000 });
    expect(result.centerX).toBe(1000 - 8 - 304 / 2);
    expect(result.shift).toBeCloseTo(result.centerX - 980);
    expect(result.shift).toBeLessThan(0);
  });

  it('moves an overlay away from the left canvas edge and reports a positive shift', () => {
    const result = clampOverlayHorizontal({ centerX: 20, contentWidth: 304, canvasWidth: 1000 });
    expect(result.centerX).toBe(8 + 304 / 2);
    expect(result.shift).toBeCloseTo(result.centerX - 20);
    expect(result.shift).toBeGreaterThan(0);
  });

  it('centres an overlay wider than the usable canvas', () => {
    expect(clampOverlayHorizontal({ centerX: 60, contentWidth: 1200, canvasWidth: 1000 })).toEqual({
      centerX: 500,
      shift: 440,
    });
  });

  it('does nothing before the first measurement or in jsdom', () => {
    expect(clampOverlayHorizontal({ centerX: 120, contentWidth: 0, canvasWidth: 0 })).toEqual({
      centerX: 120,
      shift: 0,
    });
    expect(clampOverlayHorizontal({ centerX: 120, contentWidth: 304, canvasWidth: 0 })).toEqual({
      centerX: 120,
      shift: 0,
    });
  });

  it('accepts a custom canvas margin', () => {
    const result = clampOverlayHorizontal({ centerX: 980, contentWidth: 304, canvasWidth: 1000, margin: 2 });
    expect(result.centerX).toBe(1000 - 2 - 304 / 2);
  });
});
