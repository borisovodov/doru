import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { buildTreeGraph, FAMILY_TREE_GENERATIONS, suggestFocusPerson } from '@doru/graph';
import {
  DEFAULT_TREE_LAYOUT_OPTIONS,
  layoutFamilyTree,
  type TreeLayoutPoint,
  type TreeLayoutResult,
} from '@doru/tree-layout';
import type {
  FactRecord,
  FamilyTarget,
  NewRecord,
  PersonCounts,
  PersonRecord,
  RelativeIntent,
  RelativeRelation,
} from '@doru/domain';
import { familyLabel, PersonCardEditor, PersonCardView } from '@doru/ui/domain';
import { Minus, Plus, Scan } from 'lucide-react';
import {
  Canvas,
  CanvasBackground,
  CanvasItem,
  CanvasOverlay,
  CanvasPanel,
  CanvasProvider,
  CanvasWorld,
  useCanvas,
  type Rect,
} from '@doru/canvas';
import { Button, IconButton, InlineError } from '@doru/ui';
import { nls } from '../nls';
import { CardToolbar } from './CardToolbar';
import { PersonCard } from './PersonCard';
import { PersonRelativeMenu } from './PersonRelativeMenu';
import { TreeEdges } from './TreeEdges';
import { TreeHints } from './TreeHints';
import { UnionAddMenu } from './UnionAddMenu';
import { UnionToolbar } from './UnionToolbar';
import { unionAddRelations } from './relativeTargets';
import { CARD_HEIGHT, CARD_WIDTH, DRAFT_CARD_HEIGHT, ROW_GAP } from './sizes';
import { buildTreeView } from './view';
import treeCanvasStyles from './TreeCanvas.module.css';
import treeMenuStyles from './treeMenus.module.css';
import type { TreeCanvasProps } from './types';
import './TreeCanvas.css';

export type { TreeCanvasApi, TreeCanvasProps } from './types';

/** The never-saved placeholder card shown on an empty (new) tree. */
const DRAFT_CARD_ID = 'draft:new';

const EMPTY_FACTS: readonly FactRecord[] = [];
const EMPTY_COUNTS: Record<string, PersonCounts> = {};
const EMPTY_PERSON_COUNTS: PersonCounts = { notes: 0, sources: 0, media: 0 };
const FIT_PADDING = 0.12;
const FIT_MAX_ZOOM = 1;
const FIT_OPTIONS = { padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM } as const;
const CAMERA_TRANSITION_MS = 150;
const GENERATION_BAND_OVERHANG = 240;
const OVERLAY_OFFSET = 8;
const SELECTED_UNION_ANCHOR_HALF = 1;
const DRAFT_CASCADE_STEP = 16;
const DRAFT_PLACEMENT_SEARCH_STEPS = 16;
const TREE_BACKGROUND = { gap: 64, size: 2, minGap: 8, minSize: 2, fadeGap: 32, minOpacity: 0.2 } as const;

/** Whether two centred rectangles overlap. */
function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;
}

/** The world-space bounds of a card centered at `(x, y)`. */
function cardRect(x: number, y: number): Rect {
  return { x: x - CARD_WIDTH / 2, y: y - CARD_HEIGHT / 2, width: CARD_WIDTH, height: CARD_HEIGHT };
}

/** The bounding box that contains every given rectangle. */
function unionRects(rects: readonly Rect[]): Rect | undefined {
  if (rects.length === 0) {
    return undefined;
  }
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const rect of rects) {
    left = Math.min(left, rect.x);
    top = Math.min(top, rect.y);
    right = Math.max(right, rect.x + rect.width);
    bottom = Math.max(bottom, rect.y + rect.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * A retry clears the stale-view notice only when its reload actually published
 * and no newer committed relative write happened while it was in flight.
 */
export function shouldClearStaleView(published: boolean, startedAt: number, currentGeneration: number): boolean {
  return published && startedAt === currentGeneration;
}

type DraftRelation = 'new' | RelativeRelation;

interface DraftCard {
  id: string;
  relation: DraftRelation;
  anchorKey: string;
  anchorPersonId: string;
  target: FamilyTarget | null;
  /** Union occurrence for a child draft; its line is resolved from the layout. */
  anchorUnionKey?: string | undefined;
  editing: boolean;
  saving: boolean;
  error?: string | undefined;
}

interface DeferredReveal {
  personId: string;
  generation: number;
  selectedKey: string | null;
  selectedUnionKey: string | null;
}

interface DeferredDraftReveal {
  personId: string;
  focusPersonId: string | undefined;
  selectedKey: string | null;
  selectedUnionKey: string | null;
}

const IDLE_NEW_DRAFT: DraftCard = {
  id: DRAFT_CARD_ID,
  relation: 'new',
  anchorKey: '',
  anchorPersonId: '',
  target: null,
  editing: false,
  saving: false,
};

export function TreeCanvas(props: TreeCanvasProps) {
  return (
    <CanvasProvider>
      <TreeCanvasInner {...props} />
    </CanvasProvider>
  );
}

function TreeCanvasInner({
  persons,
  families,
  facts = EMPTY_FACTS,
  photos = new Map(),
  api,
  ready = true,
  loadFailed = false,
  focusPersonId,
  onFocusPerson,
}: TreeCanvasProps) {
  const { addPerson, addRelative, linkRelative, refreshTree, getPersonCounts, openEditor, openFamily } = api;
  const canvas = useCanvas();
  const [drafts, setDrafts] = useState<DraftCard[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedUnionKey, setSelectedUnionKey] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [, setMenuLayoutTick] = useState(0);
  const [pendingRevealPersonId, setPendingRevealPersonId] = useState<string | null>(null);
  const [deferredDraftReveal, setDeferredDraftReveal] = useState<DeferredDraftReveal | null>(null);
  const [revealTarget, setRevealTarget] = useState<{ key: string } | null>(null);
  const personMenuTriggerId = useId();
  const unionMenuTriggerId = useId();
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  // A committed relative write whose snapshot reload failed: the saved person
  // is not on the canvas yet. The notice retries the reload, never the write.
  const [viewStale, setViewStale] = useState(false);
  const [viewRetrying, setViewRetrying] = useState(false);
  // The newest committed relative write bumps the generation so an older Retry
  // cannot clear a notice that belongs to a newer write. An older save that
  // finishes late does not bump it, so it cannot invalidate that Retry either.
  const relativeWriteGenerationRef = useRef(0);
  // A link whose committed write could not refresh yet. Retry reveals it only
  // if the user has not moved the selection since the link started.
  const deferredRevealRef = useRef<DeferredReveal | null>(null);
  const draftsRef = useRef(drafts);
  useLayoutEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);
  const clearPendingReveal = useCallback(() => {
    deferredRevealRef.current = null;
    setDeferredDraftReveal(null);
    setPendingRevealPersonId(null);
  }, []);
  const [countResult, setCountResult] = useState<{
    layout: TreeLayoutResult;
    counts: Record<string, PersonCounts>;
  } | null>(null);

  const suggested = suggestFocusPerson(persons, families);
  const effectiveFocus =
    focusPersonId !== null && persons.some((person) => person.id === focusPersonId) ? focusPersonId : suggested;

  // The selection a save started from. An async save must not steal a selection
  // the user made while it was in flight.
  const selectionRef = useRef({ selectedKey, selectedUnionKey, menuOpen, focusPersonId: effectiveFocus });
  useLayoutEffect(() => {
    selectionRef.current = { selectedKey, selectedUnionKey, menuOpen, focusPersonId: effectiveFocus };
  }, [selectedKey, selectedUnionKey, menuOpen, effectiveFocus]);

  const layout = useMemo(() => {
    if (!effectiveFocus) {
      return null;
    }
    const graph = buildTreeGraph(effectiveFocus, persons, families, FAMILY_TREE_GENERATIONS, facts);
    if (!graph) {
      return null;
    }
    return layoutFamilyTree(graph.persons, graph.unions, graph.focusKey, {
      cardWidth: CARD_WIDTH,
      cardHeight: CARD_HEIGHT,
      rowGap: ROW_GAP,
    });
  }, [effectiveFocus, persons, families, facts]);

  const activeCounts = layout !== null && countResult?.layout === layout ? countResult.counts : EMPTY_COUNTS;

  const view = useMemo(() => {
    if (!layout) {
      return null;
    }
    return buildTreeView(layout, persons, activeCounts, photos);
  }, [layout, persons, activeCounts, photos]);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  const isEmpty = ready && persons.length === 0;

  const visibleDrafts = useMemo(() => {
    const relatives = drafts.filter((draft) => draft.relation !== 'new');
    if (!isEmpty) {
      return relatives;
    }
    const newDraft = drafts.find((draft) => draft.relation === 'new');
    return [newDraft ?? IDLE_NEW_DRAFT, ...relatives];
  }, [drafts, isEmpty]);

  const cardKeySet = useMemo(() => new Set(view?.cards.map((entry) => entry.card.key) ?? []), [view]);
  const failedDraft = drafts.find((draft) => draft.error !== undefined);
  // A newer save can finish while an older draft is still being submitted.
  // Keep its reveal until the remaining draft closes, then apply it only if
  // the user has not changed the focus, selection or menu in the meantime.
  if (deferredDraftReveal !== null && drafts.length === 0) {
    const deferred = deferredDraftReveal;
    setDeferredDraftReveal(null);
    if (
      effectiveFocus === deferred.focusPersonId &&
      selectedKey === deferred.selectedKey &&
      selectedUnionKey === deferred.selectedUnionKey &&
      !menuOpen
    ) {
      setPendingRevealPersonId(deferred.personId);
    }
  }
  // An open menu owns the toolbar anchor. Never let a stale saved person that
  // appears later replace the card or union the user is acting on.
  const revealCard =
    pendingRevealPersonId === null || menuOpen
      ? undefined
      : view?.cards.find((entry) => entry.person.id === pendingRevealPersonId);
  const effectiveSelectedKey =
    revealCard?.card.key ?? (selectedKey !== null && cardKeySet.has(selectedKey) ? selectedKey : null);
  const effectiveUnionKey =
    selectedUnionKey !== null && (layout?.unions.some((union) => union.key === selectedUnionKey) ?? false)
      ? selectedUnionKey
      : null;

  // A visible reveal becomes the real selection exactly once. Adjusting state
  // during render (with the pending value as the guard) avoids a second paint
  // where the card is visible but not selected.
  if (pendingRevealPersonId !== null && !menuOpen && revealCard !== undefined) {
    setSelectedKey(revealCard.card.key);
    setSelectedUnionKey(null);
    setPendingRevealPersonId(null);
    setRevealTarget({ key: revealCard.card.key });
  }

  // Pan the revealed card into view without changing zoom. A hidden canvas
  // resolves the getter when the queued command runs, so the reveal follows
  // layout changes that move the card while the tab is hidden.
  useLayoutEffect(() => {
    if (revealTarget === null) {
      return;
    }
    const revealKey = revealTarget.key;
    if (viewRef.current?.cards.some((entry) => entry.card.key === revealKey) !== true) {
      return;
    }
    void canvas.ensureVisible(
      () => {
        const card = viewRef.current?.cards.find((entry) => entry.card.key === revealKey)?.card;
        return card === undefined ? null : cardRect(card.x, card.y);
      },
      { duration: CAMERA_TRANSITION_MS },
    );
  }, [revealTarget, canvas]);

  useEffect(() => {
    if (!layout) {
      return;
    }
    let cancelled = false;
    const ids = [...new Set(layout.cards.map((card) => card.personId))];
    void getPersonCounts(ids).then((result) => {
      if (!cancelled) {
        setCountResult({ layout, counts: result });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [layout, getPersonCounts]);

  // If the new person is outside the current view (for example a parent of a
  // descendant with a full parent set), refocus the canvas. Visible results
  // are committed above; this path only handles the initial reveal.
  useEffect(() => {
    if (pendingRevealPersonId === null || menuOpen || view === null) {
      return;
    }
    if (view.cards.some((entry) => entry.person.id === pendingRevealPersonId)) {
      return;
    }
    if (persons.some((person) => person.id === pendingRevealPersonId)) {
      onFocusPerson(pendingRevealPersonId);
    }
  }, [pendingRevealPersonId, menuOpen, view, persons, onFocusPerson]);

  const startDraft = useCallback(
    (
      relation: Exclude<DraftRelation, 'new'>,
      anchorPersonId: string,
      anchorKey: string,
      target: FamilyTarget,
      anchorUnionKey?: string,
    ) => {
      // A new draft owns the canvas; a saved person that only shows up after a
      // later retry must not take the selection away from its anchor.
      clearPendingReveal();
      setDrafts((current) => [
        ...current,
        {
          id: `draft:${relation}:${anchorPersonId}:${crypto.randomUUID()}`,
          relation,
          anchorKey,
          anchorPersonId,
          target,
          ...(anchorUnionKey === undefined ? {} : { anchorUnionKey }),
          editing: true,
          saving: false,
        },
      ]);
      setMenuOpen(false);
    },
    [clearPendingReveal],
  );

  const handleToggleMenu = useCallback(() => {
    // Opening a menu is an action on the current selection: a reveal still
    // waiting for a failed refresh must not replace its anchor later.
    clearPendingReveal();
    setMenuOpen((current) => !current);
  }, [clearPendingReveal]);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const handleMenuLayoutChange = useCallback(() => {
    setMenuLayoutTick((current) => current + 1);
  }, []);

  const handleEditPerson = useCallback(
    (personId: string) => {
      clearPendingReveal();
      setMenuOpen(false);
      openEditor(personId);
    },
    [clearPendingReveal, openEditor],
  );

  const handleAddRelative = useCallback(
    (personId: string, relation: RelativeRelation, target: FamilyTarget) => {
      clearPendingReveal();
      startDraft(relation, personId, effectiveSelectedKey ?? '', target);
    },
    [clearPendingReveal, effectiveSelectedKey, startDraft],
  );

  const handleDraftSave = useCallback(
    async (draft: DraftCard, person: NewRecord<PersonRecord>) => {
      if (draft.saving) {
        return;
      }
      const savedFrom = selectionRef.current;
      setDrafts((current) => current.map((entry) => (entry.id === draft.id ? { ...entry, saving: true } : entry)));
      let refreshFailed = false;
      // An older relative save must still close its draft, but its reload may
      // finish after a newer save already published. Only the newest committed
      // write owns the stale notice and the reveal.
      let isLatestWrite = true;
      try {
        if (draft.relation === 'new') {
          await addPerson(person);
        } else if (draft.target !== null) {
          const intent: RelativeIntent = {
            relation: draft.relation,
            anchorPersonId: draft.anchorPersonId,
            target: draft.target,
          };
          const result = await addRelative(intent, person);
          refreshFailed = result.refreshFailed;
          isLatestWrite = result.isLatestWrite;
        }
      } catch (error) {
        // Only the mutation itself is reported here. A committed write whose
        // snapshot reload failed comes back as `refreshFailed` and surfaces
        // the stale-view notice instead of a save error.
        setDrafts((current) =>
          current.map((entry) =>
            entry.id === draft.id
              ? { ...entry, saving: false, error: error instanceof Error ? error.message : String(error) }
              : entry,
          ),
        );
        return;
      }
      setDrafts((current) => current.filter((entry) => entry.id !== draft.id));
      if (draft.relation !== 'new' && isLatestWrite) {
        relativeWriteGenerationRef.current += 1;
        setViewStale(refreshFailed);
      }
      const currentSelection = selectionRef.current;
      const hasRemainingDraft = draftsRef.current.some((entry) => entry.id !== draft.id);
      const canReveal =
        savedFrom.selectedUnionKey === null &&
        !savedFrom.menuOpen &&
        currentSelection.selectedKey === savedFrom.selectedKey &&
        currentSelection.selectedUnionKey === savedFrom.selectedUnionKey &&
        currentSelection.menuOpen === savedFrom.menuOpen &&
        currentSelection.focusPersonId === savedFrom.focusPersonId;
      // A menu or union toolbar that was already open must keep its anchor:
      // revealing the new card would move it and could show two toolbars.
      // Likewise, keep a remaining draft in view while the user is still
      // working on it instead of panning to the just-saved card; remember the
      // reveal and apply it once the last draft closes.
      if (isLatestWrite) {
        if (canReveal && hasRemainingDraft) {
          deferredRevealRef.current = null;
          setDeferredDraftReveal({
            personId: person.id,
            focusPersonId: savedFrom.focusPersonId,
            selectedKey: savedFrom.selectedKey,
            selectedUnionKey: savedFrom.selectedUnionKey,
          });
        } else if (canReveal) {
          deferredRevealRef.current = null;
          setDeferredDraftReveal(null);
          setPendingRevealPersonId(person.id);
        } else {
          setDeferredDraftReveal(null);
        }
      }
    },
    [addPerson, addRelative],
  );

  const handleRetryView = useCallback(async () => {
    if (viewRetrying) {
      return;
    }
    const startedAt = relativeWriteGenerationRef.current;
    setViewRetrying(true);
    try {
      const published = await refreshTree();
      if (shouldClearStaleView(published, startedAt, relativeWriteGenerationRef.current)) {
        setViewStale(false);
        const deferred = deferredRevealRef.current;
        if (deferred !== null) {
          deferredRevealRef.current = null;
          const currentSelection = selectionRef.current;
          if (
            deferred.generation === startedAt &&
            currentSelection.selectedKey === deferred.selectedKey &&
            currentSelection.selectedUnionKey === deferred.selectedUnionKey
          ) {
            setPendingRevealPersonId(deferred.personId);
          }
        }
      }
    } catch {
      // Keep the stale-view notice visible; the button becomes available again.
    } finally {
      setViewRetrying(false);
    }
  }, [refreshTree, viewRetrying]);

  const handleDraftCancel = useCallback((draft: DraftCard) => {
    setDrafts((current) =>
      draft.relation === 'new'
        ? current.map((entry) => (entry.id === draft.id ? { ...entry, editing: false, error: undefined } : entry))
        : current.filter((entry) => entry.id !== draft.id),
    );
  }, []);

  const startDraftEditing = useCallback((draftId: string) => {
    setDrafts((current) => {
      const existing = current.find((draft) => draft.id === draftId);
      if (existing === undefined) {
        return [...current, { ...IDLE_NEW_DRAFT, editing: true }];
      }
      return current.map((draft) => (draft.id === draftId ? { ...draft, editing: true } : draft));
    });
  }, []);

  const handleSelect = useCallback(
    (cardKey: string) => {
      setSelectedKey(cardKey);
      setSelectedUnionKey(null);
      setMenuOpen(false);
      clearPendingReveal();
    },
    [clearPendingReveal],
  );

  const handleClearSelection = useCallback(() => {
    setSelectedKey(null);
    setSelectedUnionKey(null);
    setMenuOpen(false);
    clearPendingReveal();
  }, [clearPendingReveal]);

  const handleSelectUnion = useCallback(
    (unionKey: string) => {
      setSelectedKey(null);
      setSelectedUnionKey(unionKey);
      setMenuOpen(false);
      clearPendingReveal();
    },
    [clearPendingReveal],
  );

  const handleActivate = useCallback(
    (cardKey: string) => {
      const entry = view?.cards.find((card) => card.card.key === cardKey);
      if (entry) {
        clearPendingReveal();
        onFocusPerson(entry.person.id);
      }
    },
    [clearPendingReveal, view, onFocusPerson],
  );

  const fitBounds = useMemo<Rect | undefined>(() => {
    if (layout) {
      return { x: layout.minX, y: layout.minY, width: layout.width, height: layout.height };
    }
    if (isEmpty) {
      return { x: -CARD_WIDTH / 2, y: -CARD_HEIGHT / 2, width: CARD_WIDTH, height: CARD_HEIGHT };
    }
    return undefined;
  }, [layout, isEmpty]);

  // On first show, center the focused card (or the empty-tree placeholder)
  // at the default zoom instead of fitting the whole tree. Focus changes
  // afterwards center at the current zoom.
  const centeredFocus = useRef(effectiveFocus);
  const initialCameraPlaced = useRef(false);
  const focusGenerationRef = useRef(0);
  useLayoutEffect(() => {
    if (initialCameraPlaced.current || !ready) {
      return;
    }
    if (layout !== null) {
      const focusCard = layout.cards.find((card) => card.key === layout.focusKey);
      if (focusCard === undefined) {
        return;
      }
      initialCameraPlaced.current = true;
      centeredFocus.current = effectiveFocus;
      void canvas.center(cardRect(focusCard.x, focusCard.y));
      return;
    }
    if (isEmpty) {
      initialCameraPlaced.current = true;
      void canvas.center(cardRect(0, 0));
    }
  }, [ready, layout, isEmpty, effectiveFocus, canvas]);

  useLayoutEffect(() => {
    if (layout === null || centeredFocus.current === effectiveFocus) {
      return;
    }
    centeredFocus.current = effectiveFocus;
    focusGenerationRef.current += 1;
    const focusCard = layout.cards.find((card) => card.key === layout.focusKey);
    if (focusCard === undefined) {
      return;
    }
    void canvas.center(cardRect(focusCard.x, focusCard.y), { duration: CAMERA_TRANSITION_MS });
  }, [effectiveFocus, layout, canvas]);

  const selectedCard = view?.cards.find((entry) => entry.card.key === effectiveSelectedKey);
  const selectedRect = selectedCard
    ? {
        x: selectedCard.card.x - CARD_WIDTH / 2,
        y: selectedCard.card.y - CARD_HEIGHT / 2,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
      }
    : null;

  const selectedUnion = layout?.unions.find((union) => union.key === effectiveUnionKey);
  const selectedUnionAnchor = selectedUnion?.labelPoint ?? selectedUnion?.anchor;
  const selectedUnionRect = selectedUnionAnchor
    ? {
        x: selectedUnionAnchor.x - SELECTED_UNION_ANCHOR_HALF,
        y: selectedUnionAnchor.y - SELECTED_UNION_ANCHOR_HALF,
        width: SELECTED_UNION_ANCHOR_HALF * 2,
        height: SELECTED_UNION_ANCHOR_HALF * 2,
      }
    : null;

  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);

  const unionLabels = useMemo(() => {
    const familyById = new Map(families.map((family) => [family.id, family]));
    const labels = new Map<string, string>();
    for (const union of layout?.unions ?? []) {
      const family = familyById.get(union.familyId);
      labels.set(union.key, familyLabel(family, personById));
    }
    return labels;
  }, [layout, families, personById]);

  const selectedFamily = selectedUnion ? families.find((family) => family.id === selectedUnion.familyId) : undefined;
  const selectedFamilyLabel = selectedUnion === undefined ? '' : familyLabel(selectedFamily, personById);
  const selectedUnionCanAdd = selectedFamily !== undefined && unionAddRelations(selectedFamily).length > 0;

  const handleAddToFamily = useCallback(
    (relation: RelativeRelation, target: FamilyTarget) => {
      if (selectedUnion === undefined || selectedFamily === undefined) {
        return;
      }
      const anchorPersonId = selectedFamily.partners[0];
      if (anchorPersonId === undefined) {
        return;
      }
      // A person can appear in more than one card; use the occurrence that
      // belongs to the selected union, not the first card for the person.
      const anchorKey =
        selectedUnion.partnerKeys.find((key) =>
          view?.cards.some((entry) => entry.card.key === key && entry.person.id === anchorPersonId),
        ) ?? '';
      // A union child draft follows the selected union's current line point;
      // a spouse draft uses the existing side placement around the partner.
      const anchorUnionKey = relation === 'child' ? selectedUnion.key : undefined;
      startDraft(relation, anchorPersonId, anchorKey, target, anchorUnionKey);
    },
    [selectedUnion, selectedFamily, view, startDraft],
  );

  const handleLinkRelativeFromUnionMenu = useCallback(
    async (relation: RelativeRelation, target: FamilyTarget, relativeId: string) => {
      if (selectedUnion === undefined || selectedFamily === undefined) {
        return;
      }
      const anchorPersonId = selectedFamily.partners[0];
      if (anchorPersonId === undefined) {
        return;
      }
      const savedFrom = selectionRef.current;
      const intent: RelativeIntent = {
        relation,
        anchorPersonId,
        target,
      };
      const result = await linkRelative(intent, relativeId);
      if (result.isLatestWrite) {
        relativeWriteGenerationRef.current += 1;
        const generation = relativeWriteGenerationRef.current;
        setViewStale(result.refreshFailed);
        setDeferredDraftReveal(null);
        const currentSelection = selectionRef.current;
        if (
          currentSelection.selectedKey === savedFrom.selectedKey &&
          currentSelection.selectedUnionKey === savedFrom.selectedUnionKey &&
          currentSelection.menuOpen === savedFrom.menuOpen
        ) {
          if (result.refreshFailed) {
            deferredRevealRef.current = {
              personId: relativeId,
              generation,
              selectedKey: savedFrom.selectedKey,
              selectedUnionKey: savedFrom.selectedUnionKey,
            };
          } else {
            deferredRevealRef.current = null;
            setPendingRevealPersonId(relativeId);
          }
        } else {
          deferredRevealRef.current = null;
        }
      }
    },
    [linkRelative, selectedFamily, selectedUnion],
  );

  const handleEditUnion = useCallback(() => {
    if (selectedUnion === undefined) {
      return;
    }
    openFamily(selectedUnion.familyId);
    handleClearSelection();
  }, [selectedUnion, openFamily, handleClearSelection]);

  const handleAddRelativeFromMenu = useCallback(
    (relation: RelativeRelation, target: FamilyTarget) => {
      if (selectedCard === undefined) {
        return;
      }
      handleAddRelative(selectedCard.person.id, relation, target);
    },
    [selectedCard, handleAddRelative],
  );

  const handleLinkRelativeFromMenu = useCallback(
    async (relation: RelativeRelation, target: FamilyTarget, relativeId: string) => {
      if (selectedCard === undefined) {
        return;
      }
      const savedFrom = selectionRef.current;
      const intent: RelativeIntent = {
        relation,
        anchorPersonId: selectedCard.person.id,
        target,
      };
      const result = await linkRelative(intent, relativeId);
      // The link committed even if the snapshot reload failed; report the
      // stale view and let Retry publish the linked person.
      if (result.isLatestWrite) {
        relativeWriteGenerationRef.current += 1;
        const generation = relativeWriteGenerationRef.current;
        setViewStale(result.refreshFailed);
        setDeferredDraftReveal(null);
        const currentSelection = selectionRef.current;
        if (
          savedFrom.selectedUnionKey === null &&
          currentSelection.selectedKey === savedFrom.selectedKey &&
          currentSelection.selectedUnionKey === savedFrom.selectedUnionKey &&
          currentSelection.menuOpen === savedFrom.menuOpen
        ) {
          if (result.refreshFailed) {
            deferredRevealRef.current = {
              personId: relativeId,
              generation,
              selectedKey: savedFrom.selectedKey,
              selectedUnionKey: savedFrom.selectedUnionKey,
            };
          } else {
            deferredRevealRef.current = null;
            setPendingRevealPersonId(relativeId);
          }
        } else {
          deferredRevealRef.current = null;
        }
      }
    },
    [linkRelative, selectedCard],
  );

  const draftItems = useMemo(() => {
    const cards = view?.cards ?? [];
    const sideStep = CARD_WIDTH + DEFAULT_TREE_LAYOUT_OPTIONS.sideGap;
    const rowStep = layout?.rowHeight ?? CARD_HEIGHT + ROW_GAP;
    const placed: Array<{ x: number; y: number; width: number; height: number }> = [];
    const pendingSpouses = new Map<string, number>();
    const coversConnector = (centerX: number, centerY: number, height: number): boolean => {
      const left = centerX - CARD_WIDTH / 2;
      const right = centerX + CARD_WIDTH / 2;
      const top = centerY - height / 2;
      const bottom = centerY + height / 2;
      for (const union of view?.unions ?? []) {
        const bus = union.childBus;
        if (!bus) {
          continue;
        }
        const verticals: Array<[TreeLayoutPoint, TreeLayoutPoint]> = [
          [bus.from, { x: bus.from.x, y: bus.busY }],
          ...bus.drops.map(
            (drop) =>
              [
                { x: drop.x, y: bus.busY },
                { x: drop.x, y: drop.y },
              ] as [TreeLayoutPoint, TreeLayoutPoint],
          ),
        ];
        for (const [from, to] of verticals) {
          if (from.x !== to.x || from.x <= left || from.x >= right) {
            continue;
          }
          if (Math.min(from.y, to.y) < bottom && Math.max(from.y, to.y) > top) {
            return true;
          }
        }
      }
      return false;
    };
    const collides = (centerX: number, centerY: number, height: number): boolean =>
      cards.some((entry) =>
        rectsOverlap(centerX, centerY, CARD_WIDTH, height, entry.card.x, entry.card.y, CARD_WIDTH, CARD_HEIGHT),
      ) ||
      placed.some((entry) =>
        rectsOverlap(centerX, centerY, CARD_WIDTH, height, entry.x, entry.y, entry.width, entry.height),
      ) ||
      coversConnector(centerX, centerY, height);
    return visibleDrafts.map((draft, index) => {
      const height = draft.editing ? DRAFT_CARD_HEIGHT : CARD_HEIGHT;
      const anchorCard = cards.find((entry) => entry.card.key === draft.anchorKey)?.card;
      const unionAnchor =
        draft.anchorUnionKey === undefined
          ? undefined
          : layout?.unions.find((union) => union.key === draft.anchorUnionKey);
      const anchor = unionAnchor ? (unionAnchor.labelPoint ?? unionAnchor.anchor) : anchorCard;
      const cascade = index * DRAFT_CASCADE_STEP;
      let x: number;
      let y: number;
      if (!anchor) {
        x = -CARD_WIDTH / 2;
        y = -height / 2;
      } else {
        const left = anchor.x - CARD_WIDTH / 2;
        const top = anchor.y - height / 2;
        // A union label point can sit in a connector lane when the partner
        // line detours around another spouse. The child row is relative to the
        // partner row (the union's anchor), not to that lane.
        const anchorRowY = unionAnchor === undefined ? anchor.y : unionAnchor.anchor.y;
        if (draft.relation === 'child' || draft.relation === 'parent') {
          // The form is taller than the row gap, so place it in the target row
          // (the child row for Add child, the parent row for Add parent) where
          // the new card will appear. Existing cards in that row make the
          // collision check below move it to a free slot.
          const verticalDirection = draft.relation === 'child' ? 1 : -1;
          const centerY = anchorRowY + verticalDirection * rowStep;
          const candidates = [anchor.x];
          for (let step = 1; step <= DRAFT_PLACEMENT_SEARCH_STEPS; step += 1) {
            const distance = Math.ceil(step / 2) * sideStep;
            candidates.push(anchor.x + (step % 2 === 1 ? distance : -distance));
          }
          const leftBoundary = Math.min(
            layout?.minX ?? anchor.x - CARD_WIDTH,
            ...placed.map((entry) => entry.x - CARD_WIDTH / 2),
          );
          const rightBoundary = Math.max(
            layout ? layout.minX + layout.width : anchor.x + CARD_WIDTH,
            ...placed.map((entry) => entry.x + CARD_WIDTH / 2),
          );
          const fallbackLeft = leftBoundary - CARD_WIDTH / 2 - sideStep;
          const fallbackRight = rightBoundary + CARD_WIDTH / 2 + sideStep;
          const fallback =
            Math.abs(anchor.x - fallbackLeft) <= Math.abs(anchor.x - fallbackRight) ? fallbackLeft : fallbackRight;
          const centerX = candidates.find((candidate) => !collides(candidate, centerY, height)) ?? fallback;
          x = centerX - CARD_WIDTH / 2;
          y = centerY - height / 2;
          placed.push({ x: centerX, y: centerY, width: CARD_WIDTH, height });
        } else if (draft.relation === 'spouse' || draft.relation === 'sibling') {
          // Spouses alternate right/left around the anchor (first right,
          // second left); siblings always go left. Keep moving outwards until
          // the draft clears every card already on that row, including other
          // open drafts, so the form never covers a relative.
          const existingSpouses =
            draft.relation === 'spouse'
              ? cards.filter(
                  (entry) =>
                    entry.card.role === 'side' &&
                    entry.card.sideKind === 'spouse' &&
                    entry.card.sideOfKey === draft.anchorKey,
                ).length
              : 0;
          const pending = pendingSpouses.get(draft.anchorKey) ?? 0;
          const direction: 1 | -1 = draft.relation === 'sibling' || (existingSpouses + pending) % 2 === 1 ? -1 : 1;
          if (draft.relation === 'spouse') {
            pendingSpouses.set(draft.anchorKey, pending + 1);
          }
          const centerY = anchor.y + cascade;
          let centerX = anchor.x + direction * sideStep;
          while (collides(centerX, centerY, height)) {
            centerX += direction * sideStep;
          }
          x = centerX - CARD_WIDTH / 2;
          y = centerY - height / 2;
          placed.push({ x: centerX, y: centerY, width: CARD_WIDTH, height });
        } else {
          x = left;
          y = top + cascade;
        }
      }
      return { draft, x, y };
    });
  }, [visibleDrafts, view, layout]);

  // The form is taller than a row gap and can be moved to a free slot far from
  // the anchor. Pan the canvas when a draft appears or changes shape so the
  // user can actually see the form they just opened. Focus changes win over a
  // draft reveal, so the focused card stays centered even when a draft moves.
  const draftRevealKeys = useRef(new Map<string, string>());
  const draftFocusGenerationRef = useRef(0);
  useEffect(() => {
    const focusChanged = draftFocusGenerationRef.current !== focusGenerationRef.current;
    draftFocusGenerationRef.current = focusGenerationRef.current;
    const next = new Map<string, string>();
    const changed: Rect[] = [];
    for (const { draft, x, y } of draftItems) {
      const height = draft.editing ? DRAFT_CARD_HEIGHT : CARD_HEIGHT;
      const key = `${draft.editing ? 'edit' : 'idle'}:${x}:${y}`;
      next.set(draft.id, key);
      if (draftRevealKeys.current.get(draft.id) !== key) {
        changed.push({ x, y, width: CARD_WIDTH, height });
      }
    }
    draftRevealKeys.current = next;
    if (focusChanged) {
      return;
    }
    const changedBounds = unionRects(changed);
    if (changedBounds !== undefined) {
      void canvas.ensureVisible(changedBounds, { duration: CAMERA_TRANSITION_MS });
    }
  }, [draftItems, canvas]);

  return (
    <div className="tree-view">
      <Canvas
        className="tree-canvas"
        ariaLabel={nls.t('workbench.activityBar.tree')}
        onPaneClick={handleClearSelection}
      >
        <CanvasBackground {...TREE_BACKGROUND} color="var(--tree-canvas-dot)" className={treeCanvasStyles['dots']} />
        <CanvasWorld>
          {layout &&
            view?.bands.map(({ generation, y }) => (
              <div
                key={generation}
                className={generation % 2 === 0 ? 'generation-band even' : 'generation-band odd'}
                style={{
                  left: layout.minX - GENERATION_BAND_OVERHANG,
                  top: y - layout.rowHeight / 2,
                  width: layout.width + GENERATION_BAND_OVERHANG * 2,
                  height: layout.rowHeight,
                }}
              />
            ))}
          {layout && view && (
            <>
              <TreeEdges
                unions={view.unions}
                bounds={{
                  minX: layout.minX,
                  minY: layout.minY,
                  width: layout.width,
                  height: layout.height,
                }}
                selectedUnionKey={effectiveUnionKey}
                labels={unionLabels}
                onSelectUnion={handleSelectUnion}
              />
              <TreeHints
                hints={view.hints}
                bounds={{
                  minX: layout.minX,
                  minY: layout.minY,
                  width: layout.width,
                  height: layout.height,
                }}
              />
            </>
          )}
          {view?.cards.map((entry) => (
            <PersonCard
              key={entry.card.key}
              card={entry.card}
              person={entry.person}
              counts={entry.counts}
              photo={entry.photo}
              isFocus={entry.isFocus}
              selected={effectiveSelectedKey === entry.card.key}
              onSelect={handleSelect}
              onClearSelection={handleClearSelection}
              onActivate={handleActivate}
            />
          ))}
          {draftItems.map(({ draft, x, y }) => (
            <DraftPersonCard
              key={draft.id}
              draft={draft}
              x={x}
              y={y}
              onStartEditing={() => startDraftEditing(draft.id)}
              onSave={(person) => void handleDraftSave(draft, person)}
              onCancel={() => handleDraftCancel(draft)}
            />
          ))}
        </CanvasWorld>
        <CanvasPanel position="bottom-left">
          <ZoomControls fitBounds={fitBounds} />
        </CanvasPanel>
        {failedDraft?.error !== undefined || viewStale || loadFailed ? (
          <CanvasPanel position="bottom-right">
            <div className="tree-view-notices">
              {loadFailed ? (
                <div className="tree-view-notice">
                  <InlineError>{nls.t('features.tree.loadFailed')}</InlineError>
                  <Button variant="link" size="sm" disabled={viewRetrying} onClick={() => void handleRetryView()}>
                    {nls.t('features.tree.retry')}
                  </Button>
                </div>
              ) : null}
              {failedDraft?.error !== undefined ? (
                <div className="tree-view-notice" style={{ whiteSpace: 'pre-wrap' }}>
                  <InlineError>{`${nls.t('features.tree.autosaveFailed')} ${failedDraft.error}`}</InlineError>
                </div>
              ) : null}
              {viewStale ? (
                <div className="tree-view-notice">
                  <InlineError>{nls.t('features.tree.viewRefreshFailed')}</InlineError>
                  <Button variant="link" size="sm" disabled={viewRetrying} onClick={() => void handleRetryView()}>
                    {nls.t('features.tree.retry')}
                  </Button>
                </div>
              ) : null}
            </div>
          </CanvasPanel>
        ) : null}
        {selectedCard && selectedRect && (
          <CanvasOverlay
            anchor={selectedRect}
            position="top"
            offset={OVERLAY_OFFSET}
            className={treeMenuStyles['overlayStack']}
          >
            {menuOpen ? (
              <div className={treeMenuStyles['menuAnchor']}>
                <PersonRelativeMenu
                  person={selectedCard.person}
                  families={families}
                  personById={personById}
                  onCreate={handleAddRelativeFromMenu}
                  onLink={handleLinkRelativeFromMenu}
                  onClose={closeMenu}
                  onLayoutChange={handleMenuLayoutChange}
                  triggerId={personMenuTriggerId}
                />
              </div>
            ) : null}
            <CardToolbar
              menuOpen={menuOpen}
              menuTriggerId={personMenuTriggerId}
              menuTriggerRef={menuTriggerRef}
              isFocus={selectedCard.isFocus}
              onToggleMenu={handleToggleMenu}
              onFocus={() => handleActivate(selectedCard.card.key)}
              onEdit={() => handleEditPerson(selectedCard.person.id)}
            />
          </CanvasOverlay>
        )}
        {selectedUnion && selectedUnionRect && (
          <CanvasOverlay
            anchor={selectedUnionRect}
            position="top"
            offset={OVERLAY_OFFSET}
            className={treeMenuStyles['overlayStack']}
          >
            {menuOpen && selectedFamily !== undefined && unionAddRelations(selectedFamily).length > 0 ? (
              <div className={treeMenuStyles['menuAnchor']}>
                <UnionAddMenu
                  family={selectedFamily}
                  families={families}
                  personById={personById}
                  subtitle={selectedFamilyLabel}
                  onCreate={handleAddToFamily}
                  onLink={handleLinkRelativeFromUnionMenu}
                  onClose={closeMenu}
                  onLayoutChange={handleMenuLayoutChange}
                  triggerId={unionMenuTriggerId}
                />
              </div>
            ) : null}
            <UnionToolbar
              canAdd={selectedUnionCanAdd}
              menuOpen={menuOpen}
              menuTriggerId={unionMenuTriggerId}
              menuTriggerRef={menuTriggerRef}
              onToggleMenu={handleToggleMenu}
              onEdit={handleEditUnion}
            />
          </CanvasOverlay>
        )}
      </Canvas>
    </div>
  );
}

function ZoomControls({ fitBounds }: { fitBounds: Rect | undefined }) {
  const canvas = useCanvas();
  return (
    <div className="tree-zoom">
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.zoomOut')}
        icon={<Minus size={16} aria-hidden="true" />}
        onClick={() => void canvas.zoomOut({ duration: CAMERA_TRANSITION_MS })}
      />
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.zoomIn')}
        icon={<Plus size={16} aria-hidden="true" />}
        onClick={() => void canvas.zoomIn({ duration: CAMERA_TRANSITION_MS })}
      />
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.fit')}
        icon={<Scan size={16} aria-hidden="true" />}
        onClick={() => {
          if (fitBounds) {
            void canvas.fit(fitBounds, { duration: CAMERA_TRANSITION_MS, ...FIT_OPTIONS });
          }
        }}
      />
    </div>
  );
}

function DraftPersonCard({
  draft,
  x,
  y,
  onStartEditing,
  onSave,
  onCancel,
}: {
  draft: DraftCard;
  x: number;
  y: number;
  onStartEditing(): void;
  onSave(person: NewRecord<PersonRecord>): void;
  onCancel(): void;
}) {
  const label = draftLabel(draft.relation);
  return (
    <CanvasItem
      x={x}
      y={y}
      width={CARD_WIDTH}
      height={draft.editing ? DRAFT_CARD_HEIGHT : CARD_HEIGHT}
      onClick={(event) => {
        if (!draft.editing && event.detail === 1) {
          onStartEditing();
        }
      }}
    >
      <PersonCardView
        person={{ id: draft.id, names: [], sex: 'U', facts: [] }}
        line={null}
        isFocus={false}
        counts={EMPTY_PERSON_COUNTS}
        isDraft
        isEditing={draft.editing}
        label={label}
        editingContent={
          draft.editing ? (
            <PersonCardEditor autoFocus label={label} saving={draft.saving} onSave={onSave} onCancel={onCancel} />
          ) : undefined
        }
        tabIndex={draft.editing ? undefined : 0}
        onKeyDown={(event) => {
          if (draft.editing) {
            return;
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onStartEditing();
          } else if (event.key === 'Escape') {
            onCancel();
          }
        }}
      />
    </CanvasItem>
  );
}

function draftLabel(relation: DraftCard['relation']): string {
  switch (relation) {
    case 'child':
      return nls.t('tree.canvas.addChild');
    case 'spouse':
      return nls.t('tree.canvas.addSpouse');
    case 'parent':
      return nls.t('tree.canvas.addParent');
    case 'sibling':
      return nls.t('tree.canvas.addSibling');
    default:
      return nls.t('tree.canvas.addFirstPerson');
  }
}
