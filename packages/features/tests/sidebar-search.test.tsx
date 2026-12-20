import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { FactRecord, PersonRecord, NewRecord } from '@doru/domain';
import { SidebarSearch } from '../src/sidebar/SidebarSearch';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const person: NewRecord<PersonRecord> = {
  id: 'p1',
  sex: 'U',
  names: [
    {
      id: 'n1',
      givenName: 'Ivan',
      surname: 'Ivanov',
      nickname: 'Vanya',
    },
  ],
  facts: [],
};

function renderSearch(facts: FactRecord[] = []) {
  renderUi(
    <SidebarSearch
      persons={[person]}
      families={[]}
      sources={[]}
      facts={facts}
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

describe('SidebarSearch ordering', () => {
  it('sorts people before the per-group limit', () => {
    const surnames = ['G', 'A', 'F', 'B', 'E', 'C', 'D'];
    const persons: NewRecord<PersonRecord>[] = surnames.map((surname, index) => ({
      id: `p${index}`,
      sex: 'U',
      names: [{ id: `n${index}`, givenName: 'Ivan', surname }],
      facts: [],
    }));
    renderUi(
      <SidebarSearch
        persons={persons}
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

    fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.search.field') }), {
      target: { value: 'Ivan' },
    });
    const titles = screen.getAllByText(/^Ivan [A-G]$/).map((node) => node.textContent);
    expect(titles).toEqual(['Ivan A', 'Ivan B', 'Ivan C', 'Ivan D', 'Ivan E', 'Ivan F']);
  });
});

describe('SidebarSearch person names', () => {
  it('matches the rebuilt display name across GIVN and SURN', () => {
    const field = renderSearch();
    fireEvent.change(field, { target: { value: 'Ivan Ivanov' } });
    expect(screen.getByText('Ivan Ivanov')).toBeInTheDocument();
  });

  it('still matches an individual nickname field', () => {
    const field = renderSearch();
    fireEvent.change(field, { target: { value: 'Vanya' } });
    expect(screen.getByText('Ivan Ivanov')).toBeInTheDocument();
  });

  it('shows the fact owner when the fact has no value', () => {
    const fact: FactRecord = { id: 'f1', personId: 'p1', type: 'BIRT' };
    const field = renderSearch([fact]);
    fireEvent.change(field, { target: { value: nls.t('features.tree.fact.type.BIRT') } });
    expect(screen.getByText(nls.t('features.tree.fact.type.BIRT'))).toBeInTheDocument();
    expect(screen.getByText('Ivan Ivanov')).toBeInTheDocument();
  });
});
