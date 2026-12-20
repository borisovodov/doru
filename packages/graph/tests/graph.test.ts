import { describe, expect, it } from 'vitest';
import type { FactRecord, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { buildTreeGraph } from '../src';

const person = (
  id: string,
  sex: NewRecord<PersonRecord>['sex'] = 'U',
  birthYear?: number,
): NewRecord<PersonRecord> => ({
  id,
  sex,
  names: [],
  facts:
    birthYear === undefined
      ? []
      : [{ id: `b-${id}`, personId: id, type: 'BIRT', date: { kind: 'exact', component: { year: birthYear } } }],
});

const family = (
  id: string,
  partners: string[],
  children: string[],
  extra: Partial<FamilyRecord> = {},
): NewRecord<FamilyRecord> => ({
  id,
  partners,
  children,
  ...extra,
});

describe('buildTreeGraph', () => {
  it('shows both parents and a sibling next to the focus', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('S')];
    const families = [family('F1', ['F', 'M'], ['C', 'S'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view).not.toBeNull();
    expect(view?.focusKey).toBe('focus');
    expect(view?.persons.find((node) => node.key === 'focus')?.role).toBe('focus');
    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(2);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling', sideOfKey: 'focus' });
    const union = view?.unions.find((entry) => entry.key === 'focus/parents:F1');
    expect(union?.childKeys).toEqual(['focus', sibling?.key]);
  });

  it('keeps one focus card for several parent families', () => {
    const persons = [person('C'), person('A'), person('B'), person('D'), person('E')];
    const families = [
      family('F1', ['A', 'B'], ['C'], {
        childLinks: [{ id: 'L1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      }),
      family('F2', ['D', 'E'], ['C'], {
        childLinks: [{ id: 'L2', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'adopted' }],
      }),
    ];
    const view = buildTreeGraph('C', persons, families);

    const focus = view?.persons.filter((node) => node.personId === 'C');
    expect(focus).toHaveLength(1);
    expect(focus?.[0]?.parentUnionKeys).toEqual(['focus/parents:F1', 'focus/parents:F2']);
    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(4);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(2);
  });

  it('keeps one sibling card shared by several parent families', () => {
    const persons = [person('C'), person('A'), person('B'), person('D'), person('E'), person('S')];
    const families = [family('F1', ['A', 'B'], ['C', 'S']), family('F2', ['D', 'E'], ['C', 'S'])];
    const view = buildTreeGraph('C', persons, families);

    const siblings = view?.persons.filter((node) => node.personId === 'S');
    expect(siblings).toHaveLength(1);
    const sibling = siblings?.[0];
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling', sideOfKey: 'focus' });
    expect(sibling?.hasHiddenRelatives).toBe(false);
    const unions = view?.unions.filter((entry) => entry.kind === 'ancestor');
    expect(unions).toHaveLength(2);
    for (const union of unions ?? []) {
      expect(union.childKeys).toContain(sibling?.key);
    }
  });

  it('keeps one focus card and side spouses for several unions', () => {
    const persons = [person('C'), person('S1', 'F'), person('S2', 'F'), person('K1'), person('K2')];
    const families = [family('F1', ['C', 'S1'], ['K1']), family('F2', ['C', 'S2'], ['K2'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.filter((node) => node.personId === 'C')).toHaveLength(1);
    expect(view?.persons.filter((node) => node.role === 'side' && node.sideKind === 'spouse')).toHaveLength(2);
    expect(
      view?.persons
        .filter((node) => node.role === 'descendant')
        .map((node) => node.personId)
        .sort(),
    ).toEqual(['K1', 'K2']);
    expect(view?.unions.filter((entry) => entry.kind === 'descendant')).toHaveLength(2);
  });

  it('keeps one child card and one subtree when two unions share a child', () => {
    const persons = [person('P'), person('W1', 'F'), person('W2', 'F'), person('K'), person('KS', 'F'), person('G')];
    const families = [
      family('F1', ['P', 'W1'], ['K']),
      family('F2', ['P', 'W2'], ['K']),
      family('F3', ['K', 'KS'], ['G']),
    ];
    const view = buildTreeGraph('P', persons, families);

    const childCards = view?.persons.filter((node) => node.personId === 'K');
    expect(childCards).toHaveLength(1);
    const child = childCards?.[0];
    expect(view?.persons.filter((node) => node.personId === 'G')).toHaveLength(1);
    expect(view?.persons.filter((node) => node.personId === 'KS')).toHaveLength(1);
    expect(child?.hasHiddenRelatives).toBe(false);
    const focusUnions = view?.unions.filter(
      (entry) => entry.kind === 'descendant' && (entry.familyId === 'F1' || entry.familyId === 'F2'),
    );
    expect(focusUnions).toHaveLength(2);
    expect(focusUnions?.every((entry) => entry.childKeys.length === 1 && entry.childKeys[0] === child?.key)).toBe(true);
    expect(child?.parentUnionKeys).toEqual(expect.arrayContaining(focusUnions?.map((entry) => entry.key) ?? []));
  });

  it('adds hidden-relative hints to side cards', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('S'), person('SS')];
    const families = [family('F1', ['F', 'M'], ['C', 'S']), family('F2', ['S', 'SS'], [])];
    const view = buildTreeGraph('C', persons, families);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'SS')).toBeUndefined();
  });

  it('does not duplicate spouse cards for a redundant union with the same partners', () => {
    const persons = [person('C'), person('M', 'F'), person('P', 'M')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], [])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(2);
    expect(view?.persons.filter((node) => node.role === 'side' && node.sideKind === 'spouse')).toHaveLength(0);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.unions.some((entry) => entry.kind === 'side')).toBe(false);
  });

  it('does not duplicate spouse cards when focusing a partner of a redundant union', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], [])];
    const view = buildTreeGraph('M', persons, families);

    expect(view?.persons.filter((node) => node.role === 'side' && node.sideKind === 'spouse')).toHaveLength(1);
    expect(view?.unions.filter((entry) => entry.kind === 'descendant')).toHaveLength(1);
    expect(view?.unions.filter((entry) => entry.kind === 'descendant')[0]?.familyId).toBe('F1');
    expect(view?.persons.filter((node) => node.personId === 'C')).toHaveLength(1);
  });

  it('does not duplicate parents when the child belongs to redundant partner unions', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['C'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(2);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')[0]?.familyId).toBe('F1');
    expect(view?.persons.filter((node) => node.key === view.focusKey)[0]?.hasHiddenRelatives).toBeUndefined();
  });

  it('does not show duplicate relatives or false hints for equivalent parent unions', () => {
    const persons = [person('M', 'M'), person('P', 'F'), person('C'), person('S')];
    const families = [family('F1', ['M', 'P'], ['C', 'S']), family('F2', ['M', 'P'], ['C', 'S'])];
    const partnerView = buildTreeGraph('M', persons, families);
    expect(partnerView?.persons.filter((node) => node.personId === 'C')).toHaveLength(1);
    expect(partnerView?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(partnerView?.persons.every((node) => !node.hasHiddenRelatives)).toBe(true);

    const childView = buildTreeGraph('C', persons, families);
    expect(childView?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(childView?.persons.find((node) => node.personId === 'S')?.hasHiddenRelatives).toBeFalsy();
  });

  it('hints at a hidden sibling from a skipped duplicate parent family', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('C'), person('S')];
    const families = [family('F1', ['P', 'Q'], ['C']), family('F2', ['P', 'Q'], ['C', 'S'])];
    const view = buildTreeGraph('P', persons, families);

    expect(view?.persons.some((node) => node.personId === 'S')).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'C')?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hasHiddenRelatives).toBe(true);
  });

  it('hints at an unseen sibling on a retained side-sibling card', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('C'), person('S'), person('K')];
    const families = [family('F1', ['P', 'Q'], ['C', 'S']), family('F2', ['P', 'Q'], ['C', 'S', 'K'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.some((node) => node.personId === 'K')).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'C')?.hasHiddenRelatives).toBe(true);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling' });
    expect(sibling?.hasHiddenRelatives).toBe(true);
  });

  it('hints at unseen children of a collapsed spouse family at the descendant boundary', () => {
    const persons = [
      person('R'),
      person('A'),
      person('B'),
      person('C'),
      person('P', 'M'),
      person('Q', 'F'),
      person('X'),
    ];
    const families = [
      family('C1', ['R'], ['A']),
      family('C2', ['A'], ['B']),
      family('C3', ['B'], ['C']),
      family('C4', ['C'], ['P']),
      family('F1', ['P', 'Q'], []),
      family('F2', ['P', 'Q'], ['X']),
    ];
    const view = buildTreeGraph('R', persons, families);

    expect(view?.persons.some((node) => node.personId === 'X')).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'P')?.hasHiddenRelatives).toBe(true);
    const spouse = view?.persons.find((node) => node.personId === 'Q');
    expect(spouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(spouse?.hasHiddenRelatives).toBe(true);
  });

  it('does not hint at a collapsed spouse family when it has no unseen children', () => {
    const persons = [person('R'), person('A'), person('B'), person('C'), person('P', 'M'), person('Q', 'F')];
    const families = [
      family('C1', ['R'], ['A']),
      family('C2', ['A'], ['B']),
      family('C3', ['B'], ['C']),
      family('C4', ['C'], ['P']),
      family('F1', ['P', 'Q'], []),
      family('F2', ['P', 'Q'], []),
    ];
    const view = buildTreeGraph('R', persons, families);

    const spouse = view?.persons.find((node) => node.personId === 'Q');
    expect(spouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(spouse?.hasHiddenRelatives).toBe(false);
  });

  it('hints at hidden children of a suppressed duplicate partner union', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F'), person('X')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['X'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.some((node) => node.personId === 'X')).toBe(false);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.persons.some((node) => node.role === 'ancestor' && node.hasHiddenRelatives)).toBe(true);
  });

  it('hints at hidden siblings from a skipped duplicate parent union', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F'), person('K')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['C', 'K'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(2);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.persons.some((node) => node.personId === 'K')).toBe(false);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hasHiddenRelatives).toBe(true);
  });

  it('hints at hidden children of a skipped duplicate union', () => {
    const persons = [person('M', 'M'), person('P', 'F'), person('C'), person('K')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['K'])];
    const view = buildTreeGraph('M', persons, families);

    expect(view?.unions.filter((entry) => entry.kind === 'descendant')).toHaveLength(1);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hasHiddenRelatives).toBe(true);
  });

  it('adds an extra spouse of an ancestor as a side card', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], [])];
    const view = buildTreeGraph('C', persons, families);
    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(extraSpouse?.hasHiddenRelatives).toBe(false);
    expect(view?.unions.some((entry) => entry.kind === 'side' && entry.familyId === 'F2')).toBe(true);
  });

  it('hints at hidden children of an ancestor extra family', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F'), person('X')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], ['X'])];
    const view = buildTreeGraph('C', persons, families);

    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'X')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2' && entry.kind === 'side')?.childKeys).toEqual([]);
  });

  it('hides a parentless family when only one child remains', () => {
    const persons = [person('C')];
    const families = [family('F1', [], ['C'])];
    const view = buildTreeGraph('C', persons, families);
    expect(view?.persons).toHaveLength(1);
    expect(view?.unions).toEqual([]);
    expect(view?.persons[0]?.parentUnionKeys).toEqual([]);
  });

  it('keeps a parentless sibling family visible without a parent row', () => {
    const persons = [person('C'), person('S')];
    const families = [family('F1', [], ['C', 'S'])];
    const view = buildTreeGraph('C', persons, families);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling' });
    expect(view?.unions).toEqual([
      {
        key: 'focus/parents:F1',
        familyId: 'F1',
        kind: 'ancestor',
        partnerKeys: [],
        childKeys: ['focus', sibling?.key],
      },
    ]);
  });

  it('hints at additional parent families of a descendant that are not expanded', () => {
    const persons = [person('P'), person('S'), person('C'), person('A'), person('B')];
    const families = [family('F1', ['P', 'S'], ['C']), family('F2', ['A', 'B'], ['C'])];
    const view = buildTreeGraph('P', persons, families);
    const child = view?.persons.find((node) => node.personId === 'C');
    expect(child?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'A')).toBeUndefined();
  });

  it("shows siblings from a descendant's other parent families", () => {
    const persons = [
      person('P'),
      person('Q'),
      person('C'),
      person('A'),
      person('B'),
      person('H'),
      person('W'),
      person('K'),
    ];
    const families = [
      family('F1', ['P', 'Q'], ['C']),
      family('F2', ['A', 'B'], ['C', 'H']),
      family('F3', ['H', 'W'], ['K']),
    ];
    const view = buildTreeGraph('P', persons, families);

    const child = view?.persons.find((node) => node.personId === 'C');
    expect(child).toMatchObject({ role: 'descendant', generation: 1 });
    expect(child?.hasHiddenRelatives).toBe(true);
    const sibling = view?.persons.find((node) => node.personId === 'H');
    expect(sibling).toMatchObject({
      role: 'side',
      sideKind: 'sibling',
      generation: 1,
      sideOfKey: child?.key,
    });
    expect(sibling?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'A')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'B')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'W')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'K')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2')).toBeUndefined();
  });

  it('shows a boundary sibling but stops above four ancestor generations', () => {
    const persons = [
      person('focus'),
      person('p1'),
      person('p2'),
      person('gp1'),
      person('gp2'),
      person('ggp1'),
      person('ggp2'),
      person('gggp1'),
      person('gggp2'),
      person('boundarySibling'),
      person('fifth1'),
      person('fifth2'),
    ];
    const families = [
      family('F1', ['p1', 'p2'], ['focus']),
      family('F2', ['gp1', 'gp2'], ['p1']),
      family('F3', ['ggp1', 'ggp2'], ['gp1']),
      family('F4', ['gggp1', 'gggp2'], ['ggp1']),
      family('F5', ['fifth1', 'fifth2'], ['gggp1', 'boundarySibling']),
    ];
    const view = buildTreeGraph('focus', persons, families);

    const boundaryAnchor = view?.persons.find((node) => node.personId === 'gggp1');
    expect(boundaryAnchor).toMatchObject({ role: 'ancestor', generation: -4, hasHiddenRelatives: true });
    const sibling = view?.persons.find((node) => node.personId === 'boundarySibling');
    expect(sibling).toMatchObject({
      role: 'side',
      sideKind: 'sibling',
      generation: -4,
      sideOfKey: boundaryAnchor?.key,
    });
    expect(sibling?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.some((node) => node.generation < -4)).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'fifth1')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'fifth2')).toBeUndefined();
  });

  it('does not hint at a boundary ancestor whose parent family has no partners', () => {
    const persons = ['focus', 'p1', 'p2', 'gp1', 'gp2', 'ggp1', 'ggp2', 'gggp1', 'gggp2', 'boundarySibling'].map((id) =>
      person(id),
    );
    const families = [
      family('F1', ['p1', 'p2'], ['focus']),
      family('F2', ['gp1', 'gp2'], ['p1']),
      family('F3', ['ggp1', 'ggp2'], ['gp1']),
      family('F4', ['gggp1', 'gggp2'], ['ggp1']),
      family('F5', [], ['gggp1', 'boundarySibling']),
    ];
    const view = buildTreeGraph('focus', persons, families);
    const boundary = view?.persons.find((node) => node.personId === 'gggp1');

    expect(boundary).toMatchObject({ role: 'ancestor', generation: -4 });
    expect(boundary?.hasHiddenRelatives).not.toBe(true);
    expect(view?.persons.some((node) => node.generation < -4)).toBe(false);
  });

  it('does not hint at a boundary child that only closes a cycle', () => {
    const persons = [person('A'), person('B')];
    const families = [family('F1', ['A'], ['B']), family('F2', ['B'], ['A'])];
    const view = buildTreeGraph('A', persons, families, 1);
    const boundary = view?.persons.find((node) => node.personId === 'B' && node.role === 'descendant');

    expect(boundary).toMatchObject({ role: 'descendant', generation: 1 });
    expect(boundary?.hasHiddenRelatives).not.toBe(true);
  });

  it('shows a boundary spouse but stops below four descendant generations', () => {
    const persons = [
      person('focus'),
      person('w1'),
      person('c1'),
      person('w2'),
      person('c2'),
      person('w3'),
      person('c3'),
      person('w4'),
      person('c4'),
      person('w5'),
      person('c5'),
      person('otherParentA'),
      person('otherParentB'),
      person('boundarySibling'),
    ];
    const families = [
      family('F1', ['focus', 'w1'], ['c1']),
      family('F2', ['c1', 'w2'], ['c2']),
      family('F3', ['c2', 'w3'], ['c3']),
      family('F4', ['c3', 'w4'], ['c4']),
      family('F5', ['c4', 'w5'], ['c5']),
      family('F6', ['otherParentA', 'otherParentB'], ['c4', 'boundarySibling']),
    ];
    const view = buildTreeGraph('focus', persons, families);

    const boundary = view?.persons.find((node) => node.personId === 'c4');
    expect(boundary).toMatchObject({ role: 'descendant', generation: 4, hasHiddenRelatives: true });
    const spouse = view?.persons.find((node) => node.personId === 'w5');
    expect(spouse).toMatchObject({
      role: 'side',
      sideKind: 'spouse',
      generation: 4,
      sideOfKey: boundary?.key,
    });
    expect(spouse?.hasHiddenRelatives).toBe(true);
    const boundaryUnion = view?.unions.find((entry) => entry.familyId === 'F5');
    expect(boundaryUnion).toMatchObject({ kind: 'side', partnerKeys: [boundary?.key, spouse?.key], childKeys: [] });
    expect(view?.persons.find((node) => node.personId === 'c5')).toBeUndefined();
    expect(view?.persons.some((node) => node.generation > 4)).toBe(false);

    const sibling = view?.persons.find((node) => node.personId === 'boundarySibling');
    expect(sibling).toMatchObject({
      role: 'side',
      sideKind: 'sibling',
      generation: 4,
      sideOfKey: boundary?.key,
    });
    expect(view?.persons.find((node) => node.personId === 'otherParentA')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'otherParentB')).toBeUndefined();
  });

  it('hints at a boundary descendant whose hidden child has no shown spouse', () => {
    const persons = ['focus', 'w1', 'c1', 'w2', 'c2', 'w3', 'c3', 'w4', 'c4', 'c5'].map((id) => person(id));
    const families = [
      family('F1', ['focus', 'w1'], ['c1']),
      family('F2', ['c1', 'w2'], ['c2']),
      family('F3', ['c2', 'w3'], ['c3']),
      family('F4', ['c3', 'w4'], ['c4']),
      family('F5', ['c4'], ['c5']),
    ];
    const view = buildTreeGraph('focus', persons, families);
    const boundary = view?.persons.find((node) => node.personId === 'c4');

    expect(boundary).toMatchObject({ role: 'descendant', generation: 4, hasHiddenRelatives: true });
    expect(view?.persons.find((node) => node.personId === 'c5')).toBeUndefined();
  });

  it('stops on cycles without adding see-also edges', () => {
    const persons = [person('A'), person('B')];
    const families = [family('F1', ['A'], ['B']), family('F2', ['B'], ['A'])];
    const view = buildTreeGraph('A', persons, families);
    expect(view).not.toBeNull();
    expect(view?.persons.every((node) => !('seeAlso' in node))).toBe(true);
    expect(new Set(view?.persons.map((node) => node.key)).size).toBe(view?.persons.length);
  });

  it('keeps occurrence keys unique under pedigree collapse', () => {
    const persons = [
      person('focus'),
      person('a'),
      person('b'),
      person('ap'),
      person('bp'),
      person('g1', 'M'),
      person('g2', 'F'),
    ];
    const families = [
      family('F1', ['g1', 'g2'], ['ap', 'bp']),
      family('F2', ['ap'], ['a']),
      family('F3', ['bp'], ['b']),
      family('F4', ['a', 'b'], ['focus']),
    ];
    const view = buildTreeGraph('focus', persons, families);
    expect(new Set(view?.persons.map((node) => node.key)).size).toBe(view?.persons.length);
    expect(new Set(view?.unions.map((union) => union.key)).size).toBe(view?.unions.length);
  });
  it("orders a person's unions by the earliest family event date", () => {
    const persons = [person('F'), person('S1'), person('S2'), person('S3')];
    const families = [family('F1', ['F', 'S1'], []), family('F2', ['F', 'S2'], []), family('F3', ['F', 'S3'], [])];
    const facts: FactRecord[] = [
      { id: 'D2', familyId: 'F2', type: 'MARR', date: { kind: 'exact', component: { year: 1950 } } },
      { id: 'D3', familyId: 'F3', type: 'DIV', date: { kind: 'exact', component: { year: 1940 } } },
    ];
    const view = buildTreeGraph('F', persons, families, 4, facts);
    expect(view?.unions.map((union) => union.familyId)).toEqual(['F3', 'F2', 'F1']);
  });
});
