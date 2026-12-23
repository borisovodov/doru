import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, RepositoryRecord, SourceRecord } from '@doru/domain';
import { SidebarFamilies } from '../src/sidebar/SidebarFamilies';
import { SidebarMedia } from '../src/sidebar/SidebarMedia';
import { SidebarPlaces } from '../src/sidebar/SidebarPlaces';
import { SidebarSources } from '../src/sidebar/SidebarSources';
import { RepositoryList } from '../src/sidebar/RegistryLists';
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

function family(id: string, partners: string[]): FamilyRecord {
  return { id, partners, children: [], createdAt: 0, updatedAt: 0 };
}

function rowTexts(): string[] {
  return screen.getAllByRole('button').map((button) => button.textContent);
}

describe('sidebar alphabetical order', () => {
  it('sorts families by partner name fields', () => {
    renderUi(
      <SidebarFamilies
        families={[family('F1', ['P1', 'P2']), family('F2', ['P3', 'P4'])]}
        persons={[
          person('P1', 'Petrov', 'Ivan'),
          person('P2', 'Ivanova', 'Maria'),
          person('P3', 'Abramov', 'Boris'),
          person('P4', 'Abramova', 'Anna'),
        ]}
        facts={[]}
        onOpenFamily={vi.fn()}
      />,
    );

    const rows = rowTexts();
    expect(rows[0]).toContain('Boris Abramov');
    expect(rows[1]).toContain('Ivan Petrov');
  });

  it('sorts places by their display name', () => {
    renderUi(
      <SidebarPlaces
        places={[
          { id: 'PL1', place: 'Moscow' },
          { id: 'PL2', place: 'Abramovo' },
        ]}
        onOpenPlace={vi.fn()}
      />,
    );

    const rows = rowTexts();
    expect(rows[0]).toContain('Abramovo');
    expect(rows[1]).toContain('Moscow');
  });

  it('breaks equal-label ties by raw id', () => {
    const onOpenPlace = vi.fn();
    renderUi(
      <SidebarPlaces
        places={[
          { id: 'a1b01000-0000-4000-8000-000000000000', place: 'Moscow' },
          { id: 'a01b1000-0000-4000-8000-000000000000', place: 'Moscow' },
        ]}
        onOpenPlace={onOpenPlace}
      />,
    );

    const first = screen.getAllByRole('button')[0];
    if (first === undefined) {
      throw new Error('Expected a place row');
    }
    fireEvent.click(first);
    expect(onOpenPlace).toHaveBeenCalledWith('a01b1000-0000-4000-8000-000000000000');
  });

  it('sorts media by visible label with the untitled placeholder', () => {
    renderUi(
      <SidebarMedia
        persons={[]}
        onOpenMedia={vi.fn()}
        media={[
          { id: 'M1', path: 'media/zeta.jpg', absolutePath: '/demo/zeta.jpg' },
          { id: 'M2', title: 'Alpha', path: 'media/alpha.jpg', absolutePath: '/demo/alpha.jpg' },
        ]}
      />,
    );

    const rows = rowTexts();
    expect(rows[0]).toContain('Alpha');
    expect(rows[1]).toContain('Untitled media');
  });

  it('sorts sources by visible label with the untitled placeholder in place', () => {
    const source = (id: string, title: string | undefined): SourceRecord => ({
      id,
      ...(title === undefined ? {} : { title }),
      createdAt: 0,
      updatedAt: 0,
    });
    renderUi(
      <SidebarSources
        sources={[source('S1', undefined), source('S2', 'Zeta'), source('S3', 'Alpha')]}
        citations={[]}
        onOpenSource={vi.fn()}
      />,
    );

    const rows = rowTexts();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('Alpha');
    expect(rows[1]).toContain('Untitled source');
    expect(rows[2]).toContain('Zeta');
  });

  it('sorts repositories by name', () => {
    const repository = (id: string, name: string): RepositoryRecord => ({
      id,
      name,
      createdAt: 0,
      updatedAt: 0,
    });
    renderUi(
      <RepositoryList
        repositories={[repository('R1', 'Zeta archive'), repository('R2', 'Alpha archive')]}
        onOpenRepository={vi.fn()}
      />,
    );

    const rows = rowTexts();
    expect(rows[0]).toContain('Alpha archive');
    expect(rows[1]).toContain('Zeta archive');
  });
});
