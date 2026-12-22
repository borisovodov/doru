import { memo, type KeyboardEvent } from 'react';
import type { PlacedCard, TreeLayoutHiddenRelative } from '@doru/tree-layout';
import type { MessageKey } from '@doru/platform';
import type { NewRecord, PersonCounts, PersonRecord } from '@doru/domain';
import { CanvasItem } from '@doru/canvas';
import { PersonCardView } from '@doru/ui/domain';
import { nls } from '../nls';
import { CARD_HEIGHT, CARD_WIDTH } from './sizes';

const HIDDEN_RELATIVE_KEYS: Record<TreeLayoutHiddenRelative, MessageKey> = {
  parents: 'tree.canvas.hiddenParents',
  children: 'tree.canvas.hiddenChildren',
  siblings: 'tree.canvas.hiddenSiblings',
  spouses: 'tree.canvas.hiddenSpouses',
};

/** Builds the visually hidden card description from the card's hidden kinds. */
export function describeHiddenRelatives(
  hiddenRelatives: readonly TreeLayoutHiddenRelative[] | undefined,
): string | undefined {
  if (!hiddenRelatives || hiddenRelatives.length === 0) {
    return undefined;
  }
  const kinds = new Set(hiddenRelatives);
  const phrases: string[] = [];
  if (kinds.has('parents')) {
    phrases.push(nls.t(HIDDEN_RELATIVE_KEYS.parents));
  }
  if (kinds.has('children')) {
    phrases.push(nls.t(HIDDEN_RELATIVE_KEYS.children));
  }
  const hasSiblings = kinds.has('siblings');
  const hasSpouses = kinds.has('spouses');
  if (hasSiblings && hasSpouses) {
    phrases.push(nls.t('tree.canvas.hiddenSiblingsOrSpouses'));
  } else if (hasSiblings) {
    phrases.push(nls.t(HIDDEN_RELATIVE_KEYS.siblings));
  } else if (hasSpouses) {
    phrases.push(nls.t(HIDDEN_RELATIVE_KEYS.spouses));
  }
  return phrases.length > 0 ? phrases.join('; ') : undefined;
}

export interface PersonCardProps {
  card: PlacedCard;
  person: NewRecord<PersonRecord>;
  counts: PersonCounts;
  photo?: string | undefined;
  isFocus: boolean;
  selected: boolean;
  onSelect(cardKey: string): void;
  onClearSelection(): void;
  onActivate(cardKey: string): void;
}

/**
 * A positioned person card. Layout fixes its world position; the canvas owns
 * panning and cards themselves are not draggable.
 */
export const PersonCard = memo(function PersonCard({
  card,
  person,
  counts,
  photo,
  isFocus,
  selected,
  onSelect,
  onClearSelection,
  onActivate,
}: PersonCardProps) {
  const handleClick = (): void => {
    onSelect(card.key);
  };

  const handleDoubleClick = (): void => {
    onActivate(card.key);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Only the focused card itself selects on Enter/Space; descendants keep
    // their native keyboard activation.
    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
      event.preventDefault();
      onSelect(card.key);
    } else if (event.key === 'Escape') {
      onClearSelection();
    }
  };

  return (
    <CanvasItem
      x={card.x - CARD_WIDTH / 2}
      y={card.y - CARD_HEIGHT / 2}
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
    >
      <PersonCardView
        person={person}
        line={card.side}
        isFocus={isFocus}
        counts={counts}
        description={describeHiddenRelatives(card.hiddenRelatives)}
        {...(photo === undefined ? {} : { photo })}
        selected={selected}
        tabIndex={0}
        onKeyDown={handleKeyDown}
      />
    </CanvasItem>
  );
});
