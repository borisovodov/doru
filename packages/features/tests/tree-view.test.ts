import { describe, expect, it } from 'vitest';
import type { PlacedCard, PlacedHint, PlacedUnion, TreeLayoutResult } from '@doru/tree-layout';
import type { PersonRecord, NewRecord } from '@doru/domain';
import type { PersonCounts } from '../src/tree/types';
import { buildTreeView } from '../src/tree/view';

const person = (id: string): NewRecord<PersonRecord> => ({ id, names: [], sex: 'U', facts: [] });

function card(overrides: Partial<PlacedCard> = {}): PlacedCard {
  return {
    key: 'focus',
    personId: 'P1',
    role: 'focus',
    generation: 0,
    side: null,
    x: 0,
    y: 0,
    parentUnionKeys: [],
    partnerUnionKeys: [],
    ...overrides,
  };
}

function layout(overrides: Partial<TreeLayoutResult> = {}): TreeLayoutResult {
  return {
    focusKey: 'focus',
    cards: [],
    unions: [],
    hints: [],
    bands: [],
    rowHeight: 112,
    width: 360,
    height: 176,
    minX: -180,
    minY: -112,
    ...overrides,
  };
}

describe('buildTreeView', () => {
  it('passes generation bands through', () => {
    const bands = [
      { generation: -1, y: -112 },
      { generation: 0, y: 0 },
    ];
    const view = buildTreeView(layout({ bands }), [person('P1')], {}, new Map());
    expect(view.bands).toEqual(bands);
  });

  it('maps cards to persons, focus, counts and photos', () => {
    const view = buildTreeView(
      layout({
        focusKey: 'focus',
        cards: [
          card({
            key: 'focus',
            personId: 'P1',
            x: 100,
            y: 200,
          }),
        ],
      }),
      [person('P1')],
      { P1: { notes: 2, sources: 1, media: 0 } },
      new Map([['P1', 'doru-media://local/?path=photo.jpg']]),
    );

    expect(view.cards).toHaveLength(1);
    expect(view.cards[0]).toMatchObject({
      card: { key: 'focus', x: 100, y: 200 },
      person: person('P1'),
      isFocus: true,
      counts: { notes: 2, sources: 1, media: 0 },
      photo: 'doru-media://local/?path=photo.jpg',
    });
  });

  it('substitutes a fallback person and default counts for unknown ids', () => {
    const view = buildTreeView(layout({ cards: [card({ key: 'ghost', personId: 'MISSING' })] }), [], {}, new Map());

    expect(view.cards[0]).toMatchObject({
      person: { id: 'MISSING', names: [], sex: 'U', facts: [] },
      isFocus: false,
      counts: { notes: 0, sources: 0, media: 0 } satisfies PersonCounts,
    });
    expect(view.cards[0]?.photo).toBeUndefined();
  });

  it('passes the precomputed unions through unchanged', () => {
    const union: PlacedUnion = {
      key: 'F1',
      familyId: 'F1',
      kind: 'descendant',
      partnerKeys: ['focus'],
      childKeys: [],
      anchor: { x: 0, y: 0 },
    };
    const view = buildTreeView(layout({ unions: [union] }), [], {}, new Map());
    expect(view.unions).toEqual([union]);
  });

  it('passes the precomputed hints through unchanged', () => {
    const hint: PlacedHint = {
      key: 'left:focus',
      direction: 'left',
      cardKeys: ['focus'],
      from: { x: -90, y: 0 },
      lineEnd: { x: -112, y: 0 },
      head: [
        { x: -120, y: 0 },
        { x: -112, y: -4.5 },
        { x: -112, y: 4.5 },
      ],
    };
    const view = buildTreeView(layout({ hints: [hint] }), [], {}, new Map());
    expect(view.hints).toEqual([hint]);
  });
});
