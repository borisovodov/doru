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
