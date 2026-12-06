import { describe, expect, it } from 'vitest';
import {
  layoutFamilyTree,
  type PlacedCard,
  type TreeLayoutNode,
  type TreeLayoutResult,
  type TreeLayoutUnion,
} from '../src';

const CARD_WIDTH = 180;
const CARD_HEIGHT = 64;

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

function horizontalSegmentHitsRect(
  from: { x: number; y: number },
  to: { x: number; y: number },
  target: CardRect,
): boolean {
  const top = Math.min(from.y, to.y);
  const bottom = Math.max(from.y, to.y);
  if (bottom <= target.top || top >= target.bottom) {
    return false;
  }
  const left = Math.min(from.x, to.x);
  const right = Math.max(from.x, to.x);
  return left < target.right && right > target.left;
}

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
    expect(layout.unions[0]?.partnerLine).toBeDefined();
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
    expect(layout.unions[0]?.partnerLine).toBeDefined();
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
  });

  it('draws a virtual bus for a parentless family', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
    ];
    const unions = [union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus'] })];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    expect(layout.unions[0]?.partnerLine).toBeUndefined();
    expect(layout.unions[0]?.childBus?.drops).toEqual([expect.objectContaining({ childKey: 'focus' })]);
  });

  it('includes union anchors and child buses in the vertical bounds', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1'] }),
    ];
    const unions = [union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus'] })];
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
        hasHiddenRelatives: true,
      }),
    ];
    const layout = layoutFamilyTree(nodes, [], 'focus');
    expect(layout.cards).toHaveLength(2);
    expect(layout.cards.find((card) => card.key === 'sibling')?.hasHiddenRelatives).toBe(true);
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

    const partnerLine = layout.unions[0]?.partnerLine;
    expect(partnerLine).toBeDefined();
    if (partnerLine) {
      expect(horizontalSegmentHitsRect(partnerLine.from, partnerLine.to, rect(wife))).toBe(false);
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

  it('keeps a parentless family bus out of the other parent family', () => {
    const nodes: TreeLayoutNode[] = [
      node({ key: 'focus', personId: 'C', role: 'focus', generation: 0, parentUnionKeys: ['F1', 'F2'] }),
      node({ key: 'parent', personId: 'A', role: 'ancestor', generation: -1, partnerUnionKeys: ['F2'] }),
    ];
    const unions = [
      union({ key: 'F1', familyId: 'F1', kind: 'ancestor', partnerKeys: [], childKeys: ['focus'] }),
      union({ key: 'F2', familyId: 'F2', kind: 'ancestor', partnerKeys: ['parent'], childKeys: ['focus'] }),
    ];
    const layout = layoutFamilyTree(nodes, unions, 'focus');
    const parent = card(layout, 'parent');
    const bus = layout.unions.find((entry) => entry.key === 'F1')?.childBus;

    expect(bus).toBeDefined();
    if (bus) {
      const stemEnd = { x: bus.from.x, y: bus.busY };
      expect(horizontalSegmentHitsRect(bus.from, stemEnd, rect(parent))).toBe(false);
      expect(horizontalSegmentHitsRect({ x: bus.left, y: bus.busY }, { x: bus.right, y: bus.busY }, rect(parent))).toBe(
        false,
      );
    }
    expectNoCardOverlaps(layout);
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

    expect(layout.cards.filter((entry) => entry.personId === 'K')).toHaveLength(1);
    expect(layout.unions.every((entry) => entry.childBus?.drops[0]?.childKey === 'child')).toBe(true);
    expectNoCardOverlaps(layout);
  });
});
