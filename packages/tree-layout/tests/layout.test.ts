import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TREE_LAYOUT_OPTIONS,
  layoutFamilyTree,
  type PlacedCard,
  type TreeLayoutNode,
  type TreeLayoutPoint,
  type TreeLayoutResult,
  type TreeLayoutUnion,
} from '../src';

const CARD_WIDTH = 180;
const CARD_HEIGHT = 80;

function node(
  overrides: Partial<TreeLayoutNode> & Pick<TreeLayoutNode, 'key' | 'personId' | 'role' | 'generation'>,
): TreeLayoutNode {
  return {
    side: null,
    parentUnionKeys: [],
    partnerUnionKeys: [],
    ...overrides,
  };
}

function union(
  overrides: Partial<TreeLayoutUnion> & Pick<TreeLayoutUnion, 'key' | 'familyId' | 'kind'>,
): TreeLayoutUnion {
  return {
    partnerKeys: [],
    childKeys: [],
    ...overrides,
  };
}

interface CardRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function card(layout: TreeLayoutResult, key: string): PlacedCard {
  const found = layout.cards.find((entry) => entry.key === key);
  if (!found) {
    throw new Error(`card ${key} was not placed`);
  }
  return found;
}

function rect(placed: PlacedCard): CardRect {
  return {
    left: placed.x - CARD_WIDTH / 2,
    right: placed.x + CARD_WIDTH / 2,
    top: placed.y - CARD_HEIGHT / 2,
    bottom: placed.y + CARD_HEIGHT / 2,
  };
}

function overlaps(a: CardRect, b: CardRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function expectNoCardOverlaps(layout: TreeLayoutResult): void {
  for (let i = 0; i < layout.cards.length; i += 1) {
    for (let j = i + 1; j < layout.cards.length; j += 1) {
      const first = layout.cards[i];
      const second = layout.cards[j];
      if (first && second) {
        expect(overlaps(rect(first), rect(second)), `${first.key} overlaps ${second.key}`).toBe(false);
      }
    }
  }
}

function spouseFamilyLayout(rightChildren: number, leftChildren: number): TreeLayoutResult {
  const nodes: TreeLayoutNode[] = [
    node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
    node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
    node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
  ];
  const rightKeys: string[] = [];
  const leftKeys: string[] = [];
  for (let index = 0; index < rightChildren; index += 1) {
    const key = `r${index}`;
    rightKeys.push(key);
    nodes.push(node({ key, personId: key, role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }));
  }
  for (let index = 0; index < leftChildren; index += 1) {
    const key = `l${index}`;
    leftKeys.push(key);
    nodes.push(node({ key, personId: key, role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }));
  }
  const unions = [
    union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: rightKeys }),
    union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: leftKeys }),
  ];
  return layoutFamilyTree(nodes, unions, 'focus');
}

function ancestorSideSpousesLayout(count: number): TreeLayoutResult {
  const nodes: TreeLayoutNode[] = [
    node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F0'] }),
    node({
      key: 'father',
      personId: 'F',
      role: 'ancestor',
      generation: -1,
      partnerUnionKeys: ['F0', ...Array.from({ length: count }, (_, index) => `S${index}`)],
    }),
    node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1 }),
  ];
  for (let index = 0; index < count; index += 1) {
    nodes.push(
      node({
        key: `w${index}`,
        personId: `W${index}`,
        role: 'side',
        generation: -1,
        sideOfKey: 'father',
        sideKind: 'spouse',
      }),
    );
  }
  const unions = [
    union({ key: 'F0', familyId: 'F0', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] }),
  ];
  for (let index = 0; index < count; index += 1) {
    unions.push(
      union({
        key: `S${index}`,
        familyId: `S${index}`,
        kind: 'side',
        partnerKeys: ['father', `w${index}`],
        childKeys: [],
      }),
    );
  }
  return layoutFamilyTree(nodes, unions, 'focus');
}

function focusSpousesLayout(childCounts: readonly number[]): TreeLayoutResult {
  const nodes: TreeLayoutNode[] = [
    node({
      key: 'focus',
      personId: 'P',
      role: 'focus',
      generation: 0,
      partnerUnionKeys: childCounts.map((_, index) => `F${index}`),
    }),
  ];
  const unions: TreeLayoutUnion[] = [];
  childCounts.forEach((childCount, index) => {
    nodes.push(
      node({
        key: `w${index}`,
        personId: `W${index}`,
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'spouse',
      }),
    );
    const childKeys: string[] = [];
    for (let childIndex = 0; childIndex < childCount; childIndex += 1) {
      const key = `k${index}_${childIndex}`;
      nodes.push(node({ key, personId: key, role: 'descendant', generation: 1, parentUnionKeys: [`F${index}`] }));
      childKeys.push(key);
    }
    unions.push({
      key: `F${index}`,
      familyId: `F${index}`,
      kind: 'descendant',
      partnerKeys: ['focus', `w${index}`],
      childKeys,
    });
  });
  return layoutFamilyTree(nodes, unions, 'focus');
}

function twoParentFamiliesLayout(
  firstSiblings: readonly string[],
  secondSiblings: readonly string[],
): TreeLayoutResult {
  const nodes: TreeLayoutNode[] = [
    node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1', 'F2'] }),
    node({ key: 'a', personId: 'A', role: 'ancestor', generation: -1 }),
    node({ key: 'b', personId: 'B', role: 'ancestor', generation: -1 }),
    node({ key: 'd', personId: 'D', role: 'ancestor', generation: -1 }),
    node({ key: 'e', personId: 'E', role: 'ancestor', generation: -1 }),
  ];
  const addSibling = (key: string): void => {
    if (nodes.some((entry) => entry.key === key)) {
      return;
    }
    nodes.push(
      node({
        key,
        personId: key.toUpperCase(),
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
      }),
    );
  };
  firstSiblings.forEach(addSibling);
  secondSiblings.forEach(addSibling);
  const unions = [
    union({
      key: 'F1',
      familyId: 'F1',
      kind: 'ancestor',
      partnerKeys: ['a', 'b'],
      childKeys: ['focus', ...firstSiblings],
    }),
    union({
      key: 'F2',
      familyId: 'F2',
      kind: 'ancestor',
      partnerKeys: ['d', 'e'],
      childKeys: ['focus', ...secondSiblings],
    }),
  ];
  return layoutFamilyTree(nodes, unions, 'focus');
}

function expectChildBusesDisjoint(layout: TreeLayoutResult): void {
  const rightBus = layout.unions.find((entry) => entry.key === 'F1')?.childBus;
  const leftBus = layout.unions.find((entry) => entry.key === 'F2')?.childBus;
  expect(rightBus).toBeDefined();
  expect(leftBus).toBeDefined();
  if (rightBus && leftBus) {
    const sameRow = rightBus.busY === leftBus.busY;
    const intervalsOverlap = rightBus.left < leftBus.right && leftBus.left < rightBus.right;
    expect(sameRow && intervalsOverlap).toBe(false);
  }
}

function segmentHitsRect(from: TreeLayoutPoint, to: TreeLayoutPoint, target: CardRect): boolean {
  if (from.y === to.y) {
    return (
      from.y > target.top &&
      from.y < target.bottom &&
      Math.min(from.x, to.x) < target.right &&
      Math.max(from.x, to.x) > target.left
    );
  }
  if (from.x === to.x) {
    return (
      from.x > target.left &&
      from.x < target.right &&
      Math.min(from.y, to.y) < target.bottom &&
      Math.max(from.y, to.y) > target.top
    );
  }
  return false;
}

function pathHitsRect(path: readonly TreeLayoutPoint[], target: CardRect): boolean {
  for (let index = 0; index < path.length - 1; index += 1) {
    const from = path[index];
    const to = path[index + 1];
    if (from && to && segmentHitsRect(from, to, target)) {
      return true;
    }
  }
  return false;
}

function segmentsOverlap(a1: TreeLayoutPoint, a2: TreeLayoutPoint, b1: TreeLayoutPoint, b2: TreeLayoutPoint): boolean {
  const aHorizontal = a1.y === a2.y;
  const bHorizontal = b1.y === b2.y;
  if (aHorizontal !== bHorizontal) {
    return false;
  }
  if (aHorizontal) {
    if (a1.y !== b1.y) {
      return false;
    }
    return Math.max(Math.min(a1.x, a2.x), Math.min(b1.x, b2.x)) < Math.min(Math.max(a1.x, a2.x), Math.max(b1.x, b2.x));
  }
  if (a1.x !== b1.x) {
    return false;
  }
  return Math.max(Math.min(a1.y, a2.y), Math.min(b1.y, b2.y)) < Math.min(Math.max(a1.y, a2.y), Math.max(b1.y, b2.y));
}

function pathsShareSegment(first: readonly TreeLayoutPoint[], second: readonly TreeLayoutPoint[]): boolean {
  for (let a = 0; a < first.length - 1; a += 1) {
    for (let b = 0; b < second.length - 1; b += 1) {
      const a1 = first[a];
      const a2 = first[a + 1];
      const b1 = second[b];
      const b2 = second[b + 1];
      if (a1 && a2 && b1 && b2 && segmentsOverlap(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

function pointOnPath(point: TreeLayoutPoint, path: readonly TreeLayoutPoint[]): boolean {
  for (let index = 0; index < path.length - 1; index += 1) {
    const from = path[index];
    const to = path[index + 1];
    if (!from || !to) {
      continue;
    }
    if (from.y === to.y && point.y === from.y) {
      if (point.x >= Math.min(from.x, to.x) && point.x <= Math.max(from.x, to.x)) {
        return true;
      }
    }
    if (from.x === to.x && point.x === from.x) {
      if (point.y >= Math.min(from.y, to.y) && point.y <= Math.max(from.y, to.y)) {
        return true;
      }
    }
  }
  return false;
}

function expectPartnerPathsClear(layout: TreeLayoutResult): void {
  for (const placed of layout.unions) {
    const path = placed.partnerPath;
    if (!path) {
      continue;
    }
    const ownKeys = new Set(placed.partnerKeys);
    for (const placedCard of layout.cards) {
      if (!ownKeys.has(placedCard.key)) {
        expect(pathHitsRect(path, rect(placedCard)), `${placed.key} hits ${placedCard.key}`).toBe(false);
      }
    }
  }
}

interface TestEdgeSegment {
  unionKey: string;
  kind: 'partner' | 'bus';
  from: TreeLayoutPoint;
  to: TreeLayoutPoint;
  childKey?: string;
  sourceKey?: string;
}

function edgeSegmentsOf(layout: TreeLayoutResult): TestEdgeSegment[] {
  const segments: TestEdgeSegment[] = [];
  const add = (
    unionKey: string,
    kind: 'partner' | 'bus',
    from: TreeLayoutPoint,
    to: TreeLayoutPoint,
    childKey?: string,
    sourceKey?: string,
  ): void => {
    segments.push({
      unionKey,
      kind,
      from,
      to,
      ...(childKey !== undefined ? { childKey } : {}),
      ...(sourceKey !== undefined ? { sourceKey } : {}),
    });
  };
  for (const union of layout.unions) {
    if (union.partnerPath) {
      for (let index = 0; index < union.partnerPath.length - 1; index += 1) {
        const from = union.partnerPath[index];
        const to = union.partnerPath[index + 1];
        if (from && to) {
          add(union.key, 'partner', from, to);
        }
      }
    }
    const bus = union.childBus;
    if (bus) {
      const sourceKey = union.partnerKeys.length > 0 ? [...union.partnerKeys].sort().join('\u0000') : undefined;
      add(union.key, 'bus', bus.from, { x: bus.from.x, y: bus.busY }, undefined, sourceKey);
      add(union.key, 'bus', { x: bus.left, y: bus.busY }, { x: bus.right, y: bus.busY });
      for (const drop of bus.drops) {
        add(union.key, 'bus', { x: drop.x, y: bus.busY }, { x: drop.x, y: drop.y }, drop.childKey);
      }
    }
  }
  return segments;
}

function segmentsCross(first: TestEdgeSegment, second: TestEdgeSegment): boolean {
  const firstHorizontal = first.from.y === first.to.y;
  const secondHorizontal = second.from.y === second.to.y;
  if (firstHorizontal === secondHorizontal) {
    return false;
  }
  const horizontal = firstHorizontal ? first : second;
  const vertical = firstHorizontal ? second : first;
  const x = vertical.from.x;
  const y = horizontal.from.y;
  return (
    x > Math.min(horizontal.from.x, horizontal.to.x) &&
    x < Math.max(horizontal.from.x, horizontal.to.x) &&
    y > Math.min(vertical.from.y, vertical.to.y) &&
    y < Math.max(vertical.from.y, vertical.to.y)
  );
}

function expectNoEdgeCollisions(layout: TreeLayoutResult): void {
  const segments = edgeSegmentsOf(layout);
  const unionByKey = new Map(layout.unions.map((union) => [union.key, union]));
  for (let first = 0; first < segments.length; first += 1) {
    for (let second = first + 1; second < segments.length; second += 1) {
      const a = segments[first];
      const b = segments[second];
      if (!a || !b || a.unionKey === b.unionKey) {
        continue;
      }
      const aHorizontal = a.from.y === a.to.y;
      const bHorizontal = b.from.y === b.to.y;
      if (aHorizontal && bHorizontal) {
        const sameBand = Math.abs(a.from.y - b.from.y) < 12;
        const xOverlap =
          Math.max(Math.min(a.from.x, a.to.x), Math.min(b.from.x, b.to.x)) <
          Math.min(Math.max(a.from.x, a.to.x), Math.max(b.from.x, b.to.x));
        const unionA = unionByKey.get(a.unionKey);
        const unionB = unionByKey.get(b.unionKey);
        const sharedLaneAllowed = (): boolean => {
          if (a.kind !== 'bus' || b.kind !== 'bus') {
            return false;
          }
          const firstDrops = unionA?.childBus?.drops ?? [];
          const secondDrops = unionB?.childBus?.drops ?? [];
          const secondChildren = new Set(secondDrops.map((drop) => drop.childKey));
          const sharedChildren = new Set(
            firstDrops.flatMap((drop) => (secondChildren.has(drop.childKey) ? [drop.childKey] : [])),
          );
          if (sharedChildren.size === 0) {
            return false;
          }
          const left = Math.max(Math.min(a.from.x, a.to.x), Math.min(b.from.x, b.to.x));
          const right = Math.min(Math.max(a.from.x, a.to.x), Math.max(b.from.x, b.to.x));
          if (right < left) {
            return false;
          }
          return ![...firstDrops, ...secondDrops].some(
            (drop) => !sharedChildren.has(drop.childKey) && drop.x >= left - 12 && drop.x <= right + 12,
          );
        };
        if (!(sameBand && xOverlap && sharedLaneAllowed())) {
          expect(sameBand && xOverlap, `${a.unionKey} and ${b.unionKey} share a horizontal band`).toBe(false);
        }
      } else if (!aHorizontal && !bHorizontal) {
        if (a.childKey !== undefined && a.childKey === b.childKey) {
          continue;
        }
        if (a.sourceKey !== undefined && a.sourceKey === b.sourceKey) {
          continue;
        }
        const dropsA = new Set((unionByKey.get(a.unionKey)?.childBus?.drops ?? []).map((drop) => drop.childKey));
        const dropsB = new Set((unionByKey.get(b.unionKey)?.childBus?.drops ?? []).map((drop) => drop.childKey));
        if (
          (a.sourceKey !== undefined && b.childKey !== undefined && dropsA.has(b.childKey)) ||
          (b.sourceKey !== undefined && a.childKey !== undefined && dropsB.has(a.childKey))
        ) {
          continue;
        }
        const sameBand = Math.abs(a.from.x - b.from.x) < 12;
        const yOverlap =
          Math.max(Math.min(a.from.y, a.to.y), Math.min(b.from.y, b.to.y)) <
          Math.min(Math.max(a.from.y, a.to.y), Math.max(b.from.y, b.to.y));
        expect(sameBand && yOverlap, `${a.unionKey} and ${b.unionKey} share a vertical band`).toBe(false);
      } else if (a.kind === 'partner' && b.kind === 'partner') {
        expect(segmentsCross(a, b), `${a.unionKey} and ${b.unionKey} cross`).toBe(false);
      }
    }
  }
}

function expectPartnerPathsDisjoint(layout: TreeLayoutResult): void {
  for (let first = 0; first < layout.unions.length; first += 1) {
    for (let second = first + 1; second < layout.unions.length; second += 1) {
      const a = layout.unions[first];
      const b = layout.unions[second];
      if (a?.partnerPath && b?.partnerPath) {
        expect(pathsShareSegment(a.partnerPath, b.partnerPath), `${a.key} shares a segment with ${b.key}`).toBe(false);
      }
    }
  }
}

function expectNoForeignEdgeCrossings(layout: TreeLayoutResult): void {
  const segments = edgeSegmentsOf(layout);
  const dropKeys = new Map<string, Set<string>>();
  for (const union of layout.unions) {
    dropKeys.set(union.key, new Set(union.childBus?.drops.map((drop) => drop.childKey) ?? []));
  }
  for (let first = 0; first < segments.length; first += 1) {
    for (let second = first + 1; second < segments.length; second += 1) {
      const a = segments[first];
      const b = segments[second];
      if (!a || !b || a.unionKey === b.unionKey) {
        continue;
      }
      const aHorizontal = a.from.y === a.to.y;
      const bHorizontal = b.from.y === b.to.y;
      if (aHorizontal === bHorizontal) {
        continue;
      }
      const horizontal = aHorizontal ? a : b;
      const vertical = aHorizontal ? b : a;
      const y = horizontal.from.y;
      const x = vertical.from.x;
      const crosses =
        x > Math.min(horizontal.from.x, horizontal.to.x) &&
        x < Math.max(horizontal.from.x, horizontal.to.x) &&
        y > Math.min(vertical.from.y, vertical.to.y) &&
        y < Math.max(vertical.from.y, vertical.to.y);
      if (!crosses) {
        continue;
      }
      if (vertical.childKey !== undefined && dropKeys.get(horizontal.unionKey)?.has(vertical.childKey) === true) {
        continue;
      }
      expect(false, `${vertical.unionKey} ${vertical.kind} crosses ${horizontal.unionKey} ${horizontal.kind}`).toBe(
        true,
      );
    }
  }
}

function expectEdgesClearOfForeignCards(layout: TreeLayoutResult): void {
  const unionByKey = new Map(layout.unions.map((union) => [union.key, union]));
  for (const segment of edgeSegmentsOf(layout)) {
    const union = unionByKey.get(segment.unionKey);
    const ownKeys = new Set([...(union?.partnerKeys ?? []), ...(union?.childKeys ?? [])]);
    for (const placed of layout.cards) {
      if (ownKeys.has(placed.key)) {
        continue;
      }
      expect(
        segmentHitsRect(segment.from, segment.to, rect(placed)),
        `${segment.unionKey} ${segment.kind} hits ${placed.key}`,
      ).toBe(false);
    }
  }
}

describe('DEFAULT_TREE_LAYOUT_OPTIONS', () => {
  it('uses the two-line card height by default', () => {
    expect(DEFAULT_TREE_LAYOUT_OPTIONS.cardHeight).toBe(CARD_HEIGHT);
  });
});

describe('layoutFamilyTree', () => {
  it('places a focus card and its parents above it', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({ key: 'father', personId: 'F', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');

    expect(layout.cards).toHaveLength(3);
    const focus = layout.cards.find((card) => card.key === 'focus');
    const father = layout.cards.find((card) => card.key === 'father');
    const mother = layout.cards.find((card) => card.key === 'mother');
    expect(focus?.x).toBe(0);
    expect(father?.y).toBeLessThan(0);
    expect(mother?.y).toBe(father?.y);
    expect(father?.x).toBeLessThan(mother?.x ?? 0);
    expect(layout.unions[0]?.partnerPath).toBeDefined();
    expect(layout.unions[0]?.childBus?.drops).toEqual([expect.objectContaining({ childKey: 'focus' })]);
  });

  it('places siblings sideways without adding them to the ancestor bus twice', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({ key: 'sibling', personId: 'S', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'sibling' }),
      node({ key: 'father', personId: 'F', role: 'ancestor', generation: -1 }),
      node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1 }),
    ];
    const unions = [
      union({
        key: 'F1',
        familyId: 'F1',
        kind: 'ancestor',
        partnerKeys: ['father', 'mother'],
        childKeys: ['focus', 'sibling'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = layout.cards.find((card) => card.key === 'focus');
    const sibling = layout.cards.find((card) => card.key === 'sibling');
    expect(sibling?.x).toBeLessThan(focus?.x ?? 0);
    expect(layout.unions[0]?.childBus?.drops.map((drop) => drop.childKey).sort()).toEqual(['focus', 'sibling']);
  });

  it('puts a side spouse beside the focus and draws the partner line', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, partnerUnionKeys: ['F1'] }),
      node({ key: 'spouse', personId: 'S', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'child', personId: 'K', role: 'descendant', generation: 1 }),
    ];
    const unions = [
      union({
        key: 'F1',
        familyId: 'F1',
        kind: 'descendant',
        partnerKeys: ['focus', 'spouse'],
        childKeys: ['child'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = layout.cards.find((card) => card.key === 'focus');
    const spouse = layout.cards.find((card) => card.key === 'spouse');
    expect(spouse?.x).toBeGreaterThan(focus?.x ?? 0);
    expect(spouse?.y).toBe(focus?.y);
    expect(layout.unions[0]?.partnerPath).toBeDefined();
    expect(layout.unions[0]?.childBus).toBeDefined();
  });

  it('puts two spouses on opposite sides', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0 }),
      node({ key: 's1', personId: 'S1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 's2', personId: 'S2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
    ];
    const layout = layoutFamilyTree(nodes, [], 'focus');
    const focus = layout.cards.find((card) => card.key === 'focus');
    const first = layout.cards.find((card) => card.key === 's1');
    const second = layout.cards.find((card) => card.key === 's2');
    expect(first?.x).toBeGreaterThan(focus?.x ?? 0);
    expect(second?.x).toBeLessThan(focus?.x ?? 0);
  });

  it('routes a partner line around an intervening side spouse', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2', 'F3'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w3', personId: 'W3', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: [] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: [] }),
      union({ key: 'F3', familyId: 'F3', kind: 'descendant', partnerKeys: ['focus', 'w3'], childKeys: [] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);

    const first = layout.unions.find((entry) => entry.key === 'F1')?.partnerPath;
    const second = layout.unions.find((entry) => entry.key === 'F2')?.partnerPath;
    const thirdUnion = layout.unions.find((entry) => entry.key === 'F3');
    const third = thirdUnion?.partnerPath;
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
    expect(third).toHaveLength(4);
    expect(third?.[1]?.y).toBeLessThan(0);
    expect(Math.abs((third?.[1]?.y ?? 0) - (card(layout, 'focus').y - CARD_HEIGHT / 2))).toBe(12);
    expect(thirdUnion?.labelPoint).toBeDefined();
    if (thirdUnion?.labelPoint && third) {
      expect(pointOnPath(thirdUnion.labelPoint, third)).toBe(true);
    }
    expect(layout.minY).toBeLessThanOrEqual(third?.[1]?.y ?? 0);
    expect(layout.minY + layout.height).toBeGreaterThanOrEqual(third?.[1]?.y ?? 0);
  });

  it('routes four side spouses on one side without sharing path segments', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({
        key: 'father',
        personId: 'F',
        role: 'ancestor',
        generation: -1,
        partnerUnionKeys: ['F1', 'S1', 'S2', 'S3', 'S4'],
      }),
      node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1 }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: -1, sideOfKey: 'father', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: -1, sideOfKey: 'father', sideKind: 'spouse' }),
      node({ key: 'w3', personId: 'W3', role: 'side', generation: -1, sideOfKey: 'father', sideKind: 'spouse' }),
      node({ key: 'w4', personId: 'W4', role: 'side', generation: -1, sideOfKey: 'father', sideKind: 'spouse' }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] }),
      union({ key: 'S1', familyId: 'S1', kind: 'side', partnerKeys: ['father', 'w1'], childKeys: [] }),
      union({ key: 'S2', familyId: 'S2', kind: 'side', partnerKeys: ['father', 'w2'], childKeys: [] }),
      union({ key: 'S3', familyId: 'S3', kind: 'side', partnerKeys: ['father', 'w3'], childKeys: [] }),
      union({ key: 'S4', familyId: 'S4', kind: 'side', partnerKeys: ['father', 'w4'], childKeys: [] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const father = card(layout, 'father');

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
    for (const key of ['w1', 'w2', 'w3', 'w4']) {
      expect(card(layout, key).x).toBeLessThan(father.x);
    }
    const paths = layout.unions.flatMap((entry) => (entry.partnerPath ? [entry.partnerPath] : []));
    expect(paths).toHaveLength(5);
    expect(paths.filter((path) => path.length === 4)).toHaveLength(3);
  });

  it('drops a detoured union child bus through the gap between cards', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2', 'F3'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w3', personId: 'W3', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'k1', personId: 'K1', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'k2', personId: 'K2', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
      node({ key: 'k3', personId: 'K3', role: 'descendant', generation: 1, parentUnionKeys: ['F3'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['k1'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['k2'] }),
      union({ key: 'F3', familyId: 'F3', kind: 'descendant', partnerKeys: ['focus', 'w3'], childKeys: ['k3'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const placed = layout.unions.find((entry) => entry.key === 'F3');
    const bus = placed?.childBus;
    const path = placed?.partnerPath;

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expect(path).toHaveLength(4);
    expect(bus).toBeDefined();
    if (!placed || !bus || !path) {
      return;
    }

    const w1 = card(layout, 'w1');
    const w3 = card(layout, 'w3');
    expect(bus.from.y).toBeLessThan(0);
    expect(bus.from.x).toBeGreaterThan(w1.x + CARD_WIDTH / 2);
    expect(bus.from.x).toBeLessThan(w3.x - CARD_WIDTH / 2);
    expect(pointOnPath(bus.from, path)).toBe(true);
    expect(bus.busY).toBeGreaterThan(0);

    const ownKeys = new Set([...placed.partnerKeys, ...placed.childKeys]);
    for (const placedCard of layout.cards) {
      if (ownKeys.has(placedCard.key)) {
        continue;
      }
      expect(pathHitsRect(path, rect(placedCard)), `F3 partner route hits ${placedCard.key}`).toBe(false);
      expect(
        pathHitsRect([bus.from, { x: bus.from.x, y: bus.busY }], rect(placedCard)),
        `F3 child stem hits ${placedCard.key}`,
      ).toBe(false);
      expect(
        pathHitsRect(
          [
            { x: bus.left, y: bus.busY },
            { x: bus.right, y: bus.busY },
          ],
          rect(placedCard),
        ),
        `F3 child bus hits ${placedCard.key}`,
      ).toBe(false);
    }
  });

  it('keeps a detoured child stem out of a straight partner line', () => {
    const layout = focusSpousesLayout([0, 0, 1]);
    const straight = layout.unions.find((entry) => entry.key === 'F0')?.partnerPath;
    const childBus = layout.unions.find((entry) => entry.key === 'F2')?.childBus;

    expect(straight).toHaveLength(2);
    expect(childBus).toBeDefined();
    if (!straight || !childBus) {
      return;
    }
    const lineLeft = Math.min(straight[0]?.x ?? 0, straight[1]?.x ?? 0);
    const lineRight = Math.max(straight[0]?.x ?? 0, straight[1]?.x ?? 0);
    expect(childBus.from.x < lineLeft || childBus.from.x > lineRight).toBe(true);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
  });

  it('keeps child buses clear when one union has more children', () => {
    const layout = focusSpousesLayout([2, 4]);

    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
  });

  it('does not reserve child-bus corridors for unions that will be detoured', () => {
    const layout = focusSpousesLayout([1, 2, 2, 0, 2]);

    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
  });

  it('keeps five side spouses clear when the child bus shares the lower gap', () => {
    const layout = ancestorSideSpousesLayout(5);

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
  });

  it('grows the row gap for six side spouses and keeps every edge clear', () => {
    const layout = ancestorSideSpousesLayout(6);
    const gap = Math.abs(card(layout, 'father').y - card(layout, 'focus').y) - CARD_HEIGHT;

    expect(gap).toBeGreaterThanOrEqual(84);
    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
  });

  it('grows the row gap further for eight side spouses', () => {
    const layout = ancestorSideSpousesLayout(8);
    const gap = Math.abs(card(layout, 'father').y - card(layout, 'focus').y) - CARD_HEIGHT;

    expect(gap).toBeGreaterThanOrEqual(108);
    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
  });

  it('keeps uneven child groups clear of vertical bus stems', () => {
    const layout = focusSpousesLayout([1, 1, 2]);

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
  });

  it('keeps partner lanes clear of child buses with five spouses', () => {
    const layout = focusSpousesLayout([1, 0, 2, 0, 0]);

    expectNoCardOverlaps(layout);
    expectPartnerPathsClear(layout);
    expectPartnerPathsDisjoint(layout);
    expectNoEdgeCollisions(layout);
  });

  it('keeps one child card with two parent families', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'a', personId: 'A', role: 'ancestor', generation: -1 }),
      node({ key: 'b', personId: 'B', role: 'ancestor', generation: -1 }),
      node({ key: 'd', personId: 'D', role: 'ancestor', generation: -1 }),
      node({ key: 'e', personId: 'E', role: 'ancestor', generation: -1 }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['a', 'b'], childKeys: ['focus'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'ancestor', partnerKeys: ['d', 'e'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    expect(layout.cards.filter((card) => card.personId === 'C')).toHaveLength(1);
    expect(layout.unions).toHaveLength(2);
    expect(layout.unions.every((entry) => entry.childBus?.drops[0]?.childKey === 'focus')).toBe(true);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
  });

  it('places a sibling of the second parent family on the second family side', () => {
    const layout = twoParentFamiliesLayout([], ['s']);
    const focus = card(layout, 'focus');
    const sibling = card(layout, 's');

    expect(sibling.x).toBeGreaterThan(focus.x);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('splits siblings of two parent families between the left and right family sides', () => {
    const layout = twoParentFamiliesLayout(['s1'], ['s2']);
    const focus = card(layout, 'focus');

    expect(card(layout, 's1').x).toBeLessThan(focus.x);
    expect(card(layout, 's2').x).toBeGreaterThan(focus.x);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('keeps one shared sibling card connected to both parent-family buses', () => {
    const layout = twoParentFamiliesLayout(['s'], ['s']);
    const focus = card(layout, 'focus');
    const sibling = card(layout, 's');

    expect(layout.cards.filter((entry) => entry.key === 's')).toHaveLength(1);
    expect(sibling.x).toBeLessThan(focus.x);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    for (const unionKey of ['F1', 'F2']) {
      const drops = layout.unions.find((entry) => entry.key === unionKey)?.childBus?.drops.map((drop) => drop.childKey);
      expect(drops).toEqual(expect.arrayContaining(['focus', 's']));
    }
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('assigns sibling sides from the measured centre of the owning parent union', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F0', 'F1', 'F2'] }),
      node({ key: 'p0a', personId: 'P0A', role: 'ancestor', generation: -1 }),
      node({ key: 'p0b', personId: 'P0B', role: 'ancestor', generation: -1 }),
      node({ key: 'p1a', personId: 'P1A', role: 'ancestor', generation: -1 }),
      node({ key: 'p1b', personId: 'P1B', role: 'ancestor', generation: -1 }),
      node({ key: 'p2a', personId: 'P2A', role: 'ancestor', generation: -1 }),
      node({ key: 'p2b', personId: 'P2B', role: 'ancestor', generation: -1 }),
      node({
        key: 'p0a-sibling',
        personId: 'P0AS',
        role: 'side',
        generation: -1,
        sideOfKey: 'p0a',
        sideKind: 'sibling',
      }),
      node({ key: 's0', personId: 'S0', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'sibling' }),
      node({ key: 's1', personId: 'S1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'sibling' }),
      node({ key: 's2', personId: 'S2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'sibling' }),
    ];
    const unions = [
      union({ key: 'F0', familyId: 'F0', kind: 'ancestor', partnerKeys: ['p0a', 'p0b'], childKeys: ['focus', 's0'] }),
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['p1a', 'p1b'], childKeys: ['focus', 's1'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'ancestor', partnerKeys: ['p2a', 'p2b'], childKeys: ['focus', 's2'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');

    expect(card(layout, 's0').x).toBeLessThan(focus.x);
    expect(card(layout, 's1').x).toBeGreaterThan(focus.x);
    expect(card(layout, 's2').x).toBeGreaterThan(focus.x);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('does not draw a dangling bus for a parentless single-child family', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
    ];
    const unions = [union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus'] })];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    expect(layout.unions).toEqual([]);
  });

  it('draws only a horizontal bus between parentless siblings', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({
        key: 'sibling',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus', 'sibling'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const placed = layout.unions[0];

    expect(placed?.partnerPath).toBeUndefined();
    expect(placed?.childBus?.drops.map((drop) => drop.childKey).sort()).toEqual(['focus', 'sibling']);
    expect(placed?.childBus?.from.y).toBe(placed?.childBus?.busY);
    expect(placed?.anchor.y).toBe(placed?.childBus?.busY);
  });

  it('includes union anchors and child buses in the vertical bounds', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({
        key: 'sibling',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus', 'sibling'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const placed = layout.unions.find((entry) => entry.key === 'F1');

    expect(placed?.childBus).toBeDefined();
    if (placed?.childBus) {
      expect(layout.minY).toBeLessThanOrEqual(placed.anchor.y);
      expect(layout.minY).toBeLessThanOrEqual(placed.childBus.busY);
      expect(layout.minY + layout.height).toBeGreaterThanOrEqual(placed.anchor.y);
      expect(layout.minY + layout.height).toBeGreaterThanOrEqual(placed.childBus.busY);
    }
  });

  it('does not recurse into side cards', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0 }),
      node({
        key: 'sibling',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
        hiddenRelatives: ['siblings'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, [], 'focus');
    expect(layout.cards).toHaveLength(2);
    expect(layout.cards.find((card) => card.key === 'sibling')?.hiddenRelatives).toEqual(['siblings']);
    expect(layout.hints).toEqual([expect.objectContaining({ direction: 'left', cardKeys: ['sibling'] })]);
  });

  it('keeps an ancestor side spouse out of the co-parent line', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({ key: 'father', personId: 'F', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      node({
        key: 'wife',
        personId: 'W',
        role: 'side',
        generation: -1,
        sideOfKey: 'father',
        sideKind: 'spouse',
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const father = card(layout, 'father');
    const mother = card(layout, 'mother');
    const wife = card(layout, 'wife');

    expectNoCardOverlaps(layout);
    expect(wife.x).toBeLessThan(father.x);
    expect(overlaps(rect(wife), rect(father))).toBe(false);
    expect(overlaps(rect(wife), rect(mother))).toBe(false);

    const partnerPath = layout.unions[0]?.partnerPath;
    expect(partnerPath).toBeDefined();
    if (partnerPath) {
      expect(pathHitsRect(partnerPath, rect(wife))).toBe(false);
    }
  });

  it('keeps a side spouse of a child out of the next child block', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1'] }),
      node({ key: 'k1', personId: 'K1', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'k2', personId: 'K2', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({
        key: 'spouse',
        personId: 'S',
        role: 'side',
        generation: 1,
        sideOfKey: 'k1',
        sideKind: 'spouse',
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k1', 'k2'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const firstChild = card(layout, 'k1');
    const secondChild = card(layout, 'k2');
    const spouse = card(layout, 'spouse');

    expectNoCardOverlaps(layout);
    expect(spouse.x).toBeGreaterThan(firstChild.x);
    expect(overlaps(rect(spouse), rect(secondChild))).toBe(false);
  });

  it('keeps a sibling of one co-parent out of the other co-parent', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
      node({ key: 'father', personId: 'F', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      node({ key: 'mother', personId: 'M', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      node({
        key: 'uncle',
        personId: 'U',
        role: 'side',
        generation: -1,
        sideOfKey: 'mother',
        sideKind: 'sibling',
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const father = card(layout, 'father');
    const mother = card(layout, 'mother');
    const uncle = card(layout, 'uncle');

    expectNoCardOverlaps(layout);
    expect(uncle.x).toBeGreaterThan(mother.x);
    expect(overlaps(rect(uncle), rect(father))).toBe(false);
  });

  it('keeps a parentless sibling bus out of the other parent family', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1', 'F2'] }),
      node({
        key: 'sibling',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
      }),
      node({ key: 'parent', personId: 'A', role: 'ancestor', generation: -1, partnerUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus', 'sibling'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'ancestor', partnerKeys: ['parent'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const parent = card(layout, 'parent');
    const bus = layout.unions.find((entry) => entry.key === 'F1')?.childBus;

    expect(card(layout, 'sibling').x).toBeLessThan(focus.x);
    expect(bus).toBeDefined();
    if (bus) {
      expect(bus.from.y).toBe(bus.busY);
      expect(segmentHitsRect(bus.from, { x: bus.from.x, y: bus.busY }, rect(parent))).toBe(false);
      expect(segmentHitsRect({ x: bus.left, y: bus.busY }, { x: bus.right, y: bus.busY }, rect(parent))).toBe(false);
    }
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('orders descendant groups by the spouse side and separates child buses', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'k1', personId: 'K1', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'k2', personId: 'K2', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['k1'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['k2'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const firstWife = card(layout, 'w1');
    const secondWife = card(layout, 'w2');
    const firstChild = card(layout, 'k1');
    const secondChild = card(layout, 'k2');

    expectNoCardOverlaps(layout);
    expect(secondWife.x).toBeLessThan(focus.x);
    expect(firstWife.x).toBeGreaterThan(focus.x);
    // The left spouse's union must own the left child group.
    expect(secondChild.x).toBeLessThan(firstChild.x);

    const firstBus = layout.unions.find((entry) => entry.key === 'F1')?.childBus;
    const secondBus = layout.unions.find((entry) => entry.key === 'F2')?.childBus;
    expect(firstBus).toBeDefined();
    expect(secondBus).toBeDefined();
    if (firstBus && secondBus) {
      const sameRow = firstBus.busY === secondBus.busY;
      const busOverlaps = firstBus.left < secondBus.right && secondBus.left < firstBus.right;
      expect(sameRow && busOverlaps).toBe(false);
      expect(firstBus.left).toBeGreaterThan(secondBus.right);
    }
  });

  it('separates child buses when the right union has more children', () => {
    const layout = spouseFamilyLayout(3, 1);

    expectChildBusesDisjoint(layout);
    expectNoCardOverlaps(layout);
  });

  it('separates child buses when the left union has more children', () => {
    const layout = spouseFamilyLayout(1, 3);

    expectChildBusesDisjoint(layout);
    expectNoCardOverlaps(layout);
  });

  it('keeps one child card when two unions of the focus share a child', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'child', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['child'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['child'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const child = card(layout, 'child');

    expect(layout.cards.filter((entry) => entry.personId === 'K')).toHaveLength(1);
    expect(child.x).toBeCloseTo(focus.x);
    expect(layout.unions.every((entry) => entry.childBus?.drops[0]?.childKey === 'child')).toBe(true);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('centers a shared child between exclusive children of both unions', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'k', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'a', personId: 'A', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'b', personId: 'B', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['k', 'a'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['k', 'b'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const shared = card(layout, 'k');
    const rightChild = card(layout, 'a');
    const leftChild = card(layout, 'b');

    expect(leftChild.x).toBeLessThan(shared.x);
    expect(shared.x).toBeLessThan(rightChild.x);
    expect(shared.x).toBeCloseTo(focus.x);
    expect(
      layout.unions
        .find((entry) => entry.key === 'F1')
        ?.childBus?.drops.map((drop) => drop.childKey)
        .sort(),
    ).toEqual(['a', 'k']);
    expect(
      layout.unions
        .find((entry) => entry.key === 'F2')
        ?.childBus?.drops.map((drop) => drop.childKey)
        .sort(),
    ).toEqual(['b', 'k']);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expect(layout.minX).toBeCloseTo(leftChild.x - CARD_WIDTH / 2);
    expect(layout.minX + layout.width).toBeCloseTo(rightChild.x + CARD_WIDTH / 2);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('centers a shared child together with its spouse and subtree', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({
        key: 'k',
        personId: 'K',
        role: 'descendant',
        generation: 1,
        parentUnionKeys: ['F1', 'F2'],
        partnerUnionKeys: ['F3'],
      }),
      node({ key: 'ks', personId: 'KS', role: 'side', generation: 1, sideOfKey: 'k', sideKind: 'spouse' }),
      node({ key: 'g', personId: 'G', role: 'descendant', generation: 2, parentUnionKeys: ['F3'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['k'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['k'] }),
      union({ key: 'F3', familyId: 'F3', kind: 'descendant', partnerKeys: ['k', 'ks'], childKeys: ['g'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const shared = card(layout, 'k');
    const spouse = card(layout, 'ks');
    const grandchild = card(layout, 'g');

    expect(layout.cards.filter((entry) => entry.personId === 'K')).toHaveLength(1);
    expect(layout.cards.filter((entry) => entry.personId === 'G')).toHaveLength(1);
    expect(spouse.x).toBeGreaterThan(shared.x);
    expect(shared.x + spouse.x).toBeCloseTo(focus.x * 2);
    expect(grandchild.x).toBeCloseTo(shared.x);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('keeps several shared children in one central block', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'k1', personId: 'K1', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'k2', personId: 'K2', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'a', personId: 'A', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'b', personId: 'B', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({
        key: 'F1',
        familyId: 'F1',
        kind: 'descendant',
        partnerKeys: ['focus', 'w1'],
        childKeys: ['k1', 'k2', 'a'],
      }),
      union({
        key: 'F2',
        familyId: 'F2',
        kind: 'descendant',
        partnerKeys: ['focus', 'w2'],
        childKeys: ['k1', 'k2', 'b'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const leftChild = card(layout, 'b');
    const firstShared = card(layout, 'k1');
    const secondShared = card(layout, 'k2');
    const rightChild = card(layout, 'a');

    expect(leftChild.x).toBeLessThan(firstShared.x);
    expect(firstShared.x).toBeLessThan(secondShared.x);
    expect(secondShared.x).toBeLessThan(rightChild.x);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    for (const unionKey of ['F1', 'F2']) {
      const drops = layout.unions
        .find((entry) => entry.key === unionKey)
        ?.childBus?.drops.map((drop) => drop.childKey)
        .sort();
      expect(drops).toEqual(unionKey === 'F1' ? ['a', 'k1', 'k2'] : ['b', 'k1', 'k2']);
    }
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('places a shared child in the central block when two of three unions share it', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2', 'F3'] }),
      node({ key: 'w1', personId: 'W1', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w2', personId: 'W2', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'w3', personId: 'W3', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'spouse' }),
      node({ key: 'k', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'a', personId: 'A', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'b', personId: 'B', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
      node({ key: 'c', personId: 'C', role: 'descendant', generation: 1, parentUnionKeys: ['F3'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus', 'w1'], childKeys: ['k', 'a'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus', 'w2'], childKeys: ['k', 'b'] }),
      union({ key: 'F3', familyId: 'F3', kind: 'descendant', partnerKeys: ['focus', 'w3'], childKeys: ['c'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const shared = card(layout, 'k');
    const rightChild = card(layout, 'a');
    const leftChild = card(layout, 'b');
    const thirdChild = card(layout, 'c');

    expect(leftChild.x).toBeLessThan(shared.x);
    expect(shared.x).toBeLessThan(rightChild.x);
    expect(rightChild.x).toBeLessThan(thirdChild.x);
    expect(shared.x).toBeCloseTo(focus.x);
    expect(layout.unions.find((entry) => entry.key === 'F3')?.childBus?.drops.map((drop) => drop.childKey)).toEqual([
      'c',
    ]);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('keeps shared single-parent buses on separate lanes instead of covering an exclusive child', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1', 'F2'] }),
      node({ key: 'k', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'a', personId: 'A', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({ key: 'b', personId: 'B', role: 'descendant', generation: 1, parentUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k', 'a'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k', 'b'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const first = layout.unions.find((entry) => entry.key === 'F1');
    const second = layout.unions.find((entry) => entry.key === 'F2');

    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
    expect(first?.childBus?.busY).not.toBe(second?.childBus?.busY);
    expect(card(layout, 'k').x).toBeCloseTo(card(layout, 'focus').x);
    expect(card(layout, 'a').x).toBeLessThan(card(layout, 'b').x);
    // The longer bus must not cross the other union's exclusive drop.
    expect(first?.childBus?.busY).toBeGreaterThan(second?.childBus?.busY ?? 0);
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
    expectNoForeignEdgeCrossings(layout);
    expectEdgesClearOfForeignCards(layout);
  });

  it('keeps the single-union descendant layout unchanged', () => {
    const layout = focusSpousesLayout([2]);
    const focus = card(layout, 'focus');

    expect(focus.x).toBe(0);
    expect(card(layout, 'k0_0').x).toBe(-106);
    expect(card(layout, 'k0_1').x).toBe(106);
    expect(layout.rowHeight).toBe(CARD_HEIGHT + 64);
  });
  it('draws hidden-relative arrows with the agreed geometry and directions', () => {
    const nodes: TreeLayoutNode[] = [
      node({
        key: 'focus',
        personId: 'P',
        role: 'focus',
        generation: 0,
        hiddenRelatives: ['parents', 'children', 'siblings', 'spouses'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, [], 'focus');
    const focus = card(layout, 'focus');
    const up = layout.hints.find((hint) => hint.direction === 'up');
    const down = layout.hints.find((hint) => hint.direction === 'down');
    const lateral = layout.hints.filter((hint) => hint.direction === 'left' || hint.direction === 'right');

    expect(up).toBeDefined();
    expect(down).toBeDefined();
    expect(lateral).toHaveLength(1);
    if (up) {
      expect(up.from).toEqual({ x: focus.x, y: focus.y - CARD_HEIGHT / 2 });
      expect(up.lineEnd).toEqual({ x: focus.x, y: focus.y - CARD_HEIGHT / 2 - 22 });
      expect(up.head[0]).toEqual({ x: focus.x, y: focus.y - CARD_HEIGHT / 2 - 30 });
      expect(up.head[1].y).toBe(up.lineEnd.y);
      expect(up.head[2].y).toBe(up.lineEnd.y);
      expect(Math.abs(up.head[1].x - up.head[2].x)).toBeCloseTo(9);
      expect(Math.abs(up.head[0].y - up.lineEnd.y)).toBeCloseTo(8);
      expect(Math.abs(focus.y - CARD_HEIGHT / 2 - up.head[0].y)).toBeCloseTo(30);
      expect(up.cardKeys).toEqual(['focus']);
    }
    if (down) {
      expect(down.from).toEqual({ x: focus.x, y: focus.y + CARD_HEIGHT / 2 });
      expect(down.lineEnd).toEqual({ x: focus.x, y: focus.y + CARD_HEIGHT / 2 + 22 });
      expect(down.head[0]).toEqual({ x: focus.x, y: focus.y + CARD_HEIGHT / 2 + 30 });
      expect(Math.abs(down.head[1].x - down.head[2].x)).toBeCloseTo(9);
      expect(Math.abs(down.head[0].y - down.lineEnd.y)).toBeCloseTo(8);
      expect(down.cardKeys).toEqual(['focus']);
    }
    if (lateral[0]) {
      const hint = lateral[0];
      const sign = hint.direction === 'left' ? -1 : 1;
      const edgeX = focus.x + sign * (CARD_WIDTH / 2);
      expect(hint.from).toEqual({ x: edgeX, y: focus.y });
      expect(hint.lineEnd).toEqual({ x: edgeX + sign * 22, y: focus.y });
      expect(hint.head[0]).toEqual({ x: edgeX + sign * 30, y: focus.y });
      expect(Math.abs(hint.head[1].y - hint.head[2].y)).toBeCloseTo(9);
      expect(Math.abs(hint.head[0].x - hint.lineEnd.x)).toBeCloseTo(8);
      expect(hint.cardKeys).toEqual(['focus']);
    }
  });

  it('keeps a single lateral arrow for siblings and spouses together', () => {
    const siblings = layoutFamilyTree(
      [node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, hiddenRelatives: ['siblings'] })],
      [],
      'focus',
    );
    expect(siblings.hints).toHaveLength(1);
    expect(siblings.hints[0]).toMatchObject({ direction: 'left', cardKeys: ['focus'] });

    const spouses = layoutFamilyTree(
      [node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, hiddenRelatives: ['spouses'] })],
      [],
      'focus',
    );
    expect(spouses.hints).toHaveLength(1);
    expect(spouses.hints[0]?.direction === 'left' || spouses.hints[0]?.direction === 'right').toBe(true);

    const both = layoutFamilyTree(
      [
        node({
          key: 'focus',
          personId: 'P',
          role: 'focus',
          generation: 0,
          hiddenRelatives: ['siblings', 'spouses'],
        }),
      ],
      [],
      'focus',
    );
    expect(both.hints).toHaveLength(1);
    expect(both.hints[0]?.direction === 'left' || both.hints[0]?.direction === 'right').toBe(true);
  });

  it('chooses the lateral side from shown siblings or the free side', () => {
    const focus = card(
      layoutFamilyTree(
        [node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, hiddenRelatives: ['siblings'] })],
        [],
        'focus',
      ),
      'focus',
    );
    const defaultHint = layoutFamilyTree(
      [node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, hiddenRelatives: ['siblings'] })],
      [],
      'focus',
    ).hints[0];
    expect(defaultHint).toMatchObject({ direction: 'left' });
    expect(defaultHint?.from.x).toBeCloseTo(focus.x - CARD_WIDTH / 2);

    const leftPartner = layoutFamilyTree(
      [
        node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
        node({ key: 'father', personId: 'F', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
        node({
          key: 'mother',
          personId: 'M',
          role: 'ancestor',
          generation: -1,
          partnerUnionKeys: ['F1'],
          hiddenRelatives: ['siblings'],
        }),
      ],
      [union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['father', 'mother'], childKeys: ['focus'] })],
      'focus',
    );
    const mother = card(leftPartner, 'mother');
    const motherHint = leftPartner.hints.find((hint) => hint.cardKeys.includes('mother'));
    expect(motherHint).toMatchObject({ direction: 'right' });
    expect(motherHint?.from.x).toBeCloseTo(mother.x + CARD_WIDTH / 2);

    const rightSibling = twoParentFamiliesLayout([], ['s']);
    const focusNode = rightSibling.cards.find((entry) => entry.key === 'focus');
    expect(focusNode).toBeDefined();
    const withHidden = layoutFamilyTree(
      [
        node({
          key: 'focus',
          personId: 'C',
          role: 'focus',
          generation: 0,
          parentUnionKeys: ['F1', 'F2'],
          hiddenRelatives: ['siblings'],
        }),
        node({ key: 'p1', personId: 'P1', role: 'ancestor', generation: -1 }),
        node({ key: 'p2', personId: 'P2', role: 'ancestor', generation: -1 }),
        node({ key: 'p3', personId: 'P3', role: 'ancestor', generation: -1 }),
        node({ key: 'p4', personId: 'P4', role: 'ancestor', generation: -1 }),
        node({ key: 's', personId: 'S', role: 'side', generation: 0, sideOfKey: 'focus', sideKind: 'sibling' }),
      ],
      [
        union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['p1', 'p2'], childKeys: ['focus'] }),
        union({ key: 'F2', familyId: 'F2', kind: 'ancestor', partnerKeys: ['p3', 'p4'], childKeys: ['focus', 's'] }),
      ],
      'focus',
    );
    const outerSibling = card(withHidden, 's');
    const withHiddenFocus = card(withHidden, 'focus');
    expect(outerSibling.x).toBeGreaterThan(withHiddenFocus.x);
    const rightHint = withHidden.hints.find((hint) => hint.cardKeys.includes('focus'));
    expect(rightHint).toMatchObject({ direction: 'right' });
    expect(rightHint?.from.x).toBeCloseTo(outerSibling.x + CARD_WIDTH / 2);
  });

  it('deduplicates lateral arrows for one row group and attaches to the outer edge', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0 }),
      node({
        key: 's1',
        personId: 'S1',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
        hiddenRelatives: ['siblings'],
      }),
      node({
        key: 's2',
        personId: 'S2',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'sibling',
        hiddenRelatives: ['spouses'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, [], 'focus');
    const lateral = layout.hints.filter((hint) => hint.direction === 'left' || hint.direction === 'right');
    const outer = layout.cards.filter((entry) => entry.x < card(layout, 'focus').x).sort((a, b) => a.x - b.x)[0];

    expect(lateral).toHaveLength(1);
    expect(lateral[0]).toMatchObject({ direction: 'left', cardKeys: ['s1', 's2'] });
    expect(outer).toBeDefined();
    expect(lateral[0]?.from.x).toBeCloseTo((outer?.x ?? 0) - CARD_WIDTH / 2);
  });

  it('moves vertical hint ports away from real connection ports', () => {
    const parentDropLayout = layoutFamilyTree(
      [
        node({
          key: 'focus',
          personId: 'C',
          role: 'focus',
          generation: 0,
          parentUnionKeys: ['F1'],
          hiddenRelatives: ['parents'],
        }),
        node({ key: 'parent', personId: 'P', role: 'ancestor', generation: -1, partnerUnionKeys: ['F1'] }),
      ],
      [union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: ['parent'], childKeys: ['focus'] })],
      'focus',
    );
    const focus = card(parentDropLayout, 'focus');
    const parentHint = parentDropLayout.hints.find((hint) => hint.direction === 'up');
    expect(parentHint).toBeDefined();
    expect(parentHint?.from.y).toBeCloseTo(focus.y - CARD_HEIGHT / 2);
    expect(parentHint?.from.x).not.toBeCloseTo(focus.x);
    expect(Math.abs((parentHint?.from.x ?? 0) - focus.x)).toBeGreaterThanOrEqual(16);
    expect(Math.abs((parentHint?.from.x ?? 0) - focus.x)).toBeLessThanOrEqual(56);

    const childStemLayout = layoutFamilyTree(
      [
        node({
          key: 'focus',
          personId: 'P',
          role: 'focus',
          generation: 0,
          partnerUnionKeys: ['F1'],
          hiddenRelatives: ['children'],
        }),
        node({ key: 'k', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      ],
      [union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k'] })],
      'focus',
    );
    const childFocus = card(childStemLayout, 'focus');
    const childHint = childStemLayout.hints.find((hint) => hint.direction === 'down');
    expect(childHint).toBeDefined();
    expect(childHint?.from.y).toBeCloseTo(childFocus.y + CARD_HEIGHT / 2);
    expect(childHint?.from.x).not.toBeCloseTo(childFocus.x);
    const stemX = childStemLayout.unions[0]?.childBus?.from.x ?? 0;
    expect(childHint?.from.x).not.toBeCloseTo(stemX);
    expect(parentDropLayout.hints.some((hint) => hint.direction === 'up')).toBe(true);
  });

  it('shares one lower arrow under an adjacent pair where both partners have hidden children', () => {
    const nodes: TreeLayoutNode[] = [
      node({
        key: 'focus',
        personId: 'C',
        role: 'focus',
        generation: 0,
        partnerUnionKeys: ['F1'],
        hiddenRelatives: ['children'],
      }),
      node({
        key: 'spouse',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'spouse',
        partnerUnionKeys: ['F1'],
        hiddenRelatives: ['children'],
      }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'side', partnerKeys: ['focus', 'spouse'], childKeys: [] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const focus = card(layout, 'focus');
    const spouse = card(layout, 'spouse');
    const downHints = layout.hints.filter((hint) => hint.direction === 'down');

    expect(downHints).toHaveLength(1);
    expect(downHints[0]).toMatchObject({ direction: 'down', cardKeys: ['focus', 'spouse'] });
    expect(downHints[0]?.from.x).toBeCloseTo((focus.x + spouse.x) / 2);
    expect(downHints[0]?.from.y).toBeCloseTo(focus.y + CARD_HEIGHT / 2);

    const single = layoutFamilyTree(
      nodes.map((entry) => (entry.key === 'focus' ? { ...entry, hiddenRelatives: undefined } : entry)),
      unions,
      'focus',
    );
    const spouseHint = single.hints.find((hint) => hint.direction === 'down');
    expect(spouseHint).toMatchObject({ direction: 'down', cardKeys: ['spouse'] });
  });

  it('keeps lower arrows on the cards when a visible child bus leaves the pair midpoint', () => {
    const nodes: TreeLayoutNode[] = [
      node({
        key: 'focus',
        personId: 'P',
        role: 'focus',
        generation: 0,
        partnerUnionKeys: ['F1'],
        hiddenRelatives: ['children'],
      }),
      node({
        key: 'spouse',
        personId: 'S',
        role: 'side',
        generation: 0,
        sideOfKey: 'focus',
        sideKind: 'spouse',
        partnerUnionKeys: ['F1'],
        hiddenRelatives: ['children'],
      }),
      node({ key: 'child', personId: 'K', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
    ];
    const unions = [
      union({
        key: 'F1',
        familyId: 'F1',
        kind: 'descendant',
        partnerKeys: ['focus', 'spouse'],
        childKeys: ['child'],
      }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const bus = layout.unions[0]?.childBus;
    const downHints = layout.hints.filter((hint) => hint.direction === 'down');

    expect(bus).toBeDefined();
    expect(downHints).toHaveLength(2);
    expect(downHints.map((hint) => hint.cardKeys)).toEqual([['focus'], ['spouse']]);
    for (const hint of downHints) {
      expect(Math.abs(hint.from.x - (bus?.from.x ?? 0))).toBeGreaterThan(8);
    }
  });

  it('reserves horizontal room for a lateral arrow before neighboring blocks', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, partnerUnionKeys: ['F1'] }),
      node({ key: 'k1', personId: 'K1', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
      node({
        key: 'k2',
        personId: 'K2',
        role: 'descendant',
        generation: 1,
        parentUnionKeys: ['F1'],
        hiddenRelatives: ['siblings'],
      }),
    ];
    const layout = layoutFamilyTree(
      nodes,
      [union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k1', 'k2'] })],
      'focus',
    );
    const first = card(layout, 'k1');
    const second = card(layout, 'k2');
    const hint = layout.hints.find((entry) => entry.cardKeys.includes('k2'));
    expect(hint?.direction).toBe('left');
    if (hint) {
      const firstRight = first.x + CARD_WIDTH / 2;
      const secondLeft = second.x - CARD_WIDTH / 2;
      expect(secondLeft - firstRight).toBeGreaterThanOrEqual(38);
      expect(hint.head[0].x).toBeLessThan(secondLeft);
      expect(firstRight).toBeLessThanOrEqual(hint.head[0].x - 8);
    }
  });

  it('keeps edge lanes out of vertical hint corridors and grows the row gap', () => {
    const nodes: TreeLayoutNode[] = [
      node({
        key: 'focus',
        personId: 'P',
        role: 'focus',
        generation: 0,
        partnerUnionKeys: ['F1'],
        hiddenRelatives: ['children'],
      }),
      node({
        key: 'k1',
        personId: 'K1',
        role: 'descendant',
        generation: 1,
        parentUnionKeys: ['F1'],
        hiddenRelatives: ['parents'],
      }),
      node({ key: 'k2', personId: 'K2', role: 'descendant', generation: 1, parentUnionKeys: ['F1'] }),
    ];
    const layout = layoutFamilyTree(
      nodes,
      [union({ key: 'F1', familyId: 'F1', kind: 'descendant', partnerKeys: ['focus'], childKeys: ['k1', 'k2'] })],
      'focus',
    );
    const gap = layout.rowHeight - CARD_HEIGHT;

    expect(gap).toBeGreaterThan(76);
    expect(layout.hints.some((hint) => hint.direction === 'down')).toBe(true);
    expect(layout.hints.filter((hint) => hint.direction === 'up')).toHaveLength(1);
    const verticalHints = layout.hints.filter((hint) => hint.direction === 'down' || hint.direction === 'up');
    for (const segment of edgeSegmentsOf(layout)) {
      if (segment.from.y !== segment.to.y) {
        continue;
      }
      const y = segment.from.y;
      const left = Math.min(segment.from.x, segment.to.x);
      const right = Math.max(segment.from.x, segment.to.x);
      for (const hint of verticalHints) {
        const corridorLeft = hint.from.x - 8;
        const corridorRight = hint.from.x + 8;
        const near = hint.direction === 'down';
        const corridorTop = near ? hint.from.y : hint.from.y - 38;
        const corridorBottom = near ? hint.from.y + 38 : hint.from.y;
        const intersects = y >= corridorTop && y <= corridorBottom && left <= corridorRight && right >= corridorLeft;
        expect(intersects, `${segment.unionKey} crosses ${hint.key}`).toBe(false);
      }
    }
    expectNoCardOverlaps(layout);
    expectNoEdgeCollisions(layout);
  });

  it('includes every hint point in the layout bounds', () => {
    const vertical = layoutFamilyTree(
      [
        node({
          key: 'focus',
          personId: 'P',
          role: 'focus',
          generation: 0,
          hiddenRelatives: ['parents', 'children'],
        }),
      ],
      [],
      'focus',
    );
    expect(vertical.minY).toBeCloseTo(-CARD_HEIGHT / 2 - 30);
    expect(vertical.minY + vertical.height).toBeCloseTo(CARD_HEIGHT / 2 + 30);
    expect(vertical.height).toBeCloseTo(CARD_HEIGHT + 60);

    const lateral = layoutFamilyTree(
      [node({ key: 'focus', personId: 'P', role: 'focus', generation: 0, hiddenRelatives: ['siblings'] })],
      [],
      'focus',
    );
    expect(lateral.minX).toBeCloseTo(-CARD_WIDTH / 2 - 30);
    expect(lateral.minX + lateral.width).toBeCloseTo(CARD_WIDTH / 2);
    expect(lateral.width).toBeCloseTo(CARD_WIDTH + 30);
  });
});
