import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { pointer, select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import 'd3-transition';
import type { RefObject } from 'react';
import type { CanvasConfig, CanvasController } from './CanvasContext';
import { type CameraCommand, resolveCameraCommands } from './cameraQueue';
import { centerViewport, clamp, fitViewport, isMacOs, revealViewport, wheelDelta } from './geometry';
import type { FitOptions, Rect, ResolvableRect, Viewport, ViewportTransitionOptions } from './types';
import { useCanvasContext } from './useCanvas';
import { ViewportStore } from './viewportStore';
import styles from './canvas.module.css';

export interface CanvasProps {
  children?: ReactNode | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  ariaLabel?: string | undefined;
  onPaneClick?: (() => void) | undefined;
}

interface ControllerHandle {
  controller: CanvasController;
  retryPending(): void;
  destroy(): void;
}

const CLICK_TOLERANCE_PX = 4;
const ZOOM_STEP_RATIO = 1.2;
const WHEEL_LINE_DELTA_PX = 20;
const WHEEL_ZOOM_BASE = 2;

function applyWorldTransform(world: HTMLDivElement | null, viewport: Viewport): void {
  if (!world) {
    return;
  }
  world.style.transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;
}

function createCanvasController(
  root: HTMLDivElement,
  store: ViewportStore,
  config: CanvasConfig,
  worldRef: RefObject<HTMLDivElement | null>,
): ControllerHandle {
  const selection = select(root);
  let pendingCommands: CameraCommand[] = [];
  let retryFrame = 0;

  const applyViewport = (viewport: Viewport): void => {
    store.set(viewport);
    applyWorldTransform(worldRef.current, viewport);
  };

  const zoomBehavior: ZoomBehavior<HTMLDivElement, unknown> = zoom<HTMLDivElement, unknown>()
    .scaleExtent([config.minZoom, config.maxZoom])
    // Keep clicks inside the configured tolerance. Without this, d3
    // suppresses a click on any tiny pointer movement.
    .clickDistance(CLICK_TOLERANCE_PX)
    .extent(() => [
      [0, 0],
      [root.clientWidth, root.clientHeight],
    ])
    .filter((event: Event) => {
      if (event.type === 'mousedown') {
        if (!config.panOnDrag) {
          return false;
        }
        if (event instanceof MouseEvent && event.button > 1) {
          return false;
        }
      }
      if (!(event.target instanceof Element)) {
        return true;
      }
      return !event.target.closest(
        '[data-canvas-no-pan], button, a, input, textarea, select, [contenteditable="true"]',
      );
    })
    .wheelDelta(wheelDelta)
    .on('start', (event: D3ZoomEvent<HTMLDivElement, unknown>) => {
      if (event.sourceEvent !== undefined && event.sourceEvent !== null) {
        root.dataset['panning'] = 'true';
      }
    })
    .on('end', (event: D3ZoomEvent<HTMLDivElement, unknown>) => {
      if (event.sourceEvent !== undefined && event.sourceEvent !== null) {
        delete root.dataset['panning'];
      }
    })
    .on('zoom', (event: D3ZoomEvent<HTMLDivElement, unknown>) => {
      applyViewport({ x: event.transform.x, y: event.transform.y, zoom: event.transform.k });
    });

  selection.call(zoomBehavior);
  selection.on('wheel.zoom', null);
  selection.on('dblclick.zoom', null);

  const animatedTarget = (duration: number | undefined) => {
    selection.interrupt();
    return duration !== undefined && duration > 0 ? selection.transition().duration(duration) : selection;
  };

  const setViewportInstant = (viewport: Viewport, options: ViewportTransitionOptions | undefined): Promise<boolean> => {
    const next = { ...viewport, zoom: clamp(viewport.zoom, config.minZoom, config.maxZoom) };
    const transform = zoomIdentity.translate(next.x, next.y).scale(next.zoom);
    animatedTarget(options?.duration).call(zoomBehavior.transform, transform);
    return Promise.resolve(true);
  };

  const fitTarget = (bounds: Rect, options: FitOptions | undefined): Viewport | null => {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width === 0 || height === 0 || bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }
    // A per-fit maxZoom may exceed the canvas limits; clamp it before
    // computing the translation, otherwise setViewportInstant would clamp
    // only the zoom and leave the bounds off-center.
    const minZoom = Math.min(config.maxZoom, Math.max(config.minZoom, options?.minZoom ?? config.minZoom));
    const maxZoom = Math.max(minZoom, Math.min(config.maxZoom, options?.maxZoom ?? config.maxZoom));
    return fitViewport(bounds, width, height, {
      padding: options?.padding,
      minZoom,
      maxZoom,
    });
  };

  const fitNow = (bounds: Rect, options: FitOptions | undefined): boolean => {
    const viewport = fitTarget(bounds, options);
    if (viewport === null) {
      return false;
    }
    void setViewportInstant(viewport, options);
    return true;
  };

  const ensureVisibleNow = (bounds: ResolvableRect, options: ViewportTransitionOptions | undefined): boolean => {
    if (root.clientWidth === 0 || root.clientHeight === 0) {
      pendingCommands.push({ type: 'reveal', bounds, options });
      return false;
    }
    const resolved = typeof bounds === 'function' ? bounds() : bounds;
    if (resolved === null) {
      return false;
    }
    const current = store.getSnapshot();
    const next = revealViewport(current, root.clientWidth, root.clientHeight, resolved);
    if (next.x === current.x && next.y === current.y) {
      return false;
    }
    void setViewportInstant(next, options);
    return true;
  };

  const resolvePending = (): boolean => {
    if (pendingCommands.length === 0) {
      return false;
    }
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width === 0 || height === 0) {
      return false;
    }
    const commands = pendingCommands;
    pendingCommands = [];
    const { viewport, options } = resolveCameraCommands(commands, store.getSnapshot(), width, height, fitTarget);
    if (viewport === null) {
      return false;
    }
    void setViewportInstant(viewport, options);
    return true;
  };

  const retryPending = (): void => {
    if (pendingCommands.length === 0 || retryFrame !== 0) {
      return;
    }
    retryFrame = requestAnimationFrame(() => {
      retryFrame = 0;
      resolvePending();
    });
  };

  const controller: CanvasController = {
    fit: (bounds, options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0 || pendingCommands.length > 0) {
        pendingCommands.push({ type: 'fit', bounds, options });
        return Promise.resolve(resolvePending());
      }
      if (fitNow(bounds, options)) {
        return Promise.resolve(true);
      }
      pendingCommands.push({ type: 'fit', bounds, options });
      return Promise.resolve(false);
    },
    center: (bounds, options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0 || pendingCommands.length > 0) {
        pendingCommands.push({ type: 'center', bounds, options });
        return Promise.resolve(resolvePending());
      }
      const next = centerViewport(store.getSnapshot(), root.clientWidth, root.clientHeight, bounds);
      return setViewportInstant(next, options);
    },
    ensureVisible: (bounds, options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0 || pendingCommands.length > 0) {
        pendingCommands.push({ type: 'reveal', bounds, options });
        return Promise.resolve(resolvePending());
      }
      return Promise.resolve(ensureVisibleNow(bounds, options));
    },
    setViewport: (viewport, options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0) {
        return Promise.resolve(false);
      }
      return setViewportInstant(viewport, options);
    },
    zoomIn: (options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0) {
        return Promise.resolve(false);
      }
      animatedTarget(options?.duration).call(zoomBehavior.scaleBy, ZOOM_STEP_RATIO);
      return Promise.resolve(true);
    },
    zoomOut: (options) => {
      if (root.clientWidth === 0 || root.clientHeight === 0) {
        return Promise.resolve(false);
      }
      animatedTarget(options?.duration).call(zoomBehavior.scaleBy, 1 / ZOOM_STEP_RATIO);
      return Promise.resolve(true);
    },
  };

  const onWheel = (event: WheelEvent): void => {
    const zoomModifier = event.ctrlKey || event.metaKey;
    if (event.target instanceof Element && event.target.closest('[data-canvas-no-wheel]')) {
      if (zoomModifier) {
        event.preventDefault();
      }
      return;
    }
    const currentZoom = store.getSnapshot().zoom;
    if (zoomModifier && config.zoomOnPinch) {
      event.preventDefault();
      selection.interrupt();
      const point = pointer(event, root);
      const nextZoom = clamp(currentZoom * WHEEL_ZOOM_BASE ** wheelDelta(event), config.minZoom, config.maxZoom);
      zoomBehavior.scaleTo(selection, nextZoom, point);
      return;
    }
    if (!config.panOnScroll) {
      return;
    }
    event.preventDefault();
    selection.interrupt();
    const deltaNormalize = event.deltaMode === 1 ? WHEEL_LINE_DELTA_PX : 1;
    let deltaX = event.deltaX * deltaNormalize;
    let deltaY = event.deltaY * deltaNormalize;
    if (!isMacOs() && event.shiftKey) {
      deltaX = deltaY;
      deltaY = 0;
    }
    zoomBehavior.translateBy(
      selection,
      -(deltaX / currentZoom) * config.panOnScrollSpeed,
      -(deltaY / currentZoom) * config.panOnScrollSpeed,
    );
  };

  root.addEventListener('wheel', onWheel, { passive: false });
  applyViewport(store.getSnapshot());

  return {
    controller,
    retryPending,
    destroy: () => {
      root.removeEventListener('wheel', onWheel);
      selection.on('.zoom', null);
      selection.interrupt();
      delete root.dataset['panning'];
      if (retryFrame !== 0) {
        cancelAnimationFrame(retryFrame);
      }
    },
  };
}

/**
 * The gesture root of the canvas. It owns pan/zoom and the pane click, but
 * renders only its children: the world layer, background, panels and overlays.
 */
export function Canvas({ children, className, style, ariaLabel, onPaneClick }: CanvasProps) {
  const { store, config, rootRef, worldRef, setController } = useCanvasContext();
  const controllerHandleRef = useRef<ControllerHandle | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    const handle = createCanvasController(root, store, config, worldRef);
    controllerHandleRef.current = handle;
    setController(handle.controller);
    const resizeObserver = new ResizeObserver(() => {
      if (root.clientWidth > 0 && root.clientHeight > 0) {
        handle.retryPending();
      }
    });
    resizeObserver.observe(root);
    return () => {
      resizeObserver.disconnect();
      setController(null);
      controllerHandleRef.current = null;
      handle.destroy();
    };
  }, [store, config, rootRef, worldRef, setController]);

  const panePointer = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const suppressPaneClick = useRef(false);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    suppressPaneClick.current = false;
    if (event.button !== 0) {
      return;
    }
    const target = event.target as Element;
    if (target.closest('[data-canvas-item], [data-canvas-panel], [data-canvas-overlay], [data-canvas-edge]')) {
      return;
    }
    panePointer.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const start = panePointer.current;
    panePointer.current = null;
    if (start === null || start.pointerId !== event.pointerId) {
      return;
    }
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_TOLERANCE_PX) {
      suppressPaneClick.current = true;
    }
  };

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (suppressPaneClick.current) {
      suppressPaneClick.current = false;
      return;
    }
    const target = event.target as Element;
    if (target.closest('[data-canvas-item], [data-canvas-panel], [data-canvas-overlay], [data-canvas-edge]')) {
      return;
    }
    onPaneClick?.();
  };

  return (
    <div
      ref={rootRef}
      className={[styles['canvas'], className].filter(Boolean).join(' ')}
      style={style}
      role={ariaLabel === undefined ? undefined : 'region'}
      aria-label={ariaLabel}
      data-canvas-root
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
    >
      {children}
    </div>
  );
}
