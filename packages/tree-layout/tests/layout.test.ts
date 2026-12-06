import { describe, expect, it } from 'vitest';
import { layoutFamilyTree, type TreeLayoutNode, type TreeLayoutUnion } from '../src';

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
});
