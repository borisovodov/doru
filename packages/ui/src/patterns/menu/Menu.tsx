import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight } from 'lucide-react';
import { cx } from '../../lib/cx';
import styles from './Menu.module.css';

export interface MenuItemData {
  kind: 'item';
  /** Unique inside one menu list; also the React key. */
  id: string;
  label: string;
  /** A short explanation shown under the label and wired as a description. */
  hint?: string | undefined;
  icon?: ReactNode | undefined;
  /** Custom leading content, such as an avatar, replacing the icon. */
  media?: ReactNode | undefined;
  /** Custom trailing content, such as a count. */
  trailing?: ReactNode | undefined;
  disabled?: boolean | undefined;
  /** A nested menu opened to the right of this row. */
  submenu?: readonly MenuEntry[] | undefined;
  /** Header title for the nested menu; defaults to this row's label. */
  submenuTitle?: string | undefined;
  /** Selection keeps the menu open; used by stepped menus with their own close. */
  keepOpen?: boolean | undefined;
  onSelect?: (() => void) | undefined;
}

export interface MenuSeparatorData {
  kind: 'separator';
  id: string;
}

export type MenuEntry = MenuItemData | MenuSeparatorData;

export interface MenuProps {
  /** Header title shown above the menu list. */
  title: string;
  /** Optional data subtitle, such as the selected person's name. */
  subtitle?: string | undefined;
  entries: readonly MenuEntry[];
  onClose(): void;
  /** The trigger element; outside pointerdown on it is not a dismissal. */
  triggerId?: string | undefined;
  /**
   * Changes when the menu's anchor moves on screen, for example during canvas
   * pan/zoom. A portalled submenu re-measures against the moved root surface.
   */
  repositionKey?: string | number | undefined;
  className?: string | undefined;
  /** Optional control before the title, such as a Back button for a stepped menu. */
  headerLeading?: ReactNode | undefined;
  /** Optional content between the header and the list, such as a search field. */
  beforeList?: ReactNode | undefined;
  /** Optional content below the list, such as an inline error. */
  footer?: ReactNode | undefined;
  /** Focus the first actionable item on mount. Defaults to true. */
  autoFocus?: boolean | undefined;
  /** Status text shown in place of an empty list. */
  emptyText?: string | undefined;
}

function isItem(entry: MenuEntry): entry is MenuItemData {
  return entry.kind === 'item';
}

function isActionable(entry: MenuEntry): entry is MenuItemData {
  return entry.kind === 'item' && entry.disabled !== true;
}

/** Leaves a little air between the menu surface and the canvas edge. */
const CANVAS_MARGIN = 8;
const SUBMENU_GAP = 8;
const FOCUSABLE_CONTROL_SELECTOR =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function clampNumber(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

/**
 * The shared menu surface. The header (title and optional data subtitle) sits
 * outside `role="menu"`; the list owns the menu roles, roving item focus and
 * the one-level submenu. Focus starts on the first item, Escape returns it to
 * the trigger, and selection or an outside click deliberately leaves focus
 * where it is so a draft editor's autoFocus can win.
 */
export function Menu({
  title,
  subtitle,
  entries,
  onClose,
  triggerId,
  repositionKey,
  className,
  headerLeading,
  beforeList,
  footer,
  autoFocus = true,
  emptyText,
}: MenuProps) {
  const baseId = useId();
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const headerLeadingRef = useRef<HTMLDivElement | null>(null);
  const beforeListRef = useRef<HTMLDivElement | null>(null);
  const titleId = `${baseId}-title`;
  const subtitleId = `${baseId}-subtitle`;

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      // Submenus are portalled, so match the shared surface marker rather than
      // only the root node.
      if (target.closest('[data-menu-surface]') !== null) {
        return;
      }
      if (triggerId !== undefined && document.getElementById(triggerId)?.contains(target) === true) {
        return;
      }
      onClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [onClose, triggerId]);

  const restoreTriggerFocus = (): void => {
    if (triggerId === undefined) {
      return;
    }
    document.getElementById(triggerId)?.focus();
  };

  const focusHeaderLeading = (): boolean => {
    const control = headerLeadingRef.current?.querySelector<HTMLElement>(FOCUSABLE_CONTROL_SELECTOR);
    if (control === undefined || control === null) {
      return false;
    }
    control.focus();
    return true;
  };

  const focusBeforeList = (): boolean => {
    const controls = beforeListRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_CONTROL_SELECTOR);
    const control = controls?.[controls.length - 1];
    if (control === undefined) {
      return false;
    }
    control.focus();
    return true;
  };

  const focusPreviousControl = (): boolean => focusBeforeList() || focusHeaderLeading();

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const target = event.target;
    const inBeforeList = target instanceof Node && beforeListRef.current?.contains(target) === true;
    const inHeaderLeading = target instanceof Node && headerLeadingRef.current?.contains(target) === true;
    if (!inBeforeList && !inHeaderLeading) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = surfaceRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
      const item = event.key === 'ArrowDown' ? items?.[0] : items?.[items.length - 1];
      if (item !== undefined) {
        event.preventDefault();
        item.focus();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      restoreTriggerFocus();
      onClose();
    } else if (event.key === 'Tab') {
      if (inBeforeList && event.shiftKey && focusHeaderLeading()) {
        event.preventDefault();
        return;
      }
      // Let the browser move focus first, then close like the list Tab path.
      queueMicrotask(onClose);
    }
  };

  return (
    <div
      ref={surfaceRef}
      className={cx(styles['surface'], className)}
      data-menu-surface
      data-canvas-no-wheel
      onKeyDown={handleKeyDown}
    >
      <div className={styles['header']}>
        {headerLeading !== undefined ? (
          <div ref={headerLeadingRef} className={styles['headerLeading']}>
            {headerLeading}
          </div>
        ) : null}
        <div className={styles['heading']}>
          <span id={titleId} className={styles['title']}>
            {title}
          </span>
          {subtitle !== undefined ? (
            <span id={subtitleId} className={styles['subtitle']}>
              {subtitle}
            </span>
          ) : null}
        </div>
      </div>
      {beforeList !== undefined ? (
        <div ref={beforeListRef} className={styles['beforeList']}>
          {beforeList}
        </div>
      ) : null}
      <MenuList
        entries={entries}
        labelledBy={titleId}
        describedBy={subtitle !== undefined ? subtitleId : undefined}
        baseId={baseId}
        autoFocus={autoFocus}
        emptyText={emptyText}
        onClose={onClose}
        onFocusPrevious={beforeList === undefined && headerLeading === undefined ? undefined : focusPreviousControl}
        onRestoreTriggerFocus={restoreTriggerFocus}
        repositionKey={repositionKey}
        rootSurfaceRef={surfaceRef}
      />
      {footer !== undefined ? <div className={styles['footer']}>{footer}</div> : null}
    </div>
  );
}

interface MenuListProps {
  entries: readonly MenuEntry[];
  /** Header title id, or absent for a bare list. */
  labelledBy?: string | undefined;
  describedBy?: string | undefined;
  baseId: string;
  autoFocus?: boolean | undefined;
  onClose(): void;
  /** Moves focus to the control before the list on Shift+Tab; false when none can take focus. */
  onFocusPrevious?: (() => boolean) | undefined;
  /** Called by Escape or ArrowLeft inside a submenu. */
  onCloseSubmenu?: (() => void) | undefined;
  /** Escape and submenu Tab return focus to the menu trigger. */
  onRestoreTriggerFocus?: (() => void) | undefined;
  /** Submenus are portalled, so their Tab behavior must not rely on DOM order. */
  isSubmenu?: boolean | undefined;
  /** Re-measure a portalled submenu when its anchor moves on screen. */
  repositionKey?: string | number | undefined;
  /** Ask a mounted submenu to focus its first actionable row again. */
  focusTick?: number | undefined;
  /** Status text shown when there are no entries. */
  emptyText?: string | undefined;
  rootSurfaceRef: RefObject<HTMLDivElement | null>;
}

function MenuList({
  entries,
  labelledBy,
  describedBy,
  baseId,
  autoFocus = false,
  onClose,
  onFocusPrevious,
  onCloseSubmenu,
  onRestoreTriggerFocus,
  isSubmenu = false,
  repositionKey,
  focusTick,
  emptyText,
  rootSurfaceRef,
}: MenuListProps) {
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());
  const submenuAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
  const [submenuFocusTick, setSubmenuFocusTick] = useState(0);
  const autoFocusedRef = useRef(false);
  const lastFocusTickRef = useRef(focusTick);
  const actionable = entries.filter(isActionable);

  useLayoutEffect(() => {
    if (!autoFocus || autoFocusedRef.current) {
      return;
    }
    autoFocusedRef.current = true;
    const first = actionable[0];
    if (first !== undefined) {
      itemRefs.current.get(first.id)?.focus();
    }
  }, [actionable, autoFocus]);

  useLayoutEffect(() => {
    if (focusTick === undefined || focusTick === lastFocusTickRef.current) {
      return;
    }
    lastFocusTickRef.current = focusTick;
    const first = actionable[0];
    if (first !== undefined) {
      itemRefs.current.get(first.id)?.focus();
    }
  }, [actionable, focusTick]);

  const focusEntry = (entry: MenuItemData | undefined): void => {
    if (entry !== undefined) {
      itemRefs.current.get(entry.id)?.focus();
    }
  };

  const openSubmenu = (entry: MenuItemData): void => {
    submenuAnchorRef.current = itemRefs.current.get(entry.id) ?? null;
    if (openSubmenuId === entry.id) {
      // Clicking the already-open parent row should return focus to the
      // submenu instead of leaving it on the parent button.
      setSubmenuFocusTick((tick) => tick + 1);
      return;
    }
    setOpenSubmenuId(entry.id);
  };

  const select = (entry: MenuItemData): void => {
    entry.onSelect?.();
    // The menu never moves focus on selection: the draft editor that mounts
    // next owns autoFocus. Stepped menus own closing through keepOpen.
    if (entry.keepOpen !== true) {
      onClose();
    }
  };

  const closeSubmenu = (): void => {
    const anchor = submenuAnchorRef.current;
    setOpenSubmenuId(null);
    anchor?.focus();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const index = actionable.findIndex((entry) => itemRefs.current.get(entry.id) === event.target);
    if (index < 0) {
      return;
    }
    const entry = actionable[index];
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusEntry(actionable[(index + 1) % actionable.length]);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusEntry(actionable[(index - 1 + actionable.length) % actionable.length]);
        break;
      case 'Home':
        event.preventDefault();
        focusEntry(actionable[0]);
        break;
      case 'End':
        event.preventDefault();
        focusEntry(actionable[actionable.length - 1]);
        break;
      case 'Enter':
      case ' ': {
        if (entry === undefined) {
          return;
        }
        event.preventDefault();
        if (entry.submenu !== undefined && entry.submenu.length > 0) {
          openSubmenu(entry);
        } else {
          select(entry);
        }
        break;
      }
      case 'ArrowRight': {
        if (entry?.submenu !== undefined && entry.submenu.length > 0) {
          event.preventDefault();
          openSubmenu(entry);
        }
        break;
      }
      case 'ArrowLeft': {
        if (onCloseSubmenu !== undefined) {
          event.preventDefault();
          onCloseSubmenu();
        }
        break;
      }
      case 'Escape': {
        event.preventDefault();
        if (onCloseSubmenu !== undefined) {
          onCloseSubmenu();
          return;
        }
        onRestoreTriggerFocus?.();
        onClose();
        break;
      }
      case 'Tab':
        if (onFocusPrevious !== undefined && event.shiftKey && onFocusPrevious()) {
          event.preventDefault();
          return;
        }
        if (isSubmenu) {
          // The submenu is portalled to the end of <body>, so the browser's
          // default Tab target is not the trigger. Close the whole menu and
          // put focus back on the control that opened it.
          event.preventDefault();
          onRestoreTriggerFocus?.();
          onClose();
          return;
        }
        // Let the browser move focus to the next/previous control first;
        // closing synchronously would remove the focused item before the
        // default Tab action runs.
        queueMicrotask(onClose);
        break;
      default:
        break;
    }
  };

  return (
    <div
      className={styles['list']}
      role="menu"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      data-canvas-no-wheel
      onKeyDown={handleKeyDown}
    >
      {entries.length === 0 && emptyText !== undefined ? (
        <p className={styles['empty']} role="status">
          {emptyText}
        </p>
      ) : null}
      {entries.map((entry, index) => {
        if (!isItem(entry)) {
          return <div key={entry.id} role="separator" className={styles['separator']} />;
        }
        const open = openSubmenuId === entry.id;
        const hasSubmenu = entry.submenu !== undefined && entry.submenu.length > 0;
        const hintId = `${baseId}-hint-${index}`;
        const submenuId = `${baseId}-submenu-${index}`;
        return (
          <Fragment key={entry.id}>
            <button
              ref={(element) => {
                if (element === null) {
                  itemRefs.current.delete(entry.id);
                } else {
                  itemRefs.current.set(entry.id, element);
                }
              }}
              type="button"
              role="menuitem"
              className={styles['item']}
              tabIndex={-1}
              disabled={entry.disabled}
              aria-label={entry.label}
              aria-describedby={entry.hint !== undefined ? hintId : undefined}
              aria-haspopup={hasSubmenu ? 'menu' : undefined}
              aria-expanded={hasSubmenu ? open : undefined}
              aria-controls={open ? submenuId : undefined}
              onClick={() => {
                if (entry.disabled === true) {
                  return;
                }
                if (hasSubmenu) {
                  openSubmenu(entry);
                } else {
                  select(entry);
                }
              }}
            >
              <span className={styles['leading']}>
                {entry.media !== undefined ? entry.media : entry.icon !== undefined ? entry.icon : null}
              </span>
              <span className={styles['itemText']}>
                <span className={styles['itemLabel']}>{entry.label}</span>
                {entry.hint !== undefined ? (
                  <span id={hintId} className={styles['itemHint']}>
                    {entry.hint}
                  </span>
                ) : null}
              </span>
              {entry.trailing !== undefined ? <span className={styles['trailing']}>{entry.trailing}</span> : null}
              {hasSubmenu ? <ChevronRight size={14} aria-hidden="true" className={styles['submenuChevron']} /> : null}
            </button>
            {open && entry.submenu !== undefined ? (
              <Submenu
                id={submenuId}
                title={entry.submenuTitle ?? entry.label}
                entries={entry.submenu}
                anchorRef={submenuAnchorRef}
                rootSurfaceRef={rootSurfaceRef}
                repositionKey={repositionKey}
                focusTick={submenuFocusTick}
                onClose={onClose}
                onCloseSubmenu={closeSubmenu}
                onRestoreTriggerFocus={onRestoreTriggerFocus}
              />
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}

interface SubmenuProps {
  id: string;
  title: string;
  entries: readonly MenuEntry[];
  anchorRef: RefObject<HTMLButtonElement | null>;
  rootSurfaceRef: RefObject<HTMLDivElement | null>;
  repositionKey?: string | number | undefined;
  focusTick?: number | undefined;
  onClose(): void;
  onCloseSubmenu(): void;
  onRestoreTriggerFocus?: (() => void) | undefined;
}

type SubmenuSide = 'start' | 'end';

interface SubmenuGeometry {
  left: number;
  top: number;
  maxHeight: number | undefined;
  side: SubmenuSide;
}

function Submenu({
  id,
  title,
  entries,
  anchorRef,
  rootSurfaceRef,
  repositionKey,
  focusTick,
  onClose,
  onCloseSubmenu,
  onRestoreTriggerFocus,
}: SubmenuProps) {
  const baseId = useId();
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const titleId = `${baseId}-title`;
  const [geometry, setGeometry] = useState<SubmenuGeometry | null>(null);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (surface === null) {
      return;
    }
    const anchor = anchorRef.current;
    const update = (): void => {
      const document = surface.ownerDocument;
      const view = document.defaultView;
      const anchorRect = anchor?.getBoundingClientRect();
      // The submenu is portalled out of the canvas overlay, so look up the
      // canvas root from the main surface it belongs to.
      const canvas = rootSurfaceRef.current?.closest<HTMLElement>('[data-canvas-root]');
      const bounds = canvas?.getBoundingClientRect() ?? {
        left: 0,
        top: 0,
        right: view?.innerWidth ?? 0,
        bottom: view?.innerHeight ?? 0,
      };
      // The inline maxHeight from the previous placement would cap
      // offsetHeight; remove it while measuring so a grown canvas can use the
      // natural submenu height before choosing the new top. Removing the cap
      // also lets the list grow, so preserve its scroll offset before
      // restoring the cap or scrolling would jump.
      const list = surface.querySelector<HTMLElement>('[role="menu"]');
      const previousScrollTop = list?.scrollTop ?? 0;
      const previousMaxHeight = surface.style.maxHeight;
      surface.style.maxHeight = 'none';
      const width = surface.offsetWidth;
      const height = surface.offsetHeight;
      surface.style.maxHeight = previousMaxHeight;
      if (list !== null) {
        list.scrollTop = previousScrollTop;
      }
      const rootRect = rootSurfaceRef.current?.getBoundingClientRect();
      if (
        anchorRect === undefined ||
        anchorRect.width === 0 ||
        width === 0 ||
        height === 0 ||
        bounds.right <= bounds.left
      ) {
        // jsdom has no layout; keep the submenu in the tree and visible.
        setGeometry((current) => current ?? { left: 0, top: 0, maxHeight: undefined, side: 'start' });
        return;
      }

      const availableHeight = Math.max(0, bounds.bottom - bounds.top - CANVAS_MARGIN * 2);
      const effectiveHeight = Math.min(height, availableHeight);
      const top = clampNumber(
        anchorRect.top,
        bounds.top + CANVAS_MARGIN,
        bounds.bottom - CANVAS_MARGIN - effectiveHeight,
      );
      const root = rootRect ?? anchorRect;
      const rightCandidate = root.right + SUBMENU_GAP;
      const leftCandidate = root.left - SUBMENU_GAP - width;
      const flipsLeft = rightCandidate + width > bounds.right - CANVAS_MARGIN;
      const left = clampNumber(
        flipsLeft ? leftCandidate : rightCandidate,
        bounds.left + CANVAS_MARGIN,
        bounds.right - CANVAS_MARGIN - width,
      );
      const side: SubmenuSide = flipsLeft ? 'end' : 'start';
      setGeometry({ left, top, maxHeight: availableHeight, side });
    };

    update();
    const view = surface.ownerDocument.defaultView;
    const document = surface.ownerDocument;
    const onScroll = (event: Event): void => {
      // Scrolling the submenu's own list must not trigger a height measure
      // and disturb its scroll offset.
      if (event.target instanceof Node && surface.contains(event.target)) {
        return;
      }
      update();
    };
    view?.addEventListener('resize', update);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      view?.removeEventListener('resize', update);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [anchorRef, repositionKey, rootSurfaceRef]);

  return createPortal(
    <div
      ref={surfaceRef}
      id={id}
      className={cx(styles['surface'], styles['submenu'])}
      style={
        geometry === null
          ? { left: 0, top: 0, visibility: 'hidden' }
          : { left: geometry.left, top: geometry.top, maxHeight: geometry.maxHeight, visibility: 'visible' }
      }
      data-menu-surface
      data-menu-submenu
      data-side={geometry?.side ?? 'start'}
      data-canvas-no-pan
      data-canvas-no-wheel
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className={styles['header']}>
        <span id={titleId} className={styles['title']}>
          {title}
        </span>
      </div>
      <MenuList
        entries={entries}
        labelledBy={titleId}
        baseId={baseId}
        // Focus only after the layout effect removes visibility:hidden; a
        // focus() call on a hidden element is ignored by the browser.
        autoFocus={geometry !== null}
        onClose={onClose}
        onCloseSubmenu={onCloseSubmenu}
        onRestoreTriggerFocus={onRestoreTriggerFocus}
        isSubmenu
        focusTick={focusTick}
        rootSurfaceRef={rootSurfaceRef}
      />
    </div>,
    document.body,
  );
}
