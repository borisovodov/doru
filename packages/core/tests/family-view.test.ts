import { describe, expect, it } from 'vitest';
import type { FamilyRecord, PersonRecord } from '../src/model/types';
import { buildFamilyView } from '../src/layout/familyView';

const person = (id: string, sex: PersonRecord['sex'] = 'U', birthYear?: number): PersonRecord => ({
  id,
  sex,
  names: [],
  facts:
    birthYear === undefined
      ? []
      : [{ id: `b-${id}`, personId: id, tag: 'BIRT', date: { kind: 'exact', component: { year: birthYear } } }],
});

const family = (
  id: string,
  partners: string[],
  children: string[],
  extra: Partial<FamilyRecord> = {},
): FamilyRecord => ({
  id,
  partners,
  children,
  ...extra,
});

describe('buildFamilyView', () => {
  it('shows both parents and a sibling next to the focus', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('S')];
    const families = [family('F1', ['F', 'M'], ['C', 'S'])];
    const view = buildFamilyView('C', persons, families);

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
      family('F1', ['A', 'B'], ['C'], { childLinks: [{ id: 'L1', childId: 'C', pedigree: 'birth' }] }),
      family('F2', ['D', 'E'], ['C'], { childLinks: [{ id: 'L2', childId: 'C', pedigree: 'adopted' }] }),
    ];
    const view = buildFamilyView('C', persons, families);

    const focus = view?.persons.filter((node) => node.personId === 'C');
    expect(focus).toHaveLength(1);
    expect(focus?.[0]?.parentUnionKeys).toEqual(['focus/parents:F1', 'focus/parents:F2']);
    expect(view?.persons.filter((node) => node.role === 'ancestor')).toHaveLength(4);
    expect(view?.unions.filter((entry) => entry.kind === 'ancestor')).toHaveLength(2);
  });

  it('keeps one focus card and side spouses for several unions', () => {
    const persons = [person('C'), person('S1', 'F'), person('S2', 'F'), person('K1'), person('K2')];
    const families = [family('F1', ['C', 'S1'], ['K1']), family('F2', ['C', 'S2'], ['K2'])];
    const view = buildFamilyView('C', persons, families);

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
    const view = buildFamilyView('P', persons, families);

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
    const view = buildFamilyView('C', persons, families);
    const sibling = view?.persons.find((node) => node.personId === 'S');
    expect(sibling?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'SS')).toBeUndefined();
  });

  it('adds an extra spouse of an ancestor as a side card', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], [])];
    const view = buildFamilyView('C', persons, families);
    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse).toMatchObject({ role: 'side', sideKind: 'spouse' });
    expect(extraSpouse?.hasHiddenRelatives).toBe(false);
    expect(view?.unions.some((entry) => entry.kind === 'side' && entry.familyId === 'F2')).toBe(true);
  });

  it('hints at hidden children of an ancestor extra family', () => {
    const persons = [person('C'), person('F', 'M'), person('M', 'F'), person('W', 'F'), person('X')];
    const families = [family('F1', ['F', 'M'], ['C']), family('F2', ['F', 'W'], ['X'])];
    const view = buildFamilyView('C', persons, families);

    const extraSpouse = view?.persons.find((node) => node.personId === 'W');
    expect(extraSpouse?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'X')).toBeUndefined();
    expect(view?.unions.find((entry) => entry.familyId === 'F2' && entry.kind === 'side')?.childKeys).toEqual([]);
  });

  it('keeps a parentless family with children visible', () => {
    const persons = [person('C')];
    const families = [family('F1', [], ['C'])];
    const view = buildFamilyView('C', persons, families);
    expect(view?.persons).toHaveLength(1);
    expect(view?.unions).toEqual([
      {
        key: 'focus/parents:F1',
        familyId: 'F1',
        kind: 'ancestor',
        partnerKeys: [],
        childKeys: ['focus'],
      },
    ]);
  });

  it('hints at additional parent families of a descendant that are not expanded', () => {
    const persons = [person('P'), person('S'), person('C'), person('A'), person('B')];
    const families = [family('F1', ['P', 'S'], ['C']), family('F2', ['A', 'B'], ['C'])];
    const view = buildFamilyView('P', persons, families);
    const child = view?.persons.find((node) => node.personId === 'C');
    expect(child?.hasHiddenRelatives).toBe(true);
    expect(view?.persons.find((node) => node.personId === 'A')).toBeUndefined();
  });

  it('stops on cycles without adding see-also edges', () => {
    const persons = [person('A'), person('B')];
    const families = [family('F1', ['A'], ['B']), family('F2', ['B'], ['A'])];
    const view = buildFamilyView('A', persons, families);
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
    const view = buildFamilyView('focus', persons, families);
    expect(new Set(view?.persons.map((node) => node.key)).size).toBe(view?.persons.length);
    expect(new Set(view?.unions.map((union) => union.key)).size).toBe(view?.unions.length);
  });
});
