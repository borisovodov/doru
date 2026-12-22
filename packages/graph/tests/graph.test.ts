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
    expect(sibling?.hiddenRelatives).toBeUndefined();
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
    expect(child?.hiddenRelatives).toBeUndefined();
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
    expect(sibling?.hiddenRelatives).toEqual(['spouses']);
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
    expect(view?.persons.filter((node) => node.key === view.focusKey)[0]?.hiddenRelatives).toBeUndefined();
  });

  it('does not show duplicate relatives or false hints for equivalent parent unions', () => {
    const persons = [person('M', 'M'), person('P', 'F'), person('C'), person('S')];
    const families = [family('F1', ['M', 'P'], ['C', 'S']), family('F2', ['M', 'P'], ['C', 'S'])];
    const partnerView = buildTreeGraph('M', persons, families);
    expect(partnerView?.persons.filter((node) => node.personId === 'C')).toHaveLength(1);
    expect(partnerView?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(partnerView?.persons.every((node) => node.hiddenRelatives === undefined)).toBe(true);

    const childView = buildTreeGraph('C', persons, families);
    expect(childView?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(childView?.persons.find((node) => node.personId === 'S')?.hiddenRelatives).toBeUndefined();
  });

  it('hints at a hidden sibling from a skipped duplicate parent family', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('C'), person('S'), person('K')];
    const families = [family('F1', ['P', 'Q'], ['C', 'S']), family('F2', ['P', 'Q'], ['C', 'K'])];
    const view = buildTreeGraph('P', persons, families);

    expect(view?.persons.some((node) => node.personId === 'S')).toBe(true);
    expect(view?.persons.some((node) => node.personId === 'K')).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'C')?.hiddenRelatives).toEqual(['siblings']);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hiddenRelatives).toEqual(['children']);
  });

  it('hints at an unseen sibling on a retained side-sibling card', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('C'), person('S'), person('K1'), person('K2')];
    const families = [family('F1', ['P', 'Q'], ['C', 'S', 'K1']), family('F2', ['P', 'Q'], ['C', 'S', 'K2'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.some((node) => node.personId === 'K1')).toBe(true);
    expect(view?.persons.some((node) => node.personId === 'K2')).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'C')?.hiddenRelatives).toEqual(['siblings']);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling' });
    expect(sibling?.hiddenRelatives).toEqual(['siblings']);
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
    expect(view?.persons.find((node) => node.personId === 'P')?.hiddenRelatives).toEqual(['children']);
    const spouse = view?.persons.find((node) => node.personId === 'Q');
    expect(spouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(spouse?.hiddenRelatives).toEqual(['children']);
    expect(view?.unions.find((entry) => entry.kind === 'side' && entry.familyId === 'F2')).toBeDefined();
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
    expect(spouse?.hiddenRelatives).toBeUndefined();
  });

  it('hints at hidden children of a suppressed duplicate partner union', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F'), person('X')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['X'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.some((node) => node.personId === 'X')).toBe(false);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.persons.some((node) => node.role === 'ancestor' && node.hiddenRelatives?.includes('children'))).toBe(
      true,
    );
  });

  it('hints at hidden siblings from a skipped duplicate parent union', () => {
    const persons = [person('C'), person('M', 'M'), person('P', 'F'), person('K'), person('X')];
    const families = [family('F1', ['M', 'P'], ['C', 'K']), family('F2', ['M', 'P'], ['C', 'X'])];
    const view = buildTreeGraph('C', persons, families);

    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(2);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(1);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')[0]?.familyId).toBe('F1');
    expect(view?.persons.some((node) => node.personId === 'K')).toBe(true);
    expect(view?.persons.some((node) => node.personId === 'X')).toBe(false);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hiddenRelatives).toEqual(['siblings']);
  });

  it('hints at hidden children of a skipped duplicate union', () => {
    const persons = [person('M', 'M'), person('P', 'F'), person('C'), person('K')];
    const families = [family('F1', ['M', 'P'], ['C']), family('F2', ['M', 'P'], ['K'])];
    const view = buildTreeGraph('M', persons, families);

    expect(view?.unions.filter((entry) => entry.kind === 'descendant')).toHaveLength(1);
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hiddenRelatives).toEqual(['children']);
  });

  it('adds an extra spouse of an ancestor as a side card', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], [])];
    const view = buildTreeGraph('C', persons, families);
    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(extraSpouse?.hiddenRelatives).toBeUndefined();
    expect(view?.unions.some((entry) => entry.kind === 'side' && entry.familyId === 'F2')).toBe(true);
  });

  it('hints at hidden children of an ancestor extra family', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F'), person('X')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], ['X'])];
    const view = buildTreeGraph('C', persons, families);

    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse?.hiddenRelatives).toEqual(['children']);
    expect(view?.persons.find((node) => node.personId === 'X')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2' && entry.kind === 'side')?.childKeys).toEqual([]);
  });

  it('uses the canonical duplicate side-spouse family while retaining hidden hints from the rest', () => {
    const persons = ['C', 'F', 'M', 'W', 'X', 'A', 'B'].map((id) => person(id));
    const families = [
      family('F1', ['F', 'M'], ['C']),
      family('F2', ['F', 'W'], ['X', 'A'], { createdAt: 1 }),
      family('F3', ['F', 'W'], ['X', 'B'], { createdAt: 2 }),
    ];
    const facts: FactRecord[] = [
      { id: 'D1', familyId: 'F3', type: 'MARR', date: { kind: 'exact', component: { year: 1950 } } },
    ];
    const view = buildTreeGraph('C', persons, families, 4, facts);
    const sideUnion = view?.unions.find((entry) => entry.kind === 'side');
    const father = view?.persons.find((node) => node.personId === 'F');

    expect(sideUnion?.familyId).toBe('F3');
    expect(father?.hiddenRelatives).toEqual(['children']);
    expect(view?.persons.find((node) => node.personId === 'X')).toBeUndefined();
  });

  it('preserves side-union order when the canonical duplicate is excluded by the path guard', () => {
    const persons = ['C', 'F', 'M', 'W', 'V', 'X', 'Y'].map((id) => person(id));
    const families = [
      family('F1', ['F', 'M'], ['C'], { createdAt: 0 }),
      family('F2', ['F', 'W'], ['X'], { createdAt: 1 }),
      family('F3', ['F', 'V'], [], { createdAt: 2 }),
      family('F4', ['F', 'W'], ['C', 'Y'], { createdAt: 3 }),
    ];
    const view = buildTreeGraph('C', persons, families);
    const sideUnderF1 = view?.unions
      .filter((entry) => entry.kind === 'side' && entry.key.startsWith('focus/parents:F1/p:F/side-union:'))
      .map((entry) => entry.familyId);

    expect(sideUnderF1).toEqual(['F2', 'F3']);
    expect(view?.unions.some((entry) => entry.kind === 'side' && entry.familyId === 'F4')).toBe(false);
  });

  it('does not keep an early descendant hint for a represented-family sibling shown through another branch', () => {
    const persons = ['P', 'Q', 'C', 'J', 'K', 'H'].map((id) => person(id));
    const families = [
      family('F1', ['P', 'Q'], ['C', 'J', 'K'], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['C', 'H'], { createdAt: 2 }),
      family('F4', ['J'], ['H'], { createdAt: 3 }),
    ];
    const view = buildTreeGraph('P', persons, families);
    const child = view?.persons.find((node) => node.personId === 'C');

    expect(child).toMatchObject({ role: 'descendant', generation: 1 });
    expect(child?.hiddenRelatives).toBeUndefined();
    expect(view?.persons.some((node) => node.personId === 'H' && node.role === 'descendant')).toBe(true);
  });

  it('does not keep an early ancestor hint for a hidden duplicate child that is shown as a descendant', () => {
    const persons = ['C', 'A', 'B', 'P', 'Q', 'W', 'X', 'Y', 'Z'].map((id) => person(id));
    const families = [
      family('F0', ['A', 'B'], ['C'], { createdAt: 0 }),
      family('F1', ['P', 'Q'], ['A', 'X', 'Z'], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['A', 'X', 'Y'], { createdAt: 2 }),
      family('F3', ['C', 'W'], ['Z'], { createdAt: 3 }),
    ];
    const facts: FactRecord[] = [
      { id: 'D1', familyId: 'F2', type: 'MARR', date: { kind: 'exact', component: { year: 1950 } } },
    ];
    const view = buildTreeGraph('C', persons, families, 4, facts);
    const ancestor = view?.persons.find((node) => node.personId === 'A');

    expect(ancestor).toMatchObject({ role: 'ancestor', generation: -1 });
    expect(ancestor?.hiddenRelatives).toBeUndefined();
    expect(view?.persons.some((node) => node.personId === 'Z' && node.role === 'descendant')).toBe(true);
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
    expect(child?.hiddenRelatives).toEqual(['parents']);
    expect(view?.persons.find((node) => node.personId === 'A')).toBeUndefined();
  });

  it("does not show orphan sibling cards from a descendant's other parent families", () => {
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
    expect(child?.hiddenRelatives).toEqual(['parents', 'siblings']);
    expect(view?.persons.find((node) => node.personId === 'H')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'A')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'B')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'W')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'K')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2')).toBeUndefined();
  });

  it('hints at a boundary sibling and stops above four ancestor generations', () => {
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
    expect(boundaryAnchor).toMatchObject({
      role: 'ancestor',
      generation: -4,
      hiddenRelatives: ['parents', 'siblings'],
    });
    expect(view?.persons.find((node) => node.personId === 'boundarySibling')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F5')).toBeUndefined();
    expect(view?.persons.some((node) => node.generation < -4)).toBe(false);
    expect(view?.persons.find((node) => node.personId === 'fifth1')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'fifth2')).toBeUndefined();
  });

  it('hints at a hidden boundary sibling in a parentless parent family', () => {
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

    expect(boundary).toMatchObject({ role: 'ancestor', generation: -4, hiddenRelatives: ['siblings'] });
    expect(view?.persons.find((node) => node.personId === 'boundarySibling')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F5')).toBeUndefined();
    expect(view?.persons.some((node) => node.generation < -4)).toBe(false);
  });

  it('does not hint at a boundary ancestor whose parentless parent family has no other people', () => {
    const persons = ['focus', 'p1', 'p2', 'gp1', 'gp2', 'ggp1', 'ggp2', 'gggp1', 'gggp2'].map((id) => person(id));
    const families = [
      family('F1', ['p1', 'p2'], ['focus']),
      family('F2', ['gp1', 'gp2'], ['p1']),
      family('F3', ['ggp1', 'ggp2'], ['gp1']),
      family('F4', ['gggp1', 'gggp2'], ['ggp1']),
      family('F5', [], ['gggp1']),
    ];
    const view = buildTreeGraph('focus', persons, families);
    const boundary = view?.persons.find((node) => node.personId === 'gggp1');

    expect(boundary).toMatchObject({ role: 'ancestor', generation: -4 });
    expect(boundary?.hiddenRelatives).toBeUndefined();
    expect(view?.persons.some((node) => node.generation < -4)).toBe(false);
  });

  it('does not hint at already shown people as hidden boundary siblings', () => {
    const persons = [person('A'), person('B'), person('C')];
    const families = [family('F1', ['A', 'B'], ['C']), family('F2', [], ['A', 'B'])];
    const view = buildTreeGraph('C', persons, families, 1);

    for (const personId of ['A', 'B']) {
      const ancestor = view?.persons.find((node) => node.personId === personId);
      expect(ancestor).toMatchObject({ role: 'ancestor', generation: -1 });
      expect(ancestor?.hiddenRelatives).toBeUndefined();
    }
  });

  it('does not hint at a boundary child that only closes a cycle', () => {
    const persons = [person('A'), person('B')];
    const families = [family('F1', ['A'], ['B']), family('F2', ['B'], ['A'])];
    const view = buildTreeGraph('A', persons, families, 1);
    const boundary = view?.persons.find((node) => node.personId === 'B' && node.role === 'descendant');

    expect(boundary).toMatchObject({ role: 'descendant', generation: 1 });
    expect(boundary?.hiddenRelatives).toBeUndefined();
  });

  it('shows a boundary spouse and stops below four descendant generations', () => {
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
    expect(boundary).toMatchObject({
      role: 'descendant',
      generation: 4,
      hiddenRelatives: ['parents', 'children', 'siblings'],
    });
    const spouse = view?.persons.find((node) => node.personId === 'w5');
    expect(spouse).toMatchObject({
      role: 'side',
      sideKind: 'spouse',
      generation: 4,
      sideOfKey: boundary?.key,
    });
    expect(spouse?.hiddenRelatives).toEqual(['children']);
    const boundaryUnion = view?.unions.find((entry) => entry.familyId === 'F5');
    expect(boundaryUnion).toMatchObject({ kind: 'side', partnerKeys: [boundary?.key, spouse?.key], childKeys: [] });
    expect(view?.persons.find((node) => node.personId === 'c5')).toBeUndefined();
    expect(view?.persons.some((node) => node.generation > 4)).toBe(false);

    expect(view?.persons.find((node) => node.personId === 'boundarySibling')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F6')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'otherParentA')).toBeUndefined();
    expect(view?.persons.find((node) => node.personId === 'otherParentB')).toBeUndefined();
  });

  it('does not hint at an unrepresented parentless family that only contains the child', () => {
    const persons = [person('P'), person('C')];
    const families = [family('F1', ['P'], ['C']), family('F2', [], ['C'])];
    const view = buildTreeGraph('P', persons, families);
    const child = view?.persons.find((node) => node.personId === 'C');

    expect(child).toMatchObject({ role: 'descendant', generation: 1 });
    expect(child?.hiddenRelatives).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2')).toBeUndefined();
  });

  it('hints at a hidden sibling in an unrepresented parentless family', () => {
    const persons = [person('P'), person('C'), person('H')];
    const families = [family('F1', ['P'], ['C']), family('F2', [], ['C', 'H'])];
    const view = buildTreeGraph('P', persons, families);
    const child = view?.persons.find((node) => node.personId === 'C');

    expect(child?.hiddenRelatives).toEqual(['siblings']);
    expect(view?.persons.find((node) => node.personId === 'H')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2')).toBeUndefined();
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

    expect(boundary).toMatchObject({ role: 'descendant', generation: 4, hiddenRelatives: ['children'] });
    expect(view?.persons.find((node) => node.personId === 'c5')).toBeUndefined();
  });

  it('does not hint at a boundary descendant child that is already shown under the focus person', () => {
    const persons = ['P', 'Q', 'W', 'A', 'X'].map((id) => person(id));
    const families = [
      family('F1', ['P', 'Q'], ['A', 'X'], { createdAt: 1 }),
      family('F2', ['A', 'W'], ['X'], { createdAt: 2 }),
    ];
    const view = buildTreeGraph('P', persons, families, 1);
    const boundary = view?.persons.find((node) => node.personId === 'A');
    const spouse = view?.persons.find((node) => node.personId === 'W');

    expect(boundary).toMatchObject({ role: 'descendant', generation: 1 });
    expect(boundary?.hiddenRelatives).toBeUndefined();
    expect(spouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(spouse?.hiddenRelatives).toBeUndefined();
    expect(view?.persons.some((node) => node.personId === 'X' && node.role === 'descendant')).toBe(true);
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

  it('prefers a duplicate partner family with children regardless of creation order', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('S'), person('T')];
    const emptyFirst = [
      family('F1', ['P', 'Q'], [], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['S', 'T'], { createdAt: 2 }),
    ];
    const checkRichFamily = (families: NewRecord<FamilyRecord>[], focusId: string, familyId: string): void => {
      const view = buildTreeGraph(focusId, persons, families);
      const union = view?.unions.find((entry) => entry.kind === 'descendant');
      expect(union?.familyId).toBe(familyId);
      expect(view?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
      expect(view?.persons.filter((node) => node.personId === 'T')).toHaveLength(1);
      expect(view?.persons.every((node) => node.hiddenRelatives === undefined)).toBe(true);
    };

    checkRichFamily(emptyFirst, 'P', 'F2');
    checkRichFamily(emptyFirst, 'Q', 'F2');
    checkRichFamily(
      [family('F1', ['P', 'Q'], ['S', 'T'], { createdAt: 2 }), family('F2', ['P', 'Q'], [], { createdAt: 1 })],
      'P',
      'F1',
    );
  });

  it('chooses the duplicate partner family by existing children, facts, then stable order', () => {
    const persons = [person('P', 'M'), person('Q', 'F'), person('S'), person('T'), person('U')];
    const moreChildren = buildTreeGraph('P', persons, [
      family('F1', ['P', 'Q'], ['S'], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['T', 'U'], { createdAt: 2 }),
    ]);
    expect(moreChildren?.unions.find((entry) => entry.kind === 'descendant')?.familyId).toBe('F2');
    expect(moreChildren?.persons.find((node) => node.personId === 'S')).toBeUndefined();
    expect(moreChildren?.persons.filter((node) => node.personId === 'T')).toHaveLength(1);
    expect(moreChildren?.persons.filter((node) => node.personId === 'U')).toHaveLength(1);
    expect(moreChildren?.persons.find((node) => node.key === moreChildren.focusKey)?.hiddenRelatives).toEqual([
      'children',
    ]);

    const existingOnly = buildTreeGraph('P', persons, [
      family('F1', ['P', 'Q'], ['missing'], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['S'], { createdAt: 2 }),
    ]);
    expect(existingOnly?.unions.find((entry) => entry.kind === 'descendant')?.familyId).toBe('F2');
    expect(existingOnly?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);

    const facts: FactRecord[] = [
      { id: 'D1', familyId: 'F2', type: 'MARR', date: { kind: 'exact', component: { year: 1950 } } },
    ];
    const moreFacts = buildTreeGraph(
      'P',
      persons,
      [family('F1', ['P', 'Q'], ['S'], { createdAt: 1 }), family('F2', ['P', 'Q'], ['T'], { createdAt: 2 })],
      4,
      facts,
    );
    expect(moreFacts?.unions.find((entry) => entry.kind === 'descendant')?.familyId).toBe('F2');
    expect(moreFacts?.persons.find((node) => node.personId === 'S')).toBeUndefined();
    expect(moreFacts?.persons.filter((node) => node.personId === 'T')).toHaveLength(1);

    const stable = buildTreeGraph('P', persons, [
      family('F1', ['P', 'Q'], ['T'], { createdAt: 2 }),
      family('F2', ['P', 'Q'], ['S'], { createdAt: 1 }),
    ]);
    expect(stable?.unions.find((entry) => entry.kind === 'descendant')?.familyId).toBe('F2');
    expect(stable?.persons.find((node) => node.personId === 'T')).toBeUndefined();
    expect(stable?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
  });

  it('keeps parent family rank above the duplicate content score', () => {
    const persons = [person('C'), person('P', 'M'), person('Q', 'F'), person('S')];
    const facts: FactRecord[] = [
      { id: 'D1', familyId: 'F2', type: 'MARR', date: { kind: 'exact', component: { year: 1950 } } },
    ];
    const families = [
      family('F1', ['P', 'Q'], ['C'], {
        childLinks: [{ id: 'L1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
        createdAt: 1,
      }),
      family('F2', ['P', 'Q'], ['C', 'S'], {
        childLinks: [{ id: 'L2', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'adopted' }],
        createdAt: 2,
      }),
    ];
    const view = buildTreeGraph('C', persons, families, 4, facts);
    const ancestorUnion = view?.unions.find((entry) => entry.kind === 'ancestor');

    expect(ancestorUnion?.familyId).toBe('F1');
    expect(view?.persons.find((node) => node.personId === 'S')).toBeUndefined();
    expect(view?.persons.find((node) => node.key === view.focusKey)?.hiddenRelatives).toEqual(['siblings']);
  });

  it('keeps hidden hints for uncovered duplicate children and drops them when covered', () => {
    const persons = [person('C'), person('P', 'M'), person('Q', 'F'), person('S'), person('K')];
    const different = buildTreeGraph('C', persons, [
      family('F1', ['P', 'Q'], ['C', 'S']),
      family('F2', ['P', 'Q'], ['C', 'K']),
    ]);
    expect(different?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(different?.persons.some((node) => node.personId === 'K')).toBe(false);
    expect(different?.persons.find((node) => node.key === different.focusKey)?.hiddenRelatives).toEqual(['siblings']);

    const covered = buildTreeGraph('C', persons, [
      family('F1', ['P', 'Q'], ['C', 'S', 'K']),
      family('F2', ['P', 'Q'], ['C', 'S']),
    ]);
    expect(covered?.persons.filter((node) => node.personId === 'S')).toHaveLength(1);
    expect(covered?.persons.filter((node) => node.personId === 'K')).toHaveLength(1);
    expect(covered?.persons.every((node) => node.hiddenRelatives === undefined)).toBe(true);
  });

  it('preserves chronological order of distinct partner and parent unions with different content', () => {
    const spousePersons = [person('P'), person('S1'), person('S2'), person('K')];
    const spouseView = buildTreeGraph('P', spousePersons, [
      family('F1', ['P', 'S1'], [], { createdAt: 1 }),
      family('F2', ['P', 'S2'], ['K'], { createdAt: 2 }),
    ]);
    expect(spouseView?.persons.find((node) => node.key === spouseView.focusKey)?.partnerUnionKeys).toEqual([
      'focus/union:F1',
      'focus/union:F2',
    ]);

    const parentPersons = [person('C'), person('P'), person('Q'), person('A'), person('B'), person('S')];
    const parentView = buildTreeGraph('C', parentPersons, [
      family('F1', ['P', 'Q'], ['C'], { createdAt: 1 }),
      family('F2', ['A', 'B'], ['C', 'S'], { createdAt: 2 }),
    ]);
    const ancestorFamilyIds = parentView?.unions
      .filter((entry) => entry.kind === 'ancestor')
      .map((entry) => entry.familyId);
    expect(ancestorFamilyIds).toEqual(['F1', 'F2']);
  });
  it('classifies skipped duplicate parent family children as siblings only', () => {
    const persons = [person('C'), person('P', 'M'), person('Q', 'F'), person('S'), person('K')];
    const families = [
      family('F1', ['P', 'Q'], ['C', 'S'], { createdAt: 1 }),
      family('F2', ['P', 'Q'], ['C', 'K'], { createdAt: 2 }),
    ];
    const view = buildTreeGraph('C', persons, families);
    const focus = view?.persons.find((node) => node.key === view.focusKey);

    expect(focus?.hiddenRelatives).toEqual(['siblings']);
    expect(view?.persons.some((node) => node.personId === 'K')).toBe(false);
  });

  it('classifies hidden relatives of a side sibling by kind', () => {
    const withFamily = buildTreeGraph(
      'C',
      [person('C'), person('F', 'M'), person('M', 'F'), person('S'), person('P'), person('K')],
      [family('F1', ['F', 'M'], ['C', 'S']), family('F2', ['S', 'P'], ['K'])],
    );
    const sibling = withFamily?.persons.find((node) => node.personId === 'S');
    expect(sibling).toMatchObject({ role: 'side', sideKind: 'sibling' });
    expect(sibling?.hiddenRelatives).toEqual(['children', 'spouses']);

    const withParents = buildTreeGraph(
      'C',
      [person('C'), person('F', 'M'), person('M', 'F'), person('S'), person('A'), person('B'), person('H')],
      [family('F1', ['F', 'M'], ['C', 'S']), family('F2', ['A', 'B'], ['S', 'H'])],
    );
    const halfSibling = withParents?.persons.find((node) => node.personId === 'S');
    expect(halfSibling?.hiddenRelatives).toEqual(['parents', 'siblings']);
  });

  it('classifies every hidden relative kind of a side spouse without duplicates', () => {
    const persons = ['C', 'F', 'M', 'W', 'X', 'A', 'B', 'H', 'V', 'K'].map((id) => person(id));
    const families = [
      family('F1', ['F', 'M'], ['C']),
      family('F2', ['F', 'W'], ['X']),
      family('F3', ['A', 'B'], ['W', 'H']),
      family('F4', ['W', 'V'], ['K']),
    ];
    const view = buildTreeGraph('C', persons, families);
    const spouse = view?.persons.find((node) => node.personId === 'W');

    expect(spouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(spouse?.hiddenRelatives).toEqual(['parents', 'children', 'siblings', 'spouses']);
  });

  it('ignores missing or already shown people when classifying hidden kinds', () => {
    const missing = buildTreeGraph(
      'C',
      [person('C'), person('F', 'M'), person('M', 'F'), person('S')],
      [family('F1', ['F', 'M'], ['C', 'S']), family('F2', ['S', 'missing'], ['ghost'])],
    );
    expect(missing?.persons.find((node) => node.personId === 'S')?.hiddenRelatives).toBeUndefined();

    const shown = buildTreeGraph(
      'C',
      [person('C'), person('P', 'M'), person('Q', 'F'), person('S'), person('T')],
      [family('F1', ['P', 'Q'], ['C', 'S']), family('F2', ['P', 'Q'], ['C', 'T'])],
    );
    const focus = shown?.persons.find((node) => node.key === shown.focusKey);
    expect(focus?.hiddenRelatives).toEqual(['siblings']);
    expect(shown?.persons.find((node) => node.personId === 'S')?.hiddenRelatives).toBeUndefined();
  });
});
