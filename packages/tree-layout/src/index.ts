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
export type TreeLayoutHiddenRelative = 'parents' | 'children' | 'siblings' | 'spouses';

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
  /** Kinds of additional relatives that are not shown. */
  hiddenRelatives?: readonly TreeLayoutHiddenRelative[] | undefined;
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
  rowGap: 64,
  coupleGap: 24,
  columnGap: 32,
  sideGap: 24,
};

export interface TreeLayoutPoint {
  x: number;
  y: number;
}

const HINT_SHAFT = 22;
const HINT_HEAD_LENGTH = 8;
const HINT_HEAD_HALF_WIDTH = 4.5;
const HINT_REACH = HINT_SHAFT + HINT_HEAD_LENGTH;
const HINT_CLEARANCE = 8;
const HINT_PORT_GAP = 16;
const HINT_CORNER_MARGIN = 16;
const HINT_EXTENT = HINT_REACH + HINT_CLEARANCE;
const HINT_PORT_OFFSETS = [0, 36, -36, 56, -56] as const;
const HINT_DIRECTION_ORDER: Record<TreeLayoutHintDirection, number> = {
  up: 0,
  down: 1,
  left: 2,
  right: 3,
};

function hasHiddenKind(node: TreeLayoutNode, kind: TreeLayoutHiddenRelative): boolean {
  return node.hiddenRelatives?.includes(kind) ?? false;
}

function hasLateralHiddenKind(node: TreeLayoutNode): boolean {
  return hasHiddenKind(node, 'siblings') || hasHiddenKind(node, 'spouses');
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
  /**
   * Orthogonal partner route between two partner cards. Two points are a
   * straight line between adjacent partners; four points are a detour around
   * intervening cards.
   */
  partnerPath?: TreeLayoutPoint[] | undefined;
  /** Point on the partner route where the selected-union overlay should sit. */
  labelPoint?: TreeLayoutPoint | undefined;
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

export type TreeLayoutHintDirection = 'up' | 'down' | 'left' | 'right';

export interface PlacedHint {
  key: string;
  direction: TreeLayoutHintDirection;
  /** Cards that caused the hint to appear (for tests and dedupe). */
  cardKeys: readonly string[];
  /** Start of the shaft on the card/row edge. */
  from: TreeLayoutPoint;
  /** Joint between the shaft and the arrowhead. */
  lineEnd: TreeLayoutPoint;
  /** The three vertices of the filled arrowhead. */
  head: readonly [TreeLayoutPoint, TreeLayoutPoint, TreeLayoutPoint];
}

export interface TreeLayoutResult {
  focusKey: string;
  cards: PlacedCard[];
  unions: PlacedUnion[];
  hints: PlacedHint[];
  bands: TreeLayoutBand[];
  /** Card-center distance between generations used by this layout. */
  rowHeight: number;
  width: number;
  height: number;
  minX: number;
  minY: number;
}

interface Extent {
  left: number;
  right: number;
}

interface RowSides {
  leftSpouses: TreeLayoutNode[];
  rightSpouses: TreeLayoutNode[];
  leftSiblings: TreeLayoutNode[];
  rightSiblings: TreeLayoutNode[];
}

interface DescendantChildGroup {
  union: TreeLayoutUnion;
  children: TreeLayoutNode[];
}

interface DescendantChildrenSplit {
  sharedChildren: TreeLayoutNode[];
  leftUnions: DescendantChildGroup[];
  rightUnions: DescendantChildGroup[];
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

interface BuiltLayout {
  layout: TreeLayoutResult;
  capacityOk: boolean;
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
  const hasVerticalHints = nodes.some((node) => hasHiddenKind(node, 'parents') || hasHiddenKind(node, 'children'));
  const initialRowGap = hasVerticalHints ? Math.max(merged.rowGap, 2 * HINT_EXTENT) : merged.rowGap;
  const probeOptions: ResolvedTreeLayoutOptions = { ...merged, rowGap: initialRowGap };

  // The probe pass finds the horizontal edge demand from the card positions.
  // Card x positions do not depend on the vertical gap, so the required gap
  // can be computed once and used for the final pass.
  const probe = buildFamilyTreeLayout(nodes, unions, focusKey, probeOptions);
  const demand = maxEdgeLaneDemand(probe.layout.unions, probeOptions);
  let rowGap = Math.max(initialRowGap, 24 * demand + 12);
  if (rowGap === probeOptions.rowGap && probe.capacityOk) {
    return probe.layout;
  }
  let built = buildFamilyTreeLayout(nodes, unions, focusKey, { ...merged, rowGap });
  for (let attempt = 0; attempt < 32 && !built.capacityOk; attempt += 1) {
    rowGap += 12;
    built = buildFamilyTreeLayout(nodes, unions, focusKey, { ...merged, rowGap });
  }
  return built.layout;
}

function buildFamilyTreeLayout(
  nodes: readonly TreeLayoutNode[],
  unions: readonly TreeLayoutUnion[],
  focusKey: string,
  merged: ResolvedTreeLayoutOptions,
): BuiltLayout {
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
  routePartnerPaths(context, placedUnions);
  const hints = placeHints(context, placedUnions, cards);
  const capacityOk = assignEdgeLanes(context, placedUnions, hints);

  const bandMap = new Map<number, number>();
  for (const card of cards) {
    if (!bandMap.has(card.generation)) {
      bandMap.set(card.generation, card.generation * context.rowHeight);
    }
  }
  const bands = [...bandMap.entries()].map(([generation, y]) => ({ generation, y })).sort((a, b) => a.y - b.y);

  const bounds = boundsOf(cards, placedUnions, merged, hints);
  return {
    layout: {
      focusKey,
      cards,
      unions: placedUnions,
      hints,
      bands,
      rowHeight: context.rowHeight,
      ...bounds,
    },
    capacityOk,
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
  const descendant = measureDescendantExtent(context, focus);
  const extent = {
    left: Math.max(row.left, ancestorWidth / 2, descendant.left),
    right: Math.max(row.right, ancestorWidth / 2, descendant.right),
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
  const descendant = measureDescendantExtent(context, node);
  const extent = {
    left: Math.max(row.left, descendant.left),
    right: Math.max(row.right, descendant.right),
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

function measureDescendantExtent(context: LayoutContext, node: TreeLayoutNode): Extent {
  const unions = descendantUnionsOf(context, node);
  if (unions.length === 0) {
    return { left: 0, right: 0 };
  }
  const split = splitDescendantChildren(context, node, unions);
  if (split.sharedChildren.length === 0) {
    const width = measureUnionGroup(context, unions, 'descendant');
    return { left: width / 2, right: width / 2 };
  }
  const gap = context.options.columnGap;
  const sharedWidth = measureChildBlock(context, split.sharedChildren);
  const leftCount = split.leftUnions.filter((group) => group.children.length > 0).length;
  const rightCount = split.rightUnions.filter((group) => group.children.length > 0).length;
  const leftWidth = measureChildGroups(context, split.leftUnions);
  const rightWidth = measureChildGroups(context, split.rightUnions);
  return {
    left: sharedWidth / 2 + (leftCount > 0 ? gap + leftWidth : 0),
    right: sharedWidth / 2 + (rightCount > 0 ? gap + rightWidth : 0),
  };
}

function measureChildBlock(context: LayoutContext, children: readonly TreeLayoutNode[]): number {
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

function measureChildGroups(context: LayoutContext, groups: readonly DescendantChildGroup[]): number {
  let width = 0;
  let count = 0;
  for (const group of groups) {
    if (group.children.length === 0) {
      continue;
    }
    if (count > 0) {
      width += context.options.columnGap;
    }
    width += measureChildBlock(context, group.children);
    count += 1;
  }
  return width;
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
  const node = context.nodes.get(key);
  const sides = node ? rowSides(context, node) : undefined;
  if (!node || !sides) {
    return { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
  }
  const cardWidth = context.options.cardWidth;
  const sideGap = context.options.sideGap;
  const extent = (count: number): number =>
    count === 0 ? cardWidth / 2 : Math.max(cardWidth / 2, (count + 0.5) * cardWidth + count * sideGap);
  const left = extent(sides.leftSpouses.length + sides.leftSiblings.length);
  const right = extent(sides.rightSpouses.length + sides.rightSiblings.length);
  const hintSide = lateralHintSide(context, node, sides);
  return {
    left: left + (hintSide === 'left' ? HINT_EXTENT : 0),
    right: right + (hintSide === 'right' ? HINT_EXTENT : 0),
  };
}

function lateralHintSide(context: LayoutContext, node: TreeLayoutNode, sides: RowSides): 'left' | 'right' | null {
  const sideCards = context.sideByDirect.get(node.key) ?? [];
  const contributors = [node, ...sideCards].filter(hasLateralHiddenKind);
  if (contributors.length === 0) {
    return null;
  }
  const leftShown = sides.leftSiblings.length > 0;
  const rightShown = sides.rightSiblings.length > 0;
  if (leftShown || rightShown) {
    return rightShown && !leftShown ? 'right' : 'left';
  }
  if (
    contributors.some((card) => hasHiddenKind(card, 'spouses')) ||
    sides.leftSpouses.length + sides.rightSpouses.length > 0
  ) {
    return nextSideSpouseSide(context, node, sides);
  }
  return directPartnerSide(context, node) === 'left' ? 'right' : 'left';
}

function nextSideSpouseSide(context: LayoutContext, node: TreeLayoutNode, sides: RowSides): 'left' | 'right' {
  const partnerSide = directPartnerSide(context, node);
  if (partnerSide === 'right') {
    return 'left';
  }
  if (partnerSide === 'left') {
    return 'right';
  }
  const spouseCount = sides.leftSpouses.length + sides.rightSpouses.length;
  return spouseCount % 2 === 0 ? 'right' : 'left';
}

/**
 * Splits a direct card's side cards into the left and right stacks.
 *
 * Spouses alternate sides (first right, second left) as long as the direct
 * card has no direct partner in the same row. When it does — an ancestor card
 * beside its co-parent — all side cards move to the side away from that
 * partner, so partner lines never run through a side card.
 *
 * Siblings from several parent families follow the side of the parent union
 * they belong to, so their bus does not cross the other family's block. A
 * sibling shared by several families stays on the first (leftmost) owning
 * side; with a single parent family the old default side is kept.
 */
function rowSides(context: LayoutContext, node: TreeLayoutNode): RowSides {
  const sides = context.sideByDirect.get(node.key) ?? [];
  const siblings = sides.filter((side) => side.sideKind === 'sibling');
  const spouses = sides.filter((side) => side.sideKind === 'spouse');
  const partnerSide = directPartnerSide(context, node);
  const leftSpouses: TreeLayoutNode[] = [];
  const rightSpouses: TreeLayoutNode[] = [];
  if (partnerSide === 'right') {
    leftSpouses.push(...spouses);
  } else if (partnerSide === 'left') {
    rightSpouses.push(...spouses);
  } else {
    spouses.forEach((spouse, index) => (index % 2 === 0 ? rightSpouses : leftSpouses).push(spouse));
  }
  const leftSiblings: TreeLayoutNode[] = [];
  const rightSiblings: TreeLayoutNode[] = [];
  if (partnerSide === 'left') {
    rightSiblings.push(...siblings);
  } else if (partnerSide === 'right' || partnerSide === 'both') {
    leftSiblings.push(...siblings);
  } else if (siblings.length > 0) {
    const parents = parentUnionsOf(context, node);
    if (parents.length <= 1) {
      leftSiblings.push(...siblings);
    } else {
      const widths = parents.map((union) => measureUnion(context, union, 'ancestor'));
      const gap = context.options.columnGap;
      const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, parents.length - 1);
      let cursor = -total / 2;
      const centers = widths.map((width) => {
        const center = cursor + width / 2;
        cursor += width + gap;
        return center;
      });
      for (const sibling of siblings) {
        const ownerCenters = parents.flatMap((union, index) =>
          union.childKeys.includes(sibling.key) ? [centers[index] ?? 0] : [],
        );
        const onLeft = ownerCenters.length === 0 || ownerCenters.some((center) => center <= 0);
        if (onLeft) {
          leftSiblings.push(sibling);
        } else {
          rightSiblings.push(sibling);
        }
      }
    }
  }
  return {
    leftSpouses,
    rightSpouses,
    leftSiblings,
    rightSiblings,
  };
}

/**
 * The side of a direct card that holds its direct partners in the same row.
 * `both` means the card sits between two direct partners; in that case there
 * is no free side and the default alternation is used.
 */
function directPartnerSide(context: LayoutContext, node: TreeLayoutNode): 'left' | 'right' | 'both' | 'none' {
  let left = false;
  let right = false;
  for (const union of context.unions.values()) {
    const index = union.partnerKeys.indexOf(node.key);
    if (index < 0) {
      continue;
    }
    for (const [otherIndex, key] of union.partnerKeys.entries()) {
      if (otherIndex === index) {
        continue;
      }
      const other = context.nodes.get(key);
      if (!other || other.role === 'side') {
        continue;
      }
      if (otherIndex < index) {
        left = true;
      } else {
        right = true;
      }
    }
  }
  if (left && right) {
    return 'both';
  }
  return left ? 'left' : right ? 'right' : 'none';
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
  placeAncestorGroup(context, ancestors, focusCard.x, ancestorWidth);
  placeDescendantGroup(context, focus, focusCard.x);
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
  placeAncestorGroup(context, parents, centerX, parentWidth);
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
  placeDescendantGroup(context, node, centerX);
}

function placeAncestorGroup(
  context: LayoutContext,
  unions: TreeLayoutUnion[],
  centerX: number,
  groupWidth: number,
): void {
  if (unions.length === 0) {
    return;
  }
  let cursor = centerX - groupWidth / 2;
  for (const union of unions) {
    const width = measureUnion(context, union, 'ancestor');
    placeAncestorUnion(context, union, cursor + width / 2);
    cursor += width + context.options.columnGap;
  }
}

function placeDescendantGroup(context: LayoutContext, node: TreeLayoutNode, centerX: number): void {
  const unions = descendantUnionsOf(context, node);
  if (unions.length === 0) {
    return;
  }
  const ordered = orderDescendantUnions(context, unions);
  const split = splitDescendantChildren(context, node, ordered);
  const gap = context.options.columnGap;
  if (split.sharedChildren.length === 0) {
    const groupWidth = measureUnionGroup(context, unions, 'descendant');
    let cursor = centerX - groupWidth / 2;
    for (const union of ordered) {
      const width = measureUnion(context, union, 'descendant');
      placeDescendantUnion(context, union, cursor + width / 2);
      cursor += width + gap;
    }
    return;
  }
  const sharedWidth = measureChildBlock(context, split.sharedChildren);
  let cursor = centerX - sharedWidth / 2;
  for (const child of split.sharedChildren) {
    const extent = measureDescendant(context, child.key);
    placeDescendant(context, child.key, cursor + extent.left);
    cursor += extent.left + extent.right + gap;
  }
  let leftCursor = centerX - sharedWidth / 2 - gap;
  const leftGroups = split.leftUnions.filter((group) => group.children.length > 0);
  for (let index = leftGroups.length - 1; index >= 0; index -= 1) {
    const group = leftGroups[index];
    if (!group) {
      continue;
    }
    const width = measureChildBlock(context, group.children);
    leftCursor -= width;
    placeDescendantChildren(context, group.children, leftCursor + width / 2);
    leftCursor -= gap;
  }
  let rightCursor = centerX + sharedWidth / 2 + gap;
  for (const group of split.rightUnions) {
    if (group.children.length === 0) {
      continue;
    }
    const width = measureChildBlock(context, group.children);
    placeDescendantChildren(context, group.children, rightCursor + width / 2);
    rightCursor += width + gap;
  }
}

function splitDescendantChildren(
  context: LayoutContext,
  node: TreeLayoutNode,
  orderedUnions: readonly TreeLayoutUnion[],
): DescendantChildrenSplit {
  const eligibleByUnion = new Map<TreeLayoutUnion, TreeLayoutNode[]>();
  const occurrences = new Map<string, number>();
  const firstSeen = new Map<string, { unionIndex: number; childIndex: number; key: string }>();
  const nodesByKey = new Map<string, TreeLayoutNode>();
  orderedUnions.forEach((union, unionIndex) => {
    const seenInUnion = new Set<string>();
    const children: TreeLayoutNode[] = [];
    union.childKeys.forEach((key, childIndex) => {
      const child = context.nodes.get(key);
      if (!child || child.role === 'side') {
        return;
      }
      children.push(child);
      nodesByKey.set(child.key, child);
      if (seenInUnion.has(child.key)) {
        return;
      }
      seenInUnion.add(child.key);
      occurrences.set(child.key, (occurrences.get(child.key) ?? 0) + 1);
      if (!firstSeen.has(child.key)) {
        firstSeen.set(child.key, { unionIndex, childIndex, key: child.key });
      }
    });
    eligibleByUnion.set(union, children);
  });
  const sharedEntries = [...occurrences.entries()]
    .filter(([, count]) => count >= 2)
    .flatMap(([key]) => {
      const entry = firstSeen.get(key);
      return entry ? [entry] : [];
    })
    .sort((a, b) => a.unionIndex - b.unionIndex || a.childIndex - b.childIndex || a.key.localeCompare(b.key));
  const sharedKeys = new Set(sharedEntries.map((entry) => entry.key));
  const sharedChildren = sharedEntries.flatMap((entry) => {
    const child = nodesByKey.get(entry.key);
    return child ? [child] : [];
  });
  const leftUnions: DescendantChildGroup[] = [];
  const rightUnions: DescendantChildGroup[] = [];
  for (const union of orderedUnions) {
    const children = (eligibleByUnion.get(union) ?? []).filter((child) => !sharedKeys.has(child.key));
    const group: DescendantChildGroup = { union, children };
    if (unionSideOfNode(context, node, union) === 'left') {
      leftUnions.push(group);
    } else {
      rightUnions.push(group);
    }
  }
  return { sharedChildren, leftUnions, rightUnions };
}

/**
 * Which side of the direct card a descendant union's other partner sits on.
 * Side spouses are assigned to a row stack deterministically before cards are
 * placed, so the measurement and placement passes agree on the split.
 */
function unionSideOfNode(context: LayoutContext, node: TreeLayoutNode, union: TreeLayoutUnion): 'left' | 'right' {
  const sides = rowSides(context, node);
  const leftKeys = new Set(sides.leftSpouses.map((spouse) => spouse.key));
  const rightKeys = new Set(sides.rightSpouses.map((spouse) => spouse.key));
  for (const key of union.partnerKeys) {
    if (key === node.key) {
      continue;
    }
    if (leftKeys.has(key)) {
      return 'left';
    }
    if (rightKeys.has(key)) {
      return 'right';
    }
  }
  const nodeCard = context.cards.get(node.key);
  if (nodeCard) {
    let sum = 0;
    let count = 0;
    for (const key of union.partnerKeys) {
      if (key === node.key) {
        continue;
      }
      const card = context.cards.get(key);
      if (card) {
        sum += card.x;
        count += 1;
      }
    }
    if (count > 0) {
      return sum / count < nodeCard.x ? 'left' : 'right';
    }
  }
  return 'right';
}

/**
 * Orders the child groups of one person by the position of each union's side
 * spouse. The first spouse sits on the right and the second on the left, so
 * the second union's children must be laid out left of the first union's
 * children; otherwise the two child buses would cross on the same bus row.
 */
function orderDescendantUnions(context: LayoutContext, unions: TreeLayoutUnion[]): TreeLayoutUnion[] {
  const position = (union: TreeLayoutUnion): number => {
    let sum = 0;
    let count = 0;
    for (const key of union.partnerKeys) {
      const card = context.cards.get(key);
      const node = context.nodes.get(key);
      if (card && node?.role === 'side') {
        sum += card.x;
        count += 1;
      }
    }
    if (count > 0) {
      return sum / count;
    }
    for (const key of union.partnerKeys) {
      const card = context.cards.get(key);
      if (card) {
        return card.x;
      }
    }
    return 0;
  };
  return [...unions].sort((a, b) => position(a) - position(b) || a.key.localeCompare(b.key));
}

function placeAncestorUnion(context: LayoutContext, union: TreeLayoutUnion, centerX: number): void {
  const partners = union.partnerKeys
    .map((key) => context.nodes.get(key))
    .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
  if (partners.length === 0) {
    return;
  }
  const extents = partners.map((partner) => measureAncestor(context, partner.key));
  const total =
    extents.reduce((sum, extent) => sum + extent.left + extent.right, 0) +
    context.options.coupleGap * (partners.length - 1);
  let cursor = centerX - total / 2;
  partners.forEach((partner, index) => {
    const extent = extents[index] ?? { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
    // The cursor is the left edge of this partner's measured block, so the
    // card center sits `left` inside it. Half-width would push asymmetric
    // side stacks outside their block.
    placeAncestor(context, partner.key, cursor + extent.left);
    cursor += extent.left + extent.right + context.options.coupleGap;
  });
}

function placeDescendantUnion(context: LayoutContext, union: TreeLayoutUnion, centerX: number): void {
  const children = union.childKeys
    .map((key) => context.nodes.get(key))
    .filter((node): node is TreeLayoutNode => node !== undefined && node.role !== 'side');
  placeDescendantChildren(context, children, centerX);
}

function placeDescendantChildren(context: LayoutContext, children: readonly TreeLayoutNode[], centerX: number): void {
  if (children.length === 0) {
    return;
  }
  const extents = children.map((child) => measureDescendant(context, child.key));
  const total =
    extents.reduce((sum, extent) => sum + extent.left + extent.right, 0) +
    context.options.columnGap * (children.length - 1);
  let cursor = centerX - total / 2;
  children.forEach((child, index) => {
    const extent = extents[index] ?? { left: context.options.cardWidth / 2, right: context.options.cardWidth / 2 };
    placeDescendant(context, child.key, cursor + extent.left);
    cursor += extent.left + extent.right + context.options.columnGap;
  });
}

function placeRow(context: LayoutContext, node: TreeLayoutNode, centerX: number): void {
  if (context.cards.has(node.key)) {
    return;
  }
  const y = node.generation * context.rowHeight;
  context.cards.set(node.key, { ...node, x: centerX, y });

  const sides = rowSides(context, node);
  const step = context.options.cardWidth + context.options.sideGap;
  const leftCards = [...sides.leftSpouses, ...sides.leftSiblings];
  leftCards.forEach((side, index) => {
    context.cards.set(side.key, {
      ...side,
      x: centerX - context.options.cardWidth - context.options.sideGap - index * step,
      y,
    });
  });
  const rightCards = [...sides.rightSpouses, ...sides.rightSiblings];
  rightCards.forEach((side, index) => {
    context.cards.set(side.key, {
      ...side,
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

  if (partners.length === 0 && children.length < 2) {
    return undefined;
  }

  const partnerY = partners.length > 0 ? (partners[0]?.y ?? 0) : (children[0]?.y ?? 0) - context.rowHeight;
  // A parentless union has no partner row of its own. Start its virtual bus at
  // the bottom edge of that row so the stem cannot cut through cards that
  // belong to another parent family.
  const virtualAnchorY = partnerY + context.options.cardHeight / 2;
  const parentless = partners.length === 0;
  const anchorX = parentless
    ? children.reduce((sum, card) => sum + card.x, 0) / children.length
    : partners.reduce((sum, card) => sum + card.x, 0) / partners.length;
  const childY = children[0]?.y ?? partnerY + context.rowHeight;
  const busY = parentless ? (virtualAnchorY + childY) / 2 : 0;
  // A parentless union connects siblings horizontally only: its anchor sits on
  // the bus so no stem reaches up into an empty parent row.
  const anchor: TreeLayoutPoint = {
    x: anchorX,
    y: parentless ? busY : (partners[0]?.y ?? 0),
  };

  const placed: PlacedUnion = {
    key: union.key,
    familyId: union.familyId,
    kind: union.kind,
    partnerKeys: union.partnerKeys,
    childKeys: union.childKeys,
    anchor,
  };

  if (partners.length === 2 && partners[0] && partners[1]) {
    placed.partnerPath = [
      { x: partners[0].x + context.options.cardWidth / 2, y: partnerY },
      { x: partners[1].x - context.options.cardWidth / 2, y: partnerY },
    ];
  }

  if (children.length > 0) {
    const lineY = (anchor.y + childY) / 2;
    const left = Math.min(anchor.x, ...children.map((child) => child.x));
    const right = Math.max(anchor.x, ...children.map((child) => child.x));
    placed.childBus = {
      from: { x: anchor.x, y: parentless ? busY : anchor.y },
      busY: parentless ? busY : lineY,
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

interface PartnerRoute {
  union: PlacedUnion;
  left: PlacedCard;
  right: PlacedCard;
  leftPort: number;
  rightPort: number;
}

interface PartnerRouteEndpoint {
  route: PartnerRoute;
  card: PlacedCard;
  side: 'left' | 'right';
  sign: -1 | 1;
  distance: number;
}

interface PartnerLane {
  side: -1 | 1;
  y: number;
}

/**
 * Routes partner lines around cards that sit between the two partners.
 *
 * A straight segment is the default and stays untouched. When another card
 * blocks it, the route leaves through the top or bottom edge of each partner
 * card, runs along a free lane in the row gap, and enters the other card from
 * the same side. Separate edge ports keep the invisible hit areas of nearby
 * unions from overlapping.
 */
function routePartnerPaths(context: LayoutContext, unions: PlacedUnion[]): void {
  const routes: PartnerRoute[] = [];
  for (const union of unions) {
    const path = union.partnerPath;
    if (!path || path.length !== 2) {
      continue;
    }
    const partners = union.partnerKeys
      .map((key) => context.cards.get(key))
      .filter((card): card is PlacedCard => card !== undefined);
    if (partners.length !== 2) {
      continue;
    }
    const [left, right] = [...partners].sort((a, b) => a.x - b.x);
    if (!left || !right || left.y !== right.y) {
      continue;
    }
    const from = path[0];
    const to = path[1];
    if (!from || !to || to.x <= from.x) {
      continue;
    }
    const blocked = [...context.cards.values()].some(
      (card) =>
        card.key !== left.key &&
        card.key !== right.key &&
        card.y === left.y &&
        card.x + context.options.cardWidth / 2 > from.x &&
        card.x - context.options.cardWidth / 2 < to.x,
    );
    if (blocked) {
      routes.push({ union, left, right, leftPort: 0, rightPort: 0 });
    }
  }
  if (routes.length === 0) {
    return;
  }

  assignPartnerPorts(routes, context.options);
  routes.sort(
    (a, b) =>
      a.left.y - b.left.y ||
      Math.abs(a.right.x - a.left.x) - Math.abs(b.right.x - b.left.x) ||
      a.left.x - b.left.x ||
      a.right.x - b.right.x ||
      a.union.key.localeCompare(b.union.key),
  );

  const sideCounts = new Map<number, { above: number; below: number }>();
  const blockedKeys = new Set(routes.map((route) => route.union.key));
  const usedCorridors = initialChildBusCorridors(unions, blockedKeys);
  for (const route of routes) {
    const counts = sideCounts.get(route.left.y) ?? { above: 0, below: 0 };
    // Child unions keep their route above the row so the child stem can drop
    // through a card gap. Other detours balance above and below.
    const side: -1 | 1 = route.union.childBus !== undefined || counts.above <= counts.below ? -1 : 1;
    if (side === -1) {
      counts.above += 1;
    } else {
      counts.below += 1;
    }
    sideCounts.set(route.left.y, counts);
    const lane: PartnerLane = {
      side,
      y: route.left.y + side * (context.options.cardHeight / 2 + context.options.rowGap / 2),
    };
    const edgeY = route.left.y + (lane.side * context.options.cardHeight) / 2;
    route.union.partnerPath = [
      { x: route.leftPort, y: edgeY },
      { x: route.leftPort, y: lane.y },
      { x: route.rightPort, y: lane.y },
      { x: route.rightPort, y: edgeY },
    ];

    const bus = route.union.childBus;
    if (bus) {
      const from = chooseChildBusAnchor(context, route, lane, usedCorridors);
      bus.from = from;
      const dropXs = bus.drops.map((drop) => drop.x);
      bus.left = Math.min(from.x, ...dropXs);
      bus.right = Math.max(from.x, ...dropXs);
      route.union.labelPoint = from;
    } else {
      route.union.labelPoint = {
        x: (route.leftPort + route.rightPort) / 2,
        y: lane.y,
      };
    }
  }
}

/**
 * Reserves gap centres already used by straight partner lines and child buses,
 * so a detoured child bus does not drop through a straight connector.
 */
function initialChildBusCorridors(
  unions: PlacedUnion[],
  blockedUnionKeys: ReadonlySet<string>,
): Map<number, Set<number>> {
  const corridors = new Map<number, Set<number>>();
  for (const union of unions) {
    const path = union.partnerPath;
    if (!path || path.length !== 2 || blockedUnionKeys.has(union.key)) {
      continue;
    }
    const first = path[0];
    const second = path[1];
    if (!first || !second) {
      continue;
    }
    const rowY = first.y;
    const used = corridors.get(rowY) ?? new Set<number>();
    used.add((first.x + second.x) / 2);
    corridors.set(rowY, used);
  }
  return corridors;
}

function assignPartnerPorts(routes: PartnerRoute[], options: ResolvedTreeLayoutOptions): void {
  const endpoints = new Map<string, PartnerRouteEndpoint[]>();
  const add = (
    route: PartnerRoute,
    card: PlacedCard,
    other: PlacedCard,
    side: 'left' | 'right',
    sign: -1 | 1,
  ): void => {
    const key = `${card.key}:${sign}`;
    const list = endpoints.get(key) ?? [];
    list.push({ route, card, side, sign, distance: Math.abs(other.x - card.x) });
    endpoints.set(key, list);
  };
  for (const route of routes) {
    add(route, route.left, route.right, 'left', 1);
    add(route, route.right, route.left, 'right', -1);
  }

  for (const list of endpoints.values()) {
    list.sort((a, b) => a.distance - b.distance || a.route.union.key.localeCompare(b.route.union.key));
    const minOffset = 12;
    const maxOffset = options.cardWidth / 2 - 12;
    const count = list.length;
    const step = count <= 1 ? 0 : Math.min(16, (maxOffset - minOffset) / (count - 1));
    const start = count <= 1 ? 24 : Math.min(24, maxOffset - step * (count - 1));
    list.forEach((endpoint, index) => {
      const offset = start + index * step;
      const x = endpoint.card.x + endpoint.sign * (options.cardWidth / 2 - offset);
      if (endpoint.side === 'left') {
        endpoint.route.leftPort = x;
      } else {
        endpoint.route.rightPort = x;
      }
    });
  }
}

/**
 * Places a child bus junction on the partner route above a gap between cards.
 * The stem can then descend without crossing a card, and the junction stays
 * visually connected to the detoured partner line.
 */
function chooseChildBusAnchor(
  context: LayoutContext,
  route: PartnerRoute,
  lane: PartnerLane,
  usedCorridors: Map<number, Set<number>>,
): TreeLayoutPoint {
  const cards = [...context.cards.values()].filter((card) => card.y === route.left.y).sort((a, b) => a.x - b.x);
  const spanLeft = Math.min(route.leftPort, route.rightPort);
  const spanRight = Math.max(route.leftPort, route.rightPort);
  const gaps: Array<{ center: number }> = [];
  for (let index = 0; index < cards.length - 1; index += 1) {
    const first = cards[index];
    const second = cards[index + 1];
    if (!first || !second) {
      continue;
    }
    const left = first.x + context.options.cardWidth / 2;
    const right = second.x - context.options.cardWidth / 2;
    const center = (left + right) / 2;
    if (right > left && center >= spanLeft && center <= spanRight) {
      gaps.push({ center });
    }
  }

  const dropXs = route.union.childBus?.drops.map((drop) => drop.x) ?? [];
  const target =
    dropXs.length > 0 ? dropXs.reduce((sum, x) => sum + x, 0) / dropXs.length : (route.left.x + route.right.x) / 2;
  gaps.sort((a, b) => Math.abs(a.center - target) - Math.abs(b.center - target) || a.center - b.center);

  const used = usedCorridors.get(route.left.y) ?? new Set<number>();
  usedCorridors.set(route.left.y, used);
  const gap = gaps.find((entry) => !used.has(entry.center)) ?? gaps[0];
  if (gap) {
    used.add(gap.center);
    return { x: gap.center, y: lane.y };
  }
  return { x: target, y: lane.y };
}

interface HintCorridor {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface VerticalEdgePorts {
  top: Set<number>;
  bottom: Set<number>;
}

interface SharedChildPair {
  left: PlacedCard;
  right: PlacedCard;
}

function buildHint(
  direction: TreeLayoutHintDirection,
  cardKeys: readonly string[],
  fromX: number,
  fromY: number,
): PlacedHint {
  const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
  const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  const lineEnd: TreeLayoutPoint = {
    x: fromX + dx * HINT_SHAFT,
    y: fromY + dy * HINT_SHAFT,
  };
  const tip: TreeLayoutPoint = {
    x: fromX + dx * HINT_REACH,
    y: fromY + dy * HINT_REACH,
  };
  const head: readonly [TreeLayoutPoint, TreeLayoutPoint, TreeLayoutPoint] =
    dx !== 0
      ? [
          tip,
          { x: lineEnd.x, y: lineEnd.y - HINT_HEAD_HALF_WIDTH },
          { x: lineEnd.x, y: lineEnd.y + HINT_HEAD_HALF_WIDTH },
        ]
      : [
          tip,
          { x: lineEnd.x - HINT_HEAD_HALF_WIDTH, y: lineEnd.y },
          { x: lineEnd.x + HINT_HEAD_HALF_WIDTH, y: lineEnd.y },
        ];
  const sortedKeys = [...cardKeys].sort((a, b) => a.localeCompare(b));
  return {
    key: `${direction}:${sortedKeys.join('+')}`,
    direction,
    cardKeys: sortedKeys,
    from: { x: fromX, y: fromY },
    lineEnd,
    head,
  };
}

function occupiedEdgePorts(
  context: LayoutContext,
  unions: readonly PlacedUnion[],
  cards: readonly PlacedCard[],
): Map<string, VerticalEdgePorts> {
  const ports = new Map<string, VerticalEdgePorts>();
  const { cardWidth, cardHeight } = context.options;
  const ensure = (key: string): VerticalEdgePorts => {
    const existing = ports.get(key);
    if (existing) {
      return existing;
    }
    const created: VerticalEdgePorts = { top: new Set<number>(), bottom: new Set<number>() };
    ports.set(key, created);
    return created;
  };
  const addPort = (card: PlacedCard, x: number, edge: 'top' | 'bottom'): void => {
    ensure(card.key)[edge].add(x);
  };
  const edgePortsAt = (x: number, y: number): void => {
    for (const card of cards) {
      if (x < card.x - cardWidth / 2 - 1e-6 || x > card.x + cardWidth / 2 + 1e-6) {
        continue;
      }
      if (Math.abs(y - (card.y - cardHeight / 2)) < 1e-6) {
        addPort(card, x, 'top');
      } else if (Math.abs(y - (card.y + cardHeight / 2)) < 1e-6) {
        addPort(card, x, 'bottom');
      }
    }
  };
  const crossingPorts = (x: number, y1: number, y2: number): void => {
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    if (bottom - top < 1e-6) {
      return;
    }
    for (const card of cards) {
      if (x < card.x - cardWidth / 2 - 1e-6 || x > card.x + cardWidth / 2 + 1e-6) {
        continue;
      }
      const cardTop = card.y - cardHeight / 2;
      const cardBottom = card.y + cardHeight / 2;
      if (bottom > cardTop + 1e-6 && top < cardTop - 1e-6) {
        addPort(card, x, 'top');
      }
      if (bottom > cardBottom + 1e-6 && top < cardBottom - 1e-6) {
        addPort(card, x, 'bottom');
      }
    }
  };

  for (const union of unions) {
    const bus = union.childBus;
    if (bus) {
      for (const drop of bus.drops) {
        edgePortsAt(drop.x, drop.y);
      }
      crossingPorts(bus.from.x, bus.from.y, bus.busY);
    }
    const path = union.partnerPath;
    if (path && path.length === 4) {
      const first = path[0];
      const second = path[1];
      const third = path[2];
      const fourth = path[3];
      if (first && second && third && fourth) {
        edgePortsAt(first.x, first.y);
        edgePortsAt(fourth.x, fourth.y);
        crossingPorts(first.x, first.y, second.y);
        crossingPorts(fourth.x, fourth.y, third.y);
      }
    }
  }
  return ports;
}

function chooseVerticalPortX(
  card: PlacedCard,
  edge: 'top' | 'bottom',
  occupied: VerticalEdgePorts | undefined,
  options: ResolvedTreeLayoutOptions,
): number {
  const existing = [...(edge === 'top' ? (occupied?.top ?? []) : (occupied?.bottom ?? []))];
  const leftLimit = card.x - options.cardWidth / 2 + HINT_CORNER_MARGIN;
  const rightLimit = card.x + options.cardWidth / 2 - HINT_CORNER_MARGIN;
  let bestX = card.x;
  let bestClearance = -Infinity;
  for (const offset of HINT_PORT_OFFSETS) {
    const x = card.x + offset;
    if (x < leftLimit - 1e-6 || x > rightLimit + 1e-6) {
      continue;
    }
    const clearance =
      existing.length === 0 ? Infinity : Math.min(...existing.map((existingX) => Math.abs(existingX - x)));
    if (clearance >= HINT_PORT_GAP - 1e-6) {
      return x;
    }
    if (clearance > bestClearance) {
      bestClearance = clearance;
      bestX = x;
    }
  }
  return bestX;
}

function sharedChildPairs(
  context: LayoutContext,
  unions: readonly PlacedUnion[],
  cards: readonly PlacedCard[],
): SharedChildPair[] {
  const cardByKey = new Map(cards.map((card) => [card.key, card]));
  const { cardWidth } = context.options;
  const pairs = new Map<string, SharedChildPair>();
  for (const union of unions) {
    if (union.partnerKeys.length !== 2) {
      continue;
    }
    const firstKey = union.partnerKeys[0];
    const secondKey = union.partnerKeys[1];
    const first = firstKey === undefined ? undefined : cardByKey.get(firstKey);
    const second = secondKey === undefined ? undefined : cardByKey.get(secondKey);
    if (!first || !second || first.y !== second.y) {
      continue;
    }
    const [left, right] = first.x <= second.x ? [first, second] : [second, first];
    if (!hasHiddenKind(left, 'children') || !hasHiddenKind(right, 'children')) {
      continue;
    }
    const gapStart = left.x + cardWidth / 2;
    const gapEnd = right.x - cardWidth / 2;
    if (gapEnd <= gapStart) {
      continue;
    }
    const blocked = cards.some(
      (card) =>
        card.key !== left.key &&
        card.key !== right.key &&
        card.y === left.y &&
        card.x + cardWidth / 2 > gapStart &&
        card.x - cardWidth / 2 < gapEnd,
    );
    if (blocked) {
      continue;
    }
    // A shared arrow would sit on a visible child-bus stem leaving the same
    // midpoint. Keep separate arrows on the two cards instead.
    const midX = (left.x + right.x) / 2;
    const corridorTop = left.y + context.options.cardHeight / 2;
    const corridorBottom = corridorTop + HINT_EXTENT;
    const busBlocksMidpoint = unions.some((union) => {
      const bus = union.childBus;
      if (!bus) {
        return false;
      }
      const stemTop = Math.min(bus.from.y, bus.busY);
      const stemBottom = Math.max(bus.from.y, bus.busY);
      return (
        Math.abs(bus.from.x - midX) < HINT_HEAD_HALF_WIDTH + HINT_CLEARANCE &&
        stemBottom > corridorTop &&
        stemTop < corridorBottom
      );
    });
    if (busBlocksMidpoint) {
      continue;
    }
    const pairKey = `${left.key}\u0000${right.key}`;
    if (!pairs.has(pairKey)) {
      pairs.set(pairKey, { left, right });
    }
  }
  return [...pairs.values()].sort(
    (a, b) => a.left.key.localeCompare(b.left.key) || a.right.key.localeCompare(b.right.key),
  );
}

function placeHints(
  context: LayoutContext,
  unions: readonly PlacedUnion[],
  cards: readonly PlacedCard[],
): PlacedHint[] {
  const hints = new Map<string, PlacedHint>();
  const addHint = (hint: PlacedHint): void => {
    if (!hints.has(hint.key)) {
      hints.set(hint.key, hint);
    }
  };
  const cardByKey = new Map(cards.map((card) => [card.key, card]));
  const occupied = occupiedEdgePorts(context, unions, cards);
  const { cardWidth, cardHeight } = context.options;

  const sharedCards = new Set<string>();
  const pairs = sharedChildPairs(context, unions, cards);
  for (const pair of pairs) {
    if (sharedCards.has(pair.left.key) || sharedCards.has(pair.right.key)) {
      continue;
    }
    sharedCards.add(pair.left.key);
    sharedCards.add(pair.right.key);
    addHint(
      buildHint(
        'down',
        [pair.left.key, pair.right.key],
        (pair.left.x + pair.right.x) / 2,
        pair.left.y + cardHeight / 2,
      ),
    );
  }

  for (const card of cards) {
    if (hasHiddenKind(card, 'parents')) {
      const x = chooseVerticalPortX(card, 'top', occupied.get(card.key), context.options);
      addHint(buildHint('up', [card.key], x, card.y - cardHeight / 2));
    }
    if (hasHiddenKind(card, 'children') && !sharedCards.has(card.key)) {
      const x = chooseVerticalPortX(card, 'bottom', occupied.get(card.key), context.options);
      addHint(buildHint('down', [card.key], x, card.y + cardHeight / 2));
    }
  }

  const anchors = [...context.nodes.values()]
    .filter((node) => node.role !== 'side' && cardByKey.has(node.key))
    .sort((a, b) => a.key.localeCompare(b.key));
  for (const anchor of anchors) {
    const anchorCard = cardByKey.get(anchor.key);
    if (!anchorCard) {
      continue;
    }
    const sideCards = context.sideByDirect.get(anchor.key) ?? [];
    const contributors = [anchor, ...sideCards].filter(hasLateralHiddenKind);
    if (contributors.length === 0) {
      continue;
    }
    const sides = rowSides(context, anchor);
    const side = lateralHintSide(context, anchor, sides);
    if (side === null) {
      continue;
    }
    const cardsOnSide =
      side === 'left' ? [...sides.leftSpouses, ...sides.leftSiblings] : [...sides.rightSpouses, ...sides.rightSiblings];
    const outerNode = cardsOnSide[cardsOnSide.length - 1] ?? anchor;
    const outerCard = cardByKey.get(outerNode.key) ?? anchorCard;
    const fromX = side === 'left' ? outerCard.x - cardWidth / 2 : outerCard.x + cardWidth / 2;
    addHint(
      buildHint(
        side,
        contributors.map((card) => card.key),
        fromX,
        outerCard.y,
      ),
    );
  }

  return [...hints.values()].sort(
    (a, b) => HINT_DIRECTION_ORDER[a.direction] - HINT_DIRECTION_ORDER[b.direction] || a.key.localeCompare(b.key),
  );
}

function hintCorridors(hints: readonly PlacedHint[]): HintCorridor[] {
  const corridors: HintCorridor[] = [];
  for (const hint of hints) {
    if (hint.direction !== 'up' && hint.direction !== 'down') {
      continue;
    }
    corridors.push({
      left: hint.from.x - HINT_CLEARANCE,
      right: hint.from.x + HINT_CLEARANCE,
      top: hint.direction === 'up' ? hint.from.y - HINT_REACH - HINT_CLEARANCE : hint.from.y,
      bottom: hint.direction === 'up' ? hint.from.y : hint.from.y + HINT_REACH + HINT_CLEARANCE,
    });
  }
  return corridors;
}

function corridorConflicts(segment: EdgeSegment, y: number, corridors: readonly HintCorridor[]): boolean {
  return corridors.some(
    (corridor) =>
      y >= corridor.top && y <= corridor.bottom && segment.left <= corridor.right && segment.right >= corridor.left,
  );
}

const EDGE_CLEARANCE = 12;
const EDGE_MARGIN = EDGE_CLEARANCE;

interface EdgeVertical {
  x: number;
  top: number;
  bottom: number;
  /** Child card a bus drop ends at; shared drops merge into one trunk. */
  childKey?: string;
  /** All child cards served by a bus stem, for shared stem/drop trunk checks. */
  childKeys?: readonly string[];
  /** Parent cards a bus stem leaves from; unions sharing a source share a trunk. */
  sourceKey?: string;
}

interface EdgeSegment {
  union: PlacedUnion;
  kind: 'partner' | 'bus';
  gapBottom: number;
  gapTop: number;
  left: number;
  right: number;
  preferredEdge: 'bottom' | 'top';
  apply(y: number): void;
  verticalAt(y: number): EdgeVertical[];
}

/**
 * One horizontal edge segment per partner lane or child bus. Both kinds share
 * the same row gap and must be assigned distinct vertical tracks.
 */
function edgeSegments(unions: PlacedUnion[], options: ResolvedTreeLayoutOptions): EdgeSegment[] {
  const segments: EdgeSegment[] = [];
  for (const union of unions) {
    const path = union.partnerPath;
    if (path && path.length === 4) {
      const edge = path[0];
      const lane = path[1];
      const opposite = path[2];
      if (edge && lane && opposite) {
        const above = lane.y < edge.y;
        const rowY = above ? edge.y + options.cardHeight / 2 : edge.y - options.cardHeight / 2;
        const gapBottom = above ? rowY - options.cardHeight / 2 - options.rowGap : rowY + options.cardHeight / 2;
        const gapTop = gapBottom + options.rowGap;
        segments.push({
          union,
          kind: 'partner',
          gapBottom,
          gapTop,
          left: Math.min(lane.x, opposite.x),
          right: Math.max(lane.x, opposite.x),
          preferredEdge: above ? 'top' : 'bottom',
          apply: (y) => {
            lane.y = y;
            opposite.y = y;
            if (union.childBus) {
              union.childBus.from.y = y;
              if (union.labelPoint) {
                union.labelPoint = { x: union.labelPoint.x, y };
              }
            } else if (union.labelPoint) {
              union.labelPoint = { x: union.labelPoint.x, y };
            }
          },
          verticalAt: (y) => [
            { x: edge.x, top: Math.min(edge.y, y), bottom: Math.max(edge.y, y) },
            { x: path[3]?.x ?? edge.x, top: Math.min(edge.y, y), bottom: Math.max(edge.y, y) },
          ],
        });
      }
    }

    const bus = union.childBus;
    const drop = bus?.drops[0];
    if (bus && drop) {
      const gapTop = drop.y;
      const gapBottom = gapTop - options.rowGap;
      const sourceKey = union.partnerKeys.length > 0 ? [...union.partnerKeys].sort().join('\u0000') : undefined;
      segments.push({
        union,
        kind: 'bus',
        gapBottom,
        gapTop,
        left: bus.left,
        right: bus.right,
        preferredEdge: 'bottom',
        apply: (y) => {
          bus.busY = y;
          if (union.partnerKeys.length === 0) {
            bus.from.y = y;
            union.anchor.y = y;
          }
        },
        verticalAt: (y) => [
          {
            x: bus.from.x,
            top: gapBottom,
            bottom: Math.max(gapBottom, y),
            childKeys: bus.drops.map((entry) => entry.childKey),
            ...(sourceKey === undefined ? {} : { sourceKey }),
          },
          ...bus.drops.map((entry) => ({
            x: entry.x,
            top: Math.min(y, entry.y),
            bottom: Math.max(y, entry.y),
            childKey: entry.childKey,
          })),
        ],
      });
    }
  }
  return segments;
}

function maxEdgeLaneDemand(unions: PlacedUnion[], options: ResolvedTreeLayoutOptions): number {
  const groups = new Map<string, Array<{ left: number; right: number }>>();
  for (const segment of edgeSegments(unions, options)) {
    const key = `${segment.gapBottom}:${segment.gapTop}`;
    const list = groups.get(key) ?? [];
    list.push({ left: segment.left, right: segment.right });
    groups.set(key, list);
  }

  let maximum = 0;
  for (const intervals of groups.values()) {
    const events: Array<{ x: number; delta: number }> = [];
    for (const interval of intervals) {
      events.push({ x: interval.left, delta: 1 });
      events.push({ x: interval.right + EDGE_CLEARANCE, delta: -1 });
    }
    events.sort((a, b) => a.x - b.x || a.delta - b.delta);
    let count = 0;
    for (const event of events) {
      count += event.delta;
      maximum = Math.max(maximum, count);
    }
  }
  return maximum;
}

function edgeConflict(first: EdgeSegment, second: EdgeSegment): boolean {
  return first.left < second.right + EDGE_CLEARANCE && first.right + EDGE_CLEARANCE > second.left;
}

function sharedChildBuses(first: EdgeSegment, second: EdgeSegment): boolean {
  if (first.kind !== 'bus' || second.kind !== 'bus') {
    return false;
  }
  const firstDrops = first.union.childBus?.drops ?? [];
  const secondDrops = second.union.childBus?.drops ?? [];
  const secondChildren = new Set(secondDrops.map((drop) => drop.childKey));
  const sharedChildren = new Set(
    firstDrops.flatMap((drop) => (secondChildren.has(drop.childKey) ? [drop.childKey] : [])),
  );
  if (sharedChildren.size === 0) {
    return false;
  }
  // Shared-child unions may only merge lanes over the part of their span that
  // belongs to both of them. If the overlap reaches an exclusive child's drop,
  // the buses must stay on separate lanes so the line does not attach that
  // child to both unions.
  const left = Math.max(first.left, second.left);
  const right = Math.min(first.right, second.right);
  if (right < left) {
    return false;
  }
  return ![...firstDrops, ...secondDrops].some(
    (drop) => !sharedChildren.has(drop.childKey) && drop.x >= left - EDGE_CLEARANCE && drop.x <= right + EDGE_CLEARANCE,
  );
}

function edgeOverlap(first: EdgeSegment, second: EdgeSegment): number {
  return Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left));
}

interface EdgeAssignment {
  segment: EdgeSegment;
  y: number;
}

function sharesChildDrop(segment: EdgeSegment, childKey: string | undefined): boolean {
  if (childKey === undefined || segment.kind !== 'bus') {
    return false;
  }
  return segment.union.childBus?.drops.some((drop) => drop.childKey === childKey) ?? false;
}

function sharesBusSource(segment: EdgeSegment, sourceKey: string | undefined): boolean {
  if (sourceKey === undefined || segment.kind !== 'bus' || segment.union.partnerKeys.length === 0) {
    return false;
  }
  return [...segment.union.partnerKeys].sort().join('\u0000') === sourceKey;
}

function edgeCrosses(segment: EdgeSegment, y: number, other: EdgeSegment, otherY: number): boolean {
  if (segment.union === other.union) {
    return false;
  }
  for (const vertical of other.verticalAt(otherY)) {
    if (
      vertical.x > segment.left &&
      vertical.x < segment.right &&
      y > vertical.top &&
      y < vertical.bottom &&
      !sharesChildDrop(segment, vertical.childKey) &&
      !sharesBusSource(segment, vertical.sourceKey)
    ) {
      return true;
    }
  }
  for (const vertical of segment.verticalAt(y)) {
    if (
      vertical.x > other.left &&
      vertical.x < other.right &&
      otherY > vertical.top &&
      otherY < vertical.bottom &&
      !sharesChildDrop(other, vertical.childKey) &&
      !sharesBusSource(other, vertical.sourceKey)
    ) {
      return true;
    }
  }
  return false;
}

function verticalsConflict(first: EdgeVertical, second: EdgeVertical): boolean {
  if (first.childKey !== undefined && first.childKey === second.childKey) {
    return false;
  }
  if (first.sourceKey !== undefined && first.sourceKey === second.sourceKey) {
    return false;
  }
  if (
    (first.sourceKey !== undefined &&
      second.childKey !== undefined &&
      first.childKeys?.includes(second.childKey) === true) ||
    (second.sourceKey !== undefined &&
      first.childKey !== undefined &&
      second.childKeys?.includes(first.childKey) === true)
  ) {
    return false;
  }
  return (
    Math.abs(first.x - second.x) < EDGE_CLEARANCE &&
    Math.max(first.top, second.top) < Math.min(first.bottom, second.bottom)
  );
}

function edgeConflicts(segment: EdgeSegment, y: number, assigned: readonly EdgeAssignment[]): boolean {
  const verticals = segment.verticalAt(y);
  return assigned.some((other) => {
    if (other.y === y && edgeConflict(segment, other.segment) && !sharedChildBuses(segment, other.segment)) {
      return true;
    }
    if (edgeCrosses(segment, y, other.segment, other.y)) {
      return true;
    }
    const otherVerticals = other.segment.verticalAt(other.y);
    return verticals.some((first) => otherVerticals.some((second) => verticalsConflict(first, second)));
  });
}

function edgeConflictScore(segment: EdgeSegment, y: number, assigned: readonly EdgeAssignment[]): number {
  const verticals = segment.verticalAt(y);
  let score = 0;
  for (const other of assigned) {
    if (other.y === y && edgeConflict(segment, other.segment) && !sharedChildBuses(segment, other.segment)) {
      score += edgeOverlap(segment, other.segment) + 1;
    }
    if (edgeCrosses(segment, y, other.segment, other.y)) {
      score += 1;
    }
    const otherVerticals = other.segment.verticalAt(other.y);
    for (const first of verticals) {
      for (const second of otherVerticals) {
        if (verticalsConflict(first, second)) {
          score += 1;
        }
      }
    }
  }
  return score;
}

function preferredSlots(segment: EdgeSegment, slots: readonly number[]): number[] {
  return segment.preferredEdge === 'bottom' ? [...slots] : [...slots].reverse();
}

function greedyAssign(
  order: readonly EdgeSegment[],
  slots: readonly number[],
  corridors: readonly HintCorridor[],
): EdgeAssignment[] | null {
  const assigned: EdgeAssignment[] = [];
  for (const segment of order) {
    const chosen = preferredSlots(segment, slots).find(
      (y) => !corridorConflicts(segment, y, corridors) && !edgeConflicts(segment, y, assigned),
    );
    if (chosen === undefined) {
      return null;
    }
    assigned.push({ segment, y: chosen });
  }
  return assigned;
}

function fallbackAssign(
  order: readonly EdgeSegment[],
  slots: readonly number[],
  corridors: readonly HintCorridor[],
): EdgeAssignment[] {
  const assigned: EdgeAssignment[] = [];
  for (const segment of order) {
    const options = preferredSlots(segment, slots);
    let chosen = options[0] ?? 0;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const y of options) {
      const score = edgeConflictScore(segment, y, assigned) + (corridorConflicts(segment, y, corridors) ? 1000 : 0);
      if (score < bestScore) {
        bestScore = score;
        chosen = y;
      }
    }
    assigned.push({ segment, y: chosen });
  }
  return assigned;
}

function busAnchorX(segment: EdgeSegment): number {
  return segment.union.childBus?.from.x ?? segment.left;
}

function groupOrders(group: { segments: EdgeSegment[] }): EdgeSegment[][] {
  const byLeft = (a: EdgeSegment, b: EdgeSegment): number =>
    a.left - b.left || a.right - b.right || a.union.key.localeCompare(b.union.key);
  const partners = group.segments.filter((segment) => segment.kind === 'partner').sort(byLeft);
  const buses = group.segments.filter((segment) => segment.kind === 'bus');
  const busOrders = [
    [...buses].sort(byLeft),
    [...buses].sort((a, b) => -byLeft(a, b)),
    [...buses].sort((a, b) => busAnchorX(a) - busAnchorX(b) || byLeft(a, b)),
    [...buses].sort((a, b) => busAnchorX(b) - busAnchorX(a) || byLeft(a, b)),
    [...buses].sort((a, b) => a.right - b.right || byLeft(a, b)),
    [...buses].sort((a, b) => b.right - a.right || byLeft(a, b)),
  ];
  const orders = busOrders.map((order) => [...partners, ...order]);
  for (const order of busOrders.slice(0, 2)) {
    orders.push([...[...partners].reverse(), ...order]);
  }
  orders.push(
    [...group.segments].sort(byLeft),
    [...group.segments].sort((a, b) => -byLeft(a, b)),
  );
  return orders;
}

function backtrackingAssign(
  group: { segments: EdgeSegment[] },
  slots: readonly number[],
  corridors: readonly HintCorridor[],
): EdgeAssignment[] | null {
  if (group.segments.length > 12) {
    return null;
  }
  let budget = 5000;
  const search = (remaining: EdgeSegment[], assigned: EdgeAssignment[]): EdgeAssignment[] | null => {
    if (remaining.length === 0) {
      return [...assigned];
    }
    if (budget <= 0) {
      return null;
    }
    budget -= 1;

    let selectedIndex = -1;
    let selectedOptions: number[] | null = null;
    for (let index = 0; index < remaining.length; index += 1) {
      const segment = remaining[index];
      if (!segment) {
        continue;
      }
      const options = preferredSlots(segment, slots).filter(
        (y) => !corridorConflicts(segment, y, corridors) && !edgeConflicts(segment, y, assigned),
      );
      if (options.length === 0) {
        return null;
      }
      if (selectedOptions === null || options.length < selectedOptions.length) {
        selectedIndex = index;
        selectedOptions = options;
      }
    }
    if (selectedIndex < 0 || selectedOptions === null) {
      return null;
    }
    const segment = remaining[selectedIndex];
    if (!segment) {
      return null;
    }
    const rest = [...remaining.slice(0, selectedIndex), ...remaining.slice(selectedIndex + 1)];
    for (const y of selectedOptions) {
      assigned.push({ segment, y });
      const result = search(rest, assigned);
      if (result) {
        return result;
      }
      assigned.pop();
    }
    return null;
  };
  return search([...group.segments], []);
}

/**
 * Assigns all horizontal edge segments in one row gap to distinct vertical
 * tracks. Partner lanes get the first choice; child buses take the remaining
 * tracks. Returns false when the gap is too small, so the caller can retry
 * with a larger dynamic rowGap.
 */
function assignEdgeLanes(context: LayoutContext, unions: PlacedUnion[], hints: readonly PlacedHint[]): boolean {
  const corridors = hintCorridors(hints);
  const groups = new Map<string, { bottom: number; top: number; segments: EdgeSegment[] }>();
  for (const segment of edgeSegments(unions, context.options)) {
    const key = `${segment.gapBottom}:${segment.gapTop}`;
    const group = groups.get(key);
    if (group) {
      group.segments.push(segment);
    } else {
      groups.set(key, { bottom: segment.gapBottom, top: segment.gapTop, segments: [segment] });
    }
  }

  let capacityOk = true;
  for (const group of groups.values()) {
    const preferredTop = group.segments.filter((segment) => segment.preferredEdge === 'top').length;
    const anchorAtTop = preferredTop > group.segments.length - preferredTop;
    const slots: number[] = [];
    if (anchorAtTop) {
      for (let y = group.top - EDGE_MARGIN; y >= group.bottom + EDGE_MARGIN - 1e-6; y -= EDGE_CLEARANCE) {
        slots.push(y);
      }
      slots.sort((a, b) => a - b);
    } else {
      for (let y = group.bottom + EDGE_MARGIN; y <= group.top - EDGE_MARGIN + 1e-6; y += EDGE_CLEARANCE) {
        slots.push(y);
      }
    }
    if (slots.length === 0) {
      capacityOk = false;
      for (const segment of group.segments) {
        segment.apply((group.bottom + group.top) / 2);
      }
      continue;
    }

    let assignment: EdgeAssignment[] | null = null;
    for (const order of groupOrders(group)) {
      assignment = greedyAssign(order, slots, corridors);
      if (assignment) {
        break;
      }
    }
    if (!assignment) {
      assignment = backtrackingAssign(group, slots, corridors);
    }
    if (!assignment) {
      capacityOk = false;
      assignment = fallbackAssign(
        [...group.segments].sort((a, b) => a.left - b.left),
        slots,
        corridors,
      );
    }
    for (const { segment, y } of assignment) {
      segment.apply(y);
    }
  }
  return capacityOk;
}

function boundsOf(
  cards: PlacedCard[],
  unions: PlacedUnion[],
  options: ResolvedTreeLayoutOptions,
  hints: readonly PlacedHint[],
): { width: number; height: number; minX: number; minY: number } {
  if (cards.length === 0) {
    return { width: 0, height: 0, minX: 0, minY: 0 };
  }
  let minX = Math.min(...cards.map((card) => card.x)) - options.cardWidth / 2;
  let maxX = Math.max(...cards.map((card) => card.x)) + options.cardWidth / 2;
  let minY = Math.min(...cards.map((card) => card.y)) - options.cardHeight / 2;
  let maxY = Math.max(...cards.map((card) => card.y)) + options.cardHeight / 2;
  for (const union of unions) {
    minX = Math.min(minX, union.anchor.x);
    maxX = Math.max(maxX, union.anchor.x);
    minY = Math.min(minY, union.anchor.y);
    maxY = Math.max(maxY, union.anchor.y);
    if (union.partnerPath) {
      for (const point of union.partnerPath) {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      }
    }
    if (union.labelPoint) {
      minX = Math.min(minX, union.labelPoint.x);
      maxX = Math.max(maxX, union.labelPoint.x);
      minY = Math.min(minY, union.labelPoint.y);
      maxY = Math.max(maxY, union.labelPoint.y);
    }
    if (union.childBus) {
      minX = Math.min(minX, union.childBus.from.x, union.childBus.left);
      maxX = Math.max(maxX, union.childBus.from.x, union.childBus.right);
      minY = Math.min(minY, union.childBus.from.y, union.childBus.busY);
      maxY = Math.max(maxY, union.childBus.from.y, union.childBus.busY);
      for (const drop of union.childBus.drops) {
        minX = Math.min(minX, drop.x);
        maxX = Math.max(maxX, drop.x);
        minY = Math.min(minY, drop.y);
        maxY = Math.max(maxY, drop.y);
      }
    }
  }
  for (const hint of hints) {
    for (const point of [hint.from, hint.lineEnd, ...hint.head]) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  }
  return { width: maxX - minX, height: maxY - minY, minX, minY };
}
