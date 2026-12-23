import { describe, expect, it } from 'vitest';
import { resolveCameraCommands, type CameraCommand } from '../src/cameraQueue';
import { centerViewport, fitViewport } from '../src/geometry';
import type { Rect } from '../src/types';

const fit = (bounds: Rect, options: Parameters<typeof fitViewport>[3] = {}) => fitViewport(bounds, 800, 600, options);

function center(bounds: Rect, current = { x: 0, y: 0, zoom: 1 }, viewport = { width: 800, height: 600 }) {
  return centerViewport(current, viewport.width, viewport.height, bounds);
}

describe('resolveCameraCommands', () => {
  it('applies a focus center after an older reveal', () => {
    const commands: CameraCommand[] = [
      { type: 'reveal', bounds: { x: 2000, y: 0, width: 180, height: 64 }, options: { duration: 150 } },
      { type: 'center', bounds: { x: -90, y: -32, width: 180, height: 64 }, options: { duration: 150 } },
    ];
    const resolved = resolveCameraCommands(commands, { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    expect(resolved.viewport).toEqual(center({ x: -90, y: -32, width: 180, height: 64 }));
  });

  it('keeps a reveal requested after a center', () => {
    const commands: CameraCommand[] = [
      { type: 'center', bounds: { x: -90, y: -32, width: 180, height: 64 }, options: undefined },
      { type: 'reveal', bounds: { x: 1000, y: 0, width: 180, height: 64 }, options: { duration: 150 } },
    ];
    const resolved = resolveCameraCommands(commands, { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    const centered = center({ x: -90, y: -32, width: 180, height: 64 });
    // The centered card is at screen (400, 300), so revealing the card at
    // x=1000 pans minimally to keep it inside the right margin.
    expect(resolved.viewport).toEqual({ x: 800 - 16 - (1000 + 180), y: centered.y, zoom: 1 });
  });

  it('resolves a lazy reveal rectangle when the command runs', () => {
    let bounds: Rect = { x: 1000, y: 0, width: 180, height: 64 };
    const commands: CameraCommand[] = [{ type: 'reveal', bounds: () => bounds, options: undefined }];
    bounds = { x: -1000, y: 0, width: 180, height: 64 };
    const resolved = resolveCameraCommands(commands, { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    expect(resolved.viewport).toEqual({ x: 1016, y: 16, zoom: 1 });
  });

  it('skips a reveal whose lazy target no longer exists', () => {
    const centeredBounds = { x: -90, y: -32, width: 180, height: 64 };
    const commands: CameraCommand[] = [
      { type: 'center', bounds: centeredBounds, options: undefined },
      { type: 'reveal', bounds: () => null, options: undefined },
    ];
    const resolved = resolveCameraCommands(commands, { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    expect(resolved.viewport).toEqual(center(centeredBounds));
    expect(resolveCameraCommands([commands[1]!], { x: 0, y: 0, zoom: 1 }, 800, 600, fit).viewport).toBeNull();
  });

  it('replays fit before later commands and lets a later fit replace the target', () => {
    const firstFit = { type: 'fit' as const, bounds: { x: 0, y: 0, width: 2000, height: 1000 }, options: undefined };
    const reveal: CameraCommand = {
      type: 'reveal',
      bounds: { x: 100, y: 100, width: 180, height: 64 },
      options: undefined,
    };
    const fitted = resolveCameraCommands([firstFit, reveal], { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    expect(fitted.viewport).not.toBeNull();
    expect(fitted.viewport?.zoom).toBeLessThan(1);

    const laterFit: CameraCommand = {
      type: 'fit',
      bounds: { x: 0, y: 0, width: 400, height: 200 },
      options: { maxZoom: 1 },
    };
    const replaced = resolveCameraCommands([firstFit, reveal, laterFit], { x: 0, y: 0, zoom: 1 }, 800, 600, fit);
    expect(replaced.viewport).toEqual(fitViewport({ x: 0, y: 0, width: 400, height: 200 }, 800, 600, { maxZoom: 1 }));
  });
});
