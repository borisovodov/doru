import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { PersonRecord } from '@doru/domain';
import { SidebarSearch } from '../src/sidebar/SidebarSearch';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const person: PersonRecord = {
  id: 'p1',
  sex: 'U',
  names: [
    {
      id: 'n1',
      pieces: [
        { id: 'n1-givn', kind: 'GIVN', value: 'Ivan', position: 0 },
        { id: 'n1-surn', kind: 'SURN', value: 'Ivanov', position: 1 },
        { id: 'n1-nick', kind: 'NICK', value: 'Vanya', position: 2 },
      ],
    },
  ],
  facts: [],
};

function renderSearch() {
  renderUi(
    <SidebarSearch
      persons={[person]}
      families={[]}
      sources={[]}
      facts={[]}
      places={[]}
      focusNonce={0}
      onOpenPerson={vi.fn()}
      onOpenFamily={vi.fn()}
      onOpenSource={vi.fn()}
      onOpenPlace={vi.fn()}
    />,
  );
  return screen.getByRole('textbox', { name: nls.t('features.search.field') });
}

describe('SidebarSearch person names', () => {
  it('matches the rebuilt display name across GIVN and SURN', () => {
    const field = renderSearch();
    fireEvent.change(field, { target: { value: 'Ivan Ivanov' } });
    expect(screen.getByText('Ivan Ivanov')).toBeInTheDocument();
  });

  it('still matches an individual nickname piece', () => {
    const field = renderSearch();
    fireEvent.change(field, { target: { value: 'Vanya' } });
    expect(screen.getByText('Ivan Ivanov')).toBeInTheDocument();
  });
});
