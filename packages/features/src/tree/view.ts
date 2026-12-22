import type { PlacedCard, PlacedHint, PlacedUnion, TreeLayoutBand, TreeLayoutResult } from '@doru/tree-layout';
import type { NewRecord, PersonRecord } from '@doru/domain';
import type { PersonCounts } from './types';

interface TreeCardView {
  card: PlacedCard;
  person: NewRecord<PersonRecord>;
  photo?: string;
  isFocus: boolean;
  counts: PersonCounts;
}

export interface TreeView {
  bands: TreeLayoutBand[];
  cards: TreeCardView[];
  unions: PlacedUnion[];
  hints: PlacedHint[];
}

const EMPTY_COUNTS: PersonCounts = { notes: 0, sources: 0, media: 0 };

const fallbackPerson = (id: string): NewRecord<PersonRecord> => ({ id, names: [], sex: 'U', facts: [] });

/**
 * Maps the pure layout to render data. Selection and interaction state stay
 * in the canvas component; this is only the domain-to-view projection.
 */
export function buildTreeView(
  layout: TreeLayoutResult,
  persons: readonly NewRecord<PersonRecord>[],
  counts: Record<string, PersonCounts>,
  photos: ReadonlyMap<string, string>,
): TreeView {
  const personById = new Map(persons.map((person) => [person.id, person]));
  const cards = layout.cards.map((card): TreeCardView => {
    const photo = photos.get(card.personId);
    return {
      card,
      person: personById.get(card.personId) ?? fallbackPerson(card.personId),
      ...(photo === undefined ? {} : { photo }),
      isFocus: card.key === layout.focusKey,
      counts: counts[card.personId] ?? EMPTY_COUNTS,
    };
  });
  return { bands: layout.bands, cards, unions: layout.unions, hints: layout.hints };
}
