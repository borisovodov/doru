import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { PersonRecord } from '@doru/domain';
import { nls } from '@doru/workbench';
import { SidebarView } from '../src/renderer/src/components/SidebarView';
import { renderUi } from '../../../test/ui/harness';

function person(id: string, surname: string, givenName: string): PersonRecord {
  return {
    id,
    sex: 'U',
    names: [{ id: `${id}-n`, surname, givenName }],
    facts: [],
    createdAt: 0,
    updatedAt: 0,
  };
}

function renderPeople(persons: PersonRecord[]) {
  renderUi(
    <SidebarView
      activeView="people"
      canCreate
      searchFocusNonce={0}
      activeTabId={null}
      persons={persons}
      families={[]}
      facts={[]}
      sources={[]}
      media={[]}
      citations={[]}
      places={[]}
      repositories={[]}
      addresses={[]}
      tasks={[]}
      targetPhotos={new Map()}
      onOpenPerson={vi.fn()}
      onOpenMedia={vi.fn()}
      onOpenFamily={vi.fn()}
      onOpenSource={vi.fn()}
      onOpenPlace={vi.fn()}
      onOpenRepository={vi.fn()}
      onNewPerson={vi.fn()}
      onNewPlace={vi.fn()}
      onNewMedia={vi.fn()}
      onNewMediaUrl={vi.fn(async () => undefined)}
      onNewSource={vi.fn()}
      onNewRepository={vi.fn()}
      onOpenTask={vi.fn()}
      onNewTask={vi.fn()}
    />,
  );
  return within(screen.getByRole('list')).getAllByRole('button');
}

describe('SidebarView people order', () => {
  it('sorts people by surname and given name', () => {
    const rows = renderPeople([
      person('P1', 'Ivanov', 'Ivan'),
      person('P2', 'Yablokova', 'Anna'),
      person('P3', 'Abramov', 'Boris'),
    ]);
    expect(rows[0]?.textContent).toContain('Boris Abramov');
    expect(rows[1]?.textContent).toContain('Ivan Ivanov');
    expect(rows[2]?.textContent).toContain('Anna Yablokova');
  });

  it('sorts before applying the people list limit', () => {
    const persons = Array.from({ length: 501 }, (_, index) => person(`P${index}`, 'Ivanov', `Person ${500 - index}`));
    const rows = renderPeople(persons);
    expect(rows).toHaveLength(500);
    expect(rows[0]?.textContent).toContain('Person 0');
    expect(rows[499]?.textContent).toContain('Person 499');
    expect(screen.getByText(nls.t('tree.people.listLimit', 500, 501))).toBeInTheDocument();
  });
});
