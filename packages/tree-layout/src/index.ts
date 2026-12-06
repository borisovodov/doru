/**
 * A small, dependency-free family-tree layout engine.
 *
 * The engine is deliberately domain-free: it knows cards ("nodes"), family
 * unions, generations and a focus card, but nothing about people, names,
 * GEDCOM or Doru. The caller is responsible for building the view graph.
 */

export type TreeLayoutRole = 'focus' | 'ancestor' | 'descendant' | 'side';
export type TreeLayoutLine = 'paternal' | 'maternal' | null;
export type TreeLayoutSideKind = 'sibling' | 'spouse';
export type TreeLayoutUnionKind = 'ancestor' | 'descendant' | 'side';

export interface TreeLayoutNode {
  /** Unique card occurrence key. */
  key: string;
  /** Opaque person id; the layout never interprets it. */
  personId: string;
  role: TreeLayoutRole;
  /** Signed generation: ancestors negative, focus 0, descendants positive. */
  generation: number;
  /** Paternal/maternal accent for ancestor cards. */
  side: TreeLayoutLine;
  /** Side cards sit next to a direct card. */
  sideOfKey?: string | undefined;
  sideKind?: TreeLayoutSideKind | undefined;
  /** A side card has additional relatives that are not shown. */
  hasHiddenRelatives?: boolean | undefined;
  /** Unions above this card where the card is a child. */
  parentUnionKeys: readonly string[];
  /** Unions at this card's row where the card is a partner. */
  partnerUnionKeys: readonly string[];
}

export interface TreeLayoutUnion {
  /** Unique union occurrence key. */
  key: string;
  /** Opaque family id. */
  familyId: string;
  kind: TreeLayoutUnionKind;
  partnerKeys: readonly string[];
  childKeys: readonly string[];
}

export interface TreeLayoutOptions {
  cardWidth?: number | undefined;
  cardHeight?: number | undefined;
  /** Vertical gap between card rows. */
  rowGap?: number | undefined;
  /** Horizontal gap between the cards of one couple. */
  coupleGap?: number | undefined;
  /** Horizontal gap between sibling family blocks / union groups. */
  columnGap?: number | undefined;
  /** Horizontal gap between a direct card and a side card. */
  sideGap?: number | undefined;
}

export interface ResolvedTreeLayoutOptions {
  cardWidth: number;
  cardHeight: number;
  rowGap: number;
  coupleGap: number;
  columnGap: number;
  sideGap: number;
}

export const DEFAULT_TREE_LAYOUT_OPTIONS: ResolvedTreeLayoutOptions = {
  cardWidth: 180,
  cardHeight: 64,
  rowGap: 48,
  coupleGap: 16,
  columnGap: 24,
  sideGap: 16,
};

export interface TreeLayoutPoint {
  x: number;
  y: number;
}

export interface PlacedCard extends TreeLayoutNode {
  /** Card center. */
  x: number;
  /** Card center. */
  y: number;
}

export interface PlacedUnion {
  key: string;
  familyId: string;
  kind: TreeLayoutUnionKind;
  partnerKeys: readonly string[];
  childKeys: readonly string[];
  /** Union point between the partners (or a virtual point for a parentless family). */
  anchor: TreeLayoutPoint;
  /** Horizontal partner line between two partner cards. */
  partnerLine?: { from: TreeLayoutPoint; to: TreeLayoutPoint } | undefined;
  /** Parent-child bus down to the child cards. */
  childBus?:
    | {
        from: TreeLayoutPoint;
        busY: number;
        left: number;
        right: number;
        drops: Array<{ childKey: string; x: number; y: number }>;
      }
    | undefined;
}

export interface TreeLayoutBand {
  generation: number;
  /** Card-center y for this generation. */
  y: number;
}

export interface TreeLayoutResult {
  focusKey: string;
  cards: PlacedCard[];
  unions: PlacedUnion[];
  bands: TreeLayoutBand[];
  width: number;
  height: number;
  minX: number;
  minY: number;
}

interface Extent {
  left: number;
  right: number;
}

interface LayoutContext {
  nodes: Map<string, TreeLayoutNode>;
  unions: Map<string, TreeLayoutUnion>;
  sideByDirect: Map<string, TreeLayoutNode[]>;
  options: ResolvedTreeLayoutOptions;
  rowHeight: number;
  cards: Map<string, PlacedCard>;
  measures: Map<string, Extent>;
  measuring: Set<string>;
}

export function layoutFamilyTree(
  nodes: readonly TreeLayoutNode[],
  unions: readonly TreeLayoutUnion[],
  focusKey: string,
  options: TreeLayoutOptions = {},
): TreeLayoutResult {
  const merged: ResolvedTreeLayoutOptions = {
    cardWidth: options.cardWidth ?? DEFAULT_TREE_LAYOUT_OPTIONS.cardWidth,
    cardHeight: options.cardHeight ?? DEFAULT_TREE_LAYOUT_OPTIONS.cardHeight,
    rowGap: options.rowGap ?? DEFAULT_TREE_LAYOUT_OPTIONS.rowGap,
    coupleGap: options.coupleGap ?? DEFAULT_TREE_LAYOUT_OPTIONS.coupleGap,
    columnGap: options.columnGap ?? DEFAULT_TREE_LAYOUT_OPTIONS.columnGap,
    sideGap: options.sideGap ?? DEFAULT_TREE_LAYOUT_OPTIONS.sideGap,
  };
  const nodeMap = new Map(nodes.map((node) => [node.key, node]));
  const unionMap = new Map(unions.map((union) => [union.key, union]));
  const focus = nodeMap.get(focusKey);
  if (!focus || focus.role !== 'focus') {
    throw new Error(`focus node ${focusKey} is missing or is not a focus card`);
  }

  const sideByDirect = new Map<string, TreeLayoutNode[]>();
  for (const node of nodes) {
    if (node.role !== 'side' || node.sideOfKey === undefined) {
      continue;
    }
    const list = sideByDirect.get(node.sideOfKey) ?? [];
    list.push(node);
    sideByDirect.set(node.sideOfKey, list);
  }

  const context: LayoutContext = {
    nodes: nodeMap,
    unions: unionMap,
    sideByDirect,
    options: merged,
    rowHeight: merged.cardHeight + merged.rowGap,
    cards: new Map(),
    measures: new Map(),
    measuring: new Set(),
  };

  measureFocus(context, focusKey);
  placeFocus(context, focusKey);

  const cards = [...context.cards.values()].sort(
    (a, b) => a.generation - b.generation || a.x - b.x || a.key.localeCompare(b.key),
  );
  const placedUnions = [...unionMap.values()]
    .map((union) => placeUnionGeometry(context, union))
    .filter((union): union is PlacedUnion => union !== undefined)
    .sort((a, b) => a.key.localeCompare(b.key));

  const bandMap = new Map<number, number>();
  for (const card of cards) {
    if (!bandMap.has(card.generation)) {
      bandMap.set(card.generation, card.generation * context.rowHeight);
    }
  }
  const bands = [...bandMap.entries()].map(([generation, y]) => ({ generation, y })).sort((a, b) => a.y - b.y);

  const bounds = boundsOf(cards, placedUnions, merged);
  return {
    focusKey,
    cards,
    unions: placedUnions,
    bands,
    ...bounds,
  };
}

function measureFocus(context: LayoutContext, focusKey: string): Extent {
  const cached = context.measures.get(focusKey);
  if (cached) {
    return cached;
  }
  const focus = context.nodes.get(focusKey);
  if (!focus) {
    throw new Error(`focus node ${focusKey} is missing`);
  }
  context.measuring.add(focusKey);
  const row = measureRow(context, focusKey);
  const ancestorWidth = measureUnionGroup(context, parentUnionsOf(context, focus), 'ancestor');
  const descendantWidth = measureUnionGroup(context, descendantUnionsOf(context, focus), 'descendant');
  const extent = {
    left: Math.max(row.left, ancestorWidth / 2, descendantWidth / 2),
    right: Math.max(row.right, ancestorWidth / 2, descendantWidth / 2),
  };
  context.measures.set(focusKey, extent);
  context.measuring.delete(focusKey);
  return extent;
}

function measureAncestor(context: LayoutContext, key: string): Extent {
  const cached = context.measures.get(key);
  if (cached) {
    return cached;
  }
  if (context.measuring.has(key)) {
    return { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
  }
  const node = context.nodes.get(key);
  if (!node) {
    return { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
  }
  context.measuring.add(key);
  const row = measureRow(context, key);
  const parentWidth = measureUnionGroup(context, parentUnionsOf(context, node), 'ancestor');
  const extent = {
    left: Math.max(row.left, parentWidth / 2),
    right: Math.max(row.right, parentWidth / 2),
  };
  context.measures.set(key, extent);
  context.measuring.delete(key);
  return extent;
}

function measureDescendant(context: LayoutContext, key: string): Extent {
  const cached = context.measures.get(key);
  if (cached) {
    return cached;
  }
  if (context.measuring.has(key)) {
    return { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
  }
  const node = context.nodes.get(key);
  if (!node) {
    return { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
  }
  context.measuring.add(key);
  const row = measureRow(context, key);
  const descendantWidth = measureUnionGroup(context, descendantUnionsOf(context, node), 'descendant');
  const extent = {
    left: Math.max(row.left, descendantWidth / 2),
    right: Math.max(row.right, descendantWidth / 2),
  };
  context.measures.set(key, extent);
  context.measuring.delete(key);
  return extent;
}

function measureUnionGroup(context: LayoutContext, unions: TreeLayoutUnion[], kind: 'ancestor' | 'descendant'): number {
  if (unions.length === 0) {
    return 0;
  }
  let width = 0;
  for (const union of unions) {
    width += measureUnion(context, union, kind);
  }
  return width + context.options.columnGap * (unions.length - 1);
}

function measureUnion(context: LayoutContext, union: TreeLayoutUnion, kind: 'ancestor' | 'descendant'): number {
  if (kind === 'ancestor') {
    const partners = union.partnerKeys
      .map((key) => context.nodes.get(key))
      .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
    if (partners.length === 0) {
      return 0;
    }
    let width = 0;
    for (const partner of partners) {
      const extent = measureAncestor(context, partner.key);
      width += extent.left + extent.right;
    }
    return width + context.options.coupleGap * (partners.length - 1);
  }

  const children = union.childKeys
    .map((key) => context.nodes.get(key))
    .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
  if (children.length === 0) {
    return 0;
  }
  let width = 0;
  for (const child of children) {
    const extent = measureDescendant(context, child.key);
    width += extent.left + extent.right;
  }
  return width + context.options.columnGap * (children.length - 1);
}

function measureRow(context: LayoutContext, key: string): Extent {
  const sides = context.sideByDirect.get(key) ?? [];
  const siblings = sides.filter((node) => node.sideKind === 'sibling');
  // Alternate spouses around the direct card so two partner lines do not run
  // through each other. The first spouse stays on the right, as before.
  const spouses = sides.filter((node) => node.sideKind === 'spouse');
  const leftSpouses = spouses.filter((_, index) => index % 2 === 1);
  const rightSpouses = spouses.filter((_, index) => index % 2 === 0);
  const cardWidth = context.options.cardWidth;
  const sideGap = context.options.sideGap;
  const extent = (count: number): number =>
    count === 0 ? cardWidth / 2 : Math.max(cardWidth / 2, (count + 0.5) * cardWidth + count * sideGap);
  return {
    left: extent(siblings.length + leftSpouses.length),
    right: extent(rightSpouses.length),
  };
}

function placeFocus(context: LayoutContext, focusKey: string): void {
  const focus = context.nodes.get(focusKey);
  if (!focus) {
    return;
  }
  placeRow(context, focus, 0);
  const focusCard = context.cards.get(focusKey);
  if (!focusCard) {
    return;
  }

  const ancestors = parentUnionsOf(context, focus);
  const ancestorWidth = measureUnionGroup(context, ancestors, 'ancestor');
  placeUnionGroup(context, ancestors, 'ancestor', focusCard.x, ancestorWidth);

  const descendants = descendantUnionsOf(context, focus);
  const descendantWidth = measureUnionGroup(context, descendants, 'descendant');
  placeUnionGroup(context, descendants, 'descendant', focusCard.x, descendantWidth);
}

function placeAncestor(context: LayoutContext, key: string, centerX: number): void {
  const node = context.nodes.get(key);
  if (!node || context.cards.has(key)) {
    return;
  }
  placeRow(context, node, centerX);
  const card = context.cards.get(key);
  if (!card) {
    return;
  }
  const parents = parentUnionsOf(context, node);
  const parentWidth = measureUnionGroup(context, parents, 'ancestor');
  placeUnionGroup(context, parents, 'ancestor', centerX, parentWidth);
}

function placeDescendant(context: LayoutContext, key: string, centerX: number): void {
  const node = context.nodes.get(key);
  if (!node || context.cards.has(key)) {
    return;
  }
  placeRow(context, node, centerX);
  const card = context.cards.get(key);
  if (!card) {
    return;
  }
  const descendants = descendantUnionsOf(context, node);
  const descendantWidth = measureUnionGroup(context, descendants, 'descendant');
  placeUnionGroup(context, descendants, 'descendant', centerX, descendantWidth);
}

function placeUnionGroup(
  context: LayoutContext,
  unions: TreeLayoutUnion[],
  kind: 'ancestor' | 'descendant',
  centerX: number,
  groupWidth: number,
): void {
  if (unions.length === 0) {
    return;
  }
  let cursor = centerX - groupWidth / 2;
  for (const union of unions) {
    const width = measureUnion(context, union, kind);
    const unionCenter = cursor + width / 2;
    if (kind === 'ancestor') {
      placeAncestorUnion(context, union, unionCenter);
    } else {
      placeDescendantUnion(context, union, unionCenter);
    }
    cursor += width + context.options.columnGap;
  }
}

function placeAncestorUnion(context: LayoutContext, union: TreeLayoutUnion, centerX: number): void {
  const partners = union.partnerKeys
    .map((key) => context.nodes.get(key))
    .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
  if (partners.length === 0) {
    return;
  }
  const widths = partners.map((partner) => {
    const extent = measureAncestor(context, partner.key);
    return extent.left + extent.right;
  });
  const total = widths.reduce((sum, width) => sum + width, 0) + context.options.coupleGap * (partners.length - 1);
  let cursor = centerX - total / 2;
  partners.forEach((partner, index) => {
    const width = widths[index] ?? context.options.cardWidth;
    placeAncestor(context, partner.key, cursor + width / 2);
    cursor += width + context.options.coupleGap;
  });
}

function placeDescendantUnion(context: LayoutContext, union: TreeLayoutUnion, centerX: number): void {
  const children = union.childKeys
    .map((key) => context.nodes.get(key))
    .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
  if (children.length === 0) {
    return;
  }
  const widths = children.map((child) => {
    const extent = measureDescendant(context, child.key);
    return extent.left + extent.right;
  });
  const total = widths.reduce((sum, width) => sum + width, 0) + context.options.columnGap * (children.length - 1);
  let cursor = centerX - total / 2;
  children.forEach((child, index) => {
    const width = widths[index] ?? context.options.cardWidth;
    placeDescendant(context, child.key, cursor + width / 2);
    cursor += width + context.options.columnGap;
  });
}

function placeRow(context: LayoutContext, node: TreeLayoutNode, centerX: number): void {
  if (context.cards.has(node.key)) {
    return;
  }
  const y = node.generation * context.rowHeight;
  context.cards.set(node.key, { ...node, x: centerX, y });

  const sides = context.sideByDirect.get(node.key) ?? [];
  const siblings = sides.filter((side) => side.sideKind === 'sibling');
  const spouses = sides.filter((side) => side.sideKind === 'spouse');
  const leftSpouses = spouses.filter((_, index) => index % 2 === 1);
  const rightSpouses = spouses.filter((_, index) => index % 2 === 0);
  const step = context.options.cardWidth + context.options.sideGap;
  const leftCards = [...leftSpouses, ...siblings];
  leftCards.forEach((side, index) => {
    context.cards.set(side.key, {
      ...side,
      x: centerX - context.options.cardWidth - context.options.sideGap - index * step,
      y,
    });
  });
  rightSpouses.forEach((spouse, index) => {
    context.cards.set(spouse.key, {
      ...spouse,
      x: centerX + context.options.cardWidth + context.options.sideGap + index * step,
      y,
    });
  });
}

function parentUnionsOf(context: LayoutContext, node: TreeLayoutNode): TreeLayoutUnion[] {
  return node.parentUnionKeys
    .map((key) => context.unions.get(key))
    .filter((union): union is TreeLayoutUnion => union !== undefined && union.kind === 'ancestor');
}

function descendantUnionsOf(context: LayoutContext, node: TreeLayoutNode): TreeLayoutUnion[] {
  return node.partnerUnionKeys
    .map((key) => context.unions.get(key))
    .filter((union): union is TreeLayoutUnion => union !== undefined && union.kind === 'descendant');
}

function placeUnionGeometry(context: LayoutContext, union: TreeLayoutUnion): PlacedUnion | undefined {
  const partners = union.partnerKeys
    .map((key) => context.cards.get(key))
    .filter((card): card is PlacedCard => card !== undefined)
    .sort((a, b) => a.x - b.x);
  const children = union.childKeys
    .map((key) => context.cards.get(key))
    .filter((card): card is PlacedCard => card !== undefined)
    .sort((a, b) => a.x - b.x);

  if (partners.length === 0 && children.length === 0) {
    return undefined;
  }

  const partnerY = partners.length > 0 ? (partners[0]?.y ?? 0) : (children[0]?.y ?? 0) - context.rowHeight;
  const anchor: TreeLayoutPoint =
    partners.length > 0
      ? {
          x: partners.reduce((sum, card) => sum + card.x, 0) / partners.length,
          y: partnerY,
        }
      : { x: children.reduce((sum, card) => sum + card.x, 0) / children.length, y: partnerY };

  const placed: PlacedUnion = {
    key: union.key,
    familyId: union.familyId,
    kind: union.kind,
    partnerKeys: union.partnerKeys,
    childKeys: union.childKeys,
    anchor,
  };

  if (partners.length === 2 && partners[0] && partners[1]) {
    placed.partnerLine = {
      from: { x: partners[0].x + context.options.cardWidth / 2, y: partnerY },
      to: { x: partners[1].x - context.options.cardWidth / 2, y: partnerY },
    };
  }

  if (children.length > 0) {
    const childY = children[0]?.y ?? partnerY + context.rowHeight;
    const busY = (anchor.y + childY) / 2;
    const left = Math.min(anchor.x, ...children.map((child) => child.x));
    const right = Math.max(anchor.x, ...children.map((child) => child.x));
    placed.childBus = {
      from: { x: anchor.x, y: anchor.y },
      busY,
      left,
      right,
      drops: children.map((child) => ({
        childKey: child.key,
        x: child.x,
        y: child.y - context.options.cardHeight / 2,
      })),
    };
  }

  return placed;
}

function boundsOf(
  cards: PlacedCard[],
  unions: PlacedUnion[],
  options: ResolvedTreeLayoutOptions,
): { width: number; height: number; minX: number; minY: number } {
  if (cards.length === 0) {
    return { width: 0, height: 0, minX: 0, minY: 0 };
  }
  let minX = Math.min(...cards.map((card) => card.x)) - options.cardWidth / 2;
  let maxX = Math.max(...cards.map((card) => card.x)) + options.cardWidth / 2;
  const minY = Math.min(...cards.map((card) => card.y)) - options.cardHeight / 2;
  const maxY = Math.max(...cards.map((card) => card.y)) + options.cardHeight / 2;
  for (const union of unions) {
    if (union.partnerLine) {
      minX = Math.min(minX, union.partnerLine.from.x, union.partnerLine.to.x);
      maxX = Math.max(maxX, union.partnerLine.from.x, union.partnerLine.to.x);
    }
    if (union.childBus) {
      minX = Math.min(minX, union.childBus.left);
      maxX = Math.max(maxX, union.childBus.right);
    }
  }
  return { width: maxX - minX, height: maxY - minY, minX, minY };
}
