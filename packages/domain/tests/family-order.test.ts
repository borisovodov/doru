import { describe, expect, it } from 'vitest';
import {
  compareFamilyPartners,
  compareFamilyUnions,
  sortFamilyLinks,
  type FactRecord,
  type FamilyRecord,
  type PersonRecord,
} from '../src';

function person(id: string, overrides: Partial<PersonRecord> & { birth?: number; name?: string } = {}): PersonRecord {
  const { birth, name, ...rest } = overrides;
  return {
    id,
    sex: 'U',
    names: name === undefined ? [] : [{ id: `${id}-n`, givenName: name }],
    facts:
      birth === undefined
        ? []
        : [{ id: `${id}-b`, personId: id, tag: 'BIRT', date: { kind: 'exact', component: { year: birth } } }],
    ...rest,
  };
}

function family(overrides: Partial<FamilyRecord> = {}): FamilyRecord {
  return { id: 'F1', partners: [], children: [], ...overrides };
}

function fact(id: string, familyId: string, tag: string, year: number | undefined): FactRecord {
  return {
    id,
    familyId,
    tag,
    ...(year !== undefined ? { date: { kind: 'exact' as const, component: { year } } } : {}),
  };
}

describe('family link order', () => {
  it('orders partners by sex, birth, name and id', () => {
    const people = new Map([
      ['F', person('F', { sex: 'F', birth: 1800 })],
      ['M-young', person('M-young', { sex: 'M', birth: 1900, name: 'Young' })],
      ['M-old', person('M-old', { sex: 'M', birth: 1800, name: 'Old' })],
      ['U', person('U', { sex: 'U', name: 'Unknown' })],
    ]);
    const links = [...people.keys()].map((personId) => ({ id: personId, personId }));
    links.sort((a, b) => compareFamilyPartners(a, b, people));
    expect(links.map((link) => link.personId)).toEqual(['M-old', 'M-young', 'F', 'U']);
  });

  it('falls back to the birth date when the sort hint is opaque', () => {
    const hinted: PersonRecord = {
      id: 'hinted',
      sex: 'U',
      names: [],
      facts: [
        {
          id: 'hinted-b',
          personId: 'hinted',
          tag: 'BIRT',
          date: { kind: 'exact', component: { year: 1900 } },
          sortDate: { kind: 'exact', calendar: '_CUSTOM', component: { year: 2000 } },
        },
      ],
    };
    const later = person('later', { birth: 1950 });
    const links = [
      { id: 'hinted', personId: 'hinted' },
      { id: 'later', personId: 'later' },
    ];
    links.sort((a, b) =>
      compareFamilyPartners(
        a,
        b,
        new Map([
          ['hinted', hinted],
          ['later', later],
        ]),
      ),
    );
    expect(links.map((link) => link.personId)).toEqual(['hinted', 'later']);
  });
  it('orders children by birth with the unknown last', () => {
    const people = new Map([
      ['B', person('B', { birth: 1900, name: 'B' })],
      ['A', person('A', { birth: 1900, name: 'A' })],
      ['C', person('C', { birth: 1880, name: 'C' })],
      ['U', person('U', { name: 'U' })],
    ]);
    const sorted = sortFamilyLinks(
      family({
        children: ['U', 'B', 'A', 'C'],
        childLinks: ['U', 'B', 'A', 'C'].map((childId) => ({ id: childId, childId })),
      }),
      people,
    );
    expect(sorted.children).toEqual(['C', 'A', 'B', 'U']);
  });

  it('keeps disproven child links out of the flat projection but in the links', () => {
    const sorted = sortFamilyLinks(
      family({
        childLinks: [
          { id: 'C1', childId: 'C1', status: 'disproven' },
          { id: 'C2', childId: 'C2' },
        ],
      }),
      new Map([
        ['C1', person('C1', { birth: 1900, name: 'One' })],
        ['C2', person('C2', { birth: 1901, name: 'Two' })],
      ]),
    );
    expect(sorted.childLinks?.map((link) => link.id)).toEqual(['C1', 'C2']);
    expect(sorted.children).toEqual(['C2']);
  });
});

describe('family union order', () => {
  it('prefers a dated MARR, then another dated event, then creation time', () => {
    const marriage = family({ id: 'M', createdAt: 3 });
    const divorce = family({ id: 'D', createdAt: 2 });
    const dateless = family({ id: 'N', createdAt: 1 });
    const facts = new Map<string, FactRecord[]>([
      ['M', [fact('f1', 'M', 'DIV', 1950), fact('f2', 'M', 'MARR', 1940)]],
      ['D', [fact('f3', 'D', 'DIV', 1930)]],
      ['N', []],
    ]);
    const sorted = [dateless, marriage, divorce].sort((a, b) => compareFamilyUnions(a, b, facts));
    expect(sorted.map((entry) => entry.id)).toEqual(['D', 'M', 'N']);
  });

  it('ignores family attributes when choosing the fallback event date', () => {
    const attributes = family({ id: 'A' });
    const events = family({ id: 'E' });
    const facts = new Map<string, FactRecord[]>([
      ['A', [fact('a1', 'A', 'NCHI', 1800), fact('a2', 'A', 'DIV', 1950)]],
      ['E', [fact('e1', 'E', 'DIV', 1900)]],
    ]);
    expect([attributes, events].sort((a, b) => compareFamilyUnions(a, b, facts)).map((entry) => entry.id)).toEqual([
      'E',
      'A',
    ]);
  });
  it('falls back to creation time and id when no dated event exists', () => {
    const later = family({ id: 'B', createdAt: 2 });
    const earlier = family({ id: 'A', createdAt: 1 });
    expect([later, earlier].sort((a, b) => compareFamilyUnions(a, b, new Map()))).toEqual([earlier, later]);
  });
});
