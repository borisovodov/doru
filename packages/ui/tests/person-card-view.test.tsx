import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { PersonCardView } from '../src/domain/person/PersonCardView';
import { renderUi } from '../../../test/ui/harness';

const person: NewRecord<PersonRecord> = {
  id: 'P1',
  sex: 'M',
  names: [
    {
      id: 'N1',
      givenName: 'Ivan',
      surname: 'Ivanov',
    },
  ],
  facts: [],
};

const counts = { notes: 0, sources: 0, media: 0 };

describe('PersonCardView description', () => {
  it('links the card to its visually hidden description', () => {
    renderUi(
      <PersonCardView person={person} line={null} isFocus={false} counts={counts} description="Has hidden parents" />,
    );

    const group = screen.getByRole('group', { name: 'Ivan Ivanov' });
    const describedBy = group.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(describedBy ? document.getElementById(describedBy)?.textContent : null).toBe('Has hidden parents');
  });

  it('does not add a description attribute or hidden text without a description', () => {
    renderUi(<PersonCardView person={person} line={null} isFocus={false} counts={counts} />);

    const group = screen.getByRole('group', { name: 'Ivan Ivanov' });
    expect(group).not.toHaveAttribute('aria-describedby');
    expect(group.querySelector('[id]')).toBeNull();
  });
});
