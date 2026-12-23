import { centerViewport, revealViewport } from './geometry';
import type { FitOptions, Rect, ResolvableRect, Viewport, ViewportTransitionOptions } from './types';

export type CameraCommand =
  | { type: 'fit'; bounds: Rect; options: FitOptions | undefined }
  | { type: 'center'; bounds: Rect; options: ViewportTransitionOptions | undefined }
  | { type: 'reveal'; bounds: ResolvableRect; options: ViewportTransitionOptions | undefined };

export interface ResolvedCamera {
  viewport: Viewport | null;
  options: ViewportTransitionOptions | undefined;
}

/**
 * Applies queued camera commands in request order starting from the current
 * viewport. Fit replaces the viewport, while center and reveal transform the
 * previous command's result, so a later focus request always wins over an
 * older reveal.
 */
export function resolveCameraCommands(
  commands: readonly CameraCommand[],
  current: Viewport,
  width: number,
  height: number,
  fit: (bounds: Rect, options: FitOptions | undefined) => Viewport | null,
): ResolvedCamera {
  let target: Viewport | null = null;
  let options: ViewportTransitionOptions | undefined;
  for (const command of commands) {
    if (command.type === 'fit') {
      const fitted = fit(command.bounds, command.options);
      if (fitted === null) {
        continue;
      }
      target = fitted;
      options = command.options;
    } else if (command.type === 'center') {
      target = centerViewport(target ?? current, width, height, command.bounds);
      options ??= command.options;
    } else {
      const bounds = typeof command.bounds === 'function' ? command.bounds() : command.bounds;
      if (bounds === null) {
        continue;
      }
      const base = target ?? current;
      const revealed = revealViewport(base, width, height, bounds);
      if (target !== null) {
        target = revealed;
      } else if (revealed.x !== base.x || revealed.y !== base.y) {
        target = revealed;
        options ??= command.options;
      }
    }
  }
  return { viewport: target, options };
}
