import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { PersonList } from '../src/domain/person/PersonList';
import { renderUi } from '../../../test/ui/harness';

const ada = {
  id: 'P1',
  names: [
    {
      id: 'N1',
      givenName: 'Ada',
      surname: 'Lovelace',
    },
  ],
  sex: 'F' as const,
  facts: [],
};

describe('PersonList', () => {
  it('uses the primary media URL in the avatar when one exists', () => {
    const { container } = renderUi(
      <PersonList
        persons={[ada]}
        onOpen={vi.fn()}
        photos={new Map([['P1', 'doru-media://local/?path=%2Fmedia%2Fada.jpg']])}
      />,
    );

    expect(screen.getByRole('button', { name: /Ada Lovelace/ })).toBeInTheDocument();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('doru-media://local/?path=%2Fmedia%2Fada.jpg');
  });

  it('falls back to initials without a photo', () => {
    const { container } = renderUi(<PersonList persons={[ada]} onOpen={vi.fn()} />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('AL')).toBeInTheDocument();
  });
});
