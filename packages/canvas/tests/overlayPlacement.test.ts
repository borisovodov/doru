import { describe, expect, it } from 'vitest';
import { resolveOverlayPlacement } from '../src/overlayPlacement';

describe('resolveOverlayPlacement', () => {
  it('keeps a top overlay above when the content fits above', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 120, spaceAbove: 300, spaceBelow: 40 })).toEqual({
      position: 'top',
      maxHeight: undefined,
    });
  });

  it('flips a top overlay below when it only fits below', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 120, spaceAbove: 80, spaceBelow: 300 })).toEqual({
      position: 'bottom',
      maxHeight: undefined,
    });
  });

  it('keeps an explicit bottom overlay below when it fits below', () => {
    expect(
      resolveOverlayPlacement({ position: 'bottom', contentHeight: 120, spaceAbove: 40, spaceBelow: 300 }),
    ).toEqual({
      position: 'bottom',
      maxHeight: undefined,
    });
  });

  it('flips an explicit bottom overlay above when it only fits above', () => {
    expect(
      resolveOverlayPlacement({ position: 'bottom', contentHeight: 120, spaceAbove: 300, spaceBelow: 80 }),
    ).toEqual({
      position: 'top',
      maxHeight: undefined,
    });
  });

  it('keeps the roomier top side and constrains the height when neither side fits', () => {
    // The review example: a 280px picker above a card at y=280 in a 400px
    // canvas has 272px above and 48px below.
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 280, spaceAbove: 272, spaceBelow: 48 })).toEqual({
      position: 'top',
      maxHeight: 272,
    });
  });

  it('keeps the roomier bottom side and constrains the height when neither side fits', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 320, spaceAbove: 100, spaceBelow: 200 })).toEqual({
      position: 'bottom',
      maxHeight: 200,
    });
  });

  it('keeps the requested side on a tie when neither side fits', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 200, spaceAbove: 100, spaceBelow: 100 })).toEqual({
      position: 'top',
      maxHeight: 100,
    });
    expect(
      resolveOverlayPlacement({ position: 'bottom', contentHeight: 200, spaceAbove: 100, spaceBelow: 100 }),
    ).toEqual({
      position: 'bottom',
      maxHeight: 100,
    });
  });

  it('does not constrain before the first measurement', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 0, spaceAbove: -10, spaceBelow: 20 })).toEqual({
      position: 'top',
      maxHeight: undefined,
    });
  });

  it('clamps a negative side to a zero-height constraint', () => {
    expect(resolveOverlayPlacement({ position: 'top', contentHeight: 200, spaceAbove: -20, spaceBelow: -40 })).toEqual({
      position: 'top',
      maxHeight: 0,
    });
  });
});
