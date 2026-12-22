import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { PersonRecord, NewRecord } from '@doru/domain';
import type { PlacedCard } from '@doru/tree-layout';
import { PersonCard, describeHiddenRelatives } from '../src/tree/PersonCard';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const person: NewRecord<PersonRecord> = {
  id: 'P1',
  sex: 'F',
  names: [
    {
      id: 'N1',
      givenName: 'Ada',
      surname: 'Lovelace',
    },
  ],
  facts: [],
};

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

describe('describeHiddenRelatives', () => {
  it('joins distinct kind phrases in a stable order', () => {
    expect(describeHiddenRelatives(['parents', 'children'])).toBe(
      `${nls.t('tree.canvas.hiddenParents')}; ${nls.t('tree.canvas.hiddenChildren')}`,
    );
  });

  it('collapses siblings and spouses into one phrase', () => {
    expect(describeHiddenRelatives(['siblings', 'spouses'])).toBe(nls.t('tree.canvas.hiddenSiblingsOrSpouses'));
  });

  it('returns undefined for an empty or missing list', () => {
    expect(describeHiddenRelatives(undefined)).toBeUndefined();
    expect(describeHiddenRelatives([])).toBeUndefined();
  });
});

describe('PersonCard accessible description', () => {
  it('describes hidden relatives without changing the accessible name', () => {
    renderUi(
      <PersonCard
        card={card({ hiddenRelatives: ['parents', 'children'] })}
        person={person}
        counts={{ notes: 0, sources: 0, media: 0 }}
        isFocus
        selected={false}
        onSelect={vi.fn()}
        onClearSelection={vi.fn()}
        onActivate={vi.fn()}
      />,
    );

    const group = screen.getByRole('group', { name: 'Ada Lovelace' });
    const describedBy = group.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const description = describedBy ? document.getElementById(describedBy) : null;
    expect(description?.textContent).toBe(
      `${nls.t('tree.canvas.hiddenParents')}; ${nls.t('tree.canvas.hiddenChildren')}`,
    );
  });

  it('omits the attribute and hidden text without hidden relatives', () => {
    renderUi(
      <PersonCard
        card={card()}
        person={person}
        counts={{ notes: 0, sources: 0, media: 0 }}
        isFocus
        selected={false}
        onSelect={vi.fn()}
        onClearSelection={vi.fn()}
        onActivate={vi.fn()}
      />,
    );

    const group = screen.getByRole('group', { name: 'Ada Lovelace' });
    expect(group).not.toHaveAttribute('aria-describedby');
    expect(group.querySelector('[id]')).toBeNull();
    expect(screen.queryByText(nls.t('tree.canvas.hiddenChildren'))).not.toBeInTheDocument();
  });
});
