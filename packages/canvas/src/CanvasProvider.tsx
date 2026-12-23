import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { CanvasContext, type CanvasConfig, type CanvasContextValue, type CanvasController } from './CanvasContext';
import { ViewportStore } from './viewportStore';

const DEFAULT_MIN_ZOOM = 0.1;
const DEFAULT_MAX_ZOOM = 2;
const DEFAULT_PAN_ON_SCROLL_SPEED = 0.5;

export interface CanvasProviderProps {
  minZoom?: number | undefined;
  maxZoom?: number | undefined;
  /** Two-finger scroll pans the world; ctrl+wheel / pinch zooms it. */
  panOnScroll?: boolean | undefined;
  zoomOnPinch?: boolean | undefined;
  /** Dragging the empty pane pans the world. */
  panOnDrag?: boolean | undefined;
  /** Multiplier for wheel panning; d3-zoom default feel is 0.5. */
  panOnScrollSpeed?: number | undefined;
  children: ReactNode;
}

export function CanvasProvider({
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  panOnScroll = true,
  zoomOnPinch = true,
  panOnDrag = true,
  panOnScrollSpeed = DEFAULT_PAN_ON_SCROLL_SPEED,
  children,
}: CanvasProviderProps) {
  const store = useMemo(() => new ViewportStore(), []);
  const controllerRef = useRef<CanvasController | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const setController = useCallback((controller: CanvasController | null) => {
    controllerRef.current = controller;
  }, []);
  const config = useMemo<CanvasConfig>(
    () => ({ minZoom, maxZoom, panOnScroll, zoomOnPinch, panOnDrag, panOnScrollSpeed }),
    [minZoom, maxZoom, panOnScroll, zoomOnPinch, panOnDrag, panOnScrollSpeed],
  );
  const value = useMemo<CanvasContextValue>(
    () => ({ store, config, controllerRef, rootRef, worldRef, setController }),
    [store, config, setController],
  );
  return <CanvasContext.Provider value={value}>{children}</CanvasContext.Provider>;
}
