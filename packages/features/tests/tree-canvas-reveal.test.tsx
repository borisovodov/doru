import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, RelativeIntent } from '@doru/domain';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
import { nls } from '../src/nls';
import { CARD_WIDTH } from '../src/tree/sizes';
import { renderUi, stubApi } from '../../../test/ui/harness';

const pat: PersonRecord = {
  id: 'person-pat',
  sex: 'M',
  names: [
    {
      id: 'name-pat',
      pieces: [
        { id: 'name-pat-GIVN0', kind: 'GIVN' as const, value: 'Pat', position: 0 },
        { id: 'name-pat-SURN1', kind: 'SURN' as const, value: 'Anchor', position: 1 },
      ],
    },
  ],
  facts: [],
};

const sam: PersonRecord = {
  id: 'person-sam',
  sex: 'F',
  names: [
    {
      id: 'name-sam',
      pieces: [
        { id: 'name-sam-GIVN0', kind: 'GIVN' as const, value: 'Sam', position: 0 },
        { id: 'name-sam-SURN1', kind: 'SURN' as const, value: 'First', position: 1 },
      ],
    },
  ],
  facts: [],
};

const sky: PersonRecord = {
  id: 'person-sky',
  sex: 'F',
  names: [
    {
      id: 'name-sky',
      pieces: [
        { id: 'name-sky-GIVN0', kind: 'GIVN' as const, value: 'Sky', position: 0 },
        { id: 'name-sky-SURN1', kind: 'SURN' as const, value: 'Second', position: 1 },
      ],
    },
  ],
  facts: [],
};

const firstUnion: FamilyRecord = { id: 'family-first', partners: [pat.id, sam.id], children: [] };
const secondUnion: FamilyRecord = { id: 'family-second', partners: [pat.id, sky.id], children: [] };

const PAT_NAME = 'Pat Anchor';
const SAVED_NAME = 'Robin Reveal';
const CHILD_WITH = nls.t('tree.canvas.relative.childWith');

/** The overlay's inline `left`, which follows the selected card's center. */
function menuLeft(): number {
  const overlay = screen
    .getByRole('button', { name: nls.t('tree.canvas.addRelative') })
    .closest<HTMLElement>('[data-canvas-overlay]');
  if (overlay === null) {
    throw new Error('the menu trigger is not inside a canvas overlay');
  }
  return Number.parseFloat(overlay.style.left);
}

/** The selected anchor's world center, read from its fixed-size canvas item. */
function cardCenterX(name: string): number {
  const item = screen.getByRole('group', { name }).parentElement;
  if (item === null) {
    throw new Error(`${name} is not inside a canvas item`);
  }
  return Number.parseFloat(item.style.left) + CARD_WIDTH / 2;
}

function Harness() {
  const [persons, setPersons] = useState<PersonRecord[]>([pat, sam, sky]);
  const [families, setFamilies] = useState<FamilyRecord[]>([firstUnion, secondUnion]);
  const [api] = useState<TreeCanvasApi>(() => {
    // A plain cell keeps the committed write available to the retry.
    const savedPerson: { person: PersonRecord | null } = { person: null };
    return stubApi<TreeCanvasApi>({
      addPerson: vi.fn(async () => undefined),
      // The relative write commits, but the snapshot reload that follows it
      // fails, leaving the saved person out of the canvas for now.
      addRelative: vi.fn(async (_intent: RelativeIntent, person: PersonRecord) => {
        savedPerson.person = person;
        return { refreshFailed: true, isLatestWrite: true };
      }),
      // Retry publishes the missed snapshot: the saved person and the new
      // union the write created now reach the canvas.
      refreshTree: vi.fn(async () => {
        const saved = savedPerson.person;
        if (saved !== null) {
          savedPerson.person = null;
          setPersons((current) => [...current, saved]);
          setFamilies((current) => [...current, { id: 'family-saved', partners: [pat.id, saved.id], children: [] }]);
        }
        return true;
      }),
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    });
  });

  return <TreeCanvas persons={persons} families={families} api={api} focusPersonId={pat.id} onFocusPerson={vi.fn()} />;
}

describe('TreeCanvas pending reveal', () => {
  it('does not move an open menu to a person revealed by a stale-view retry', async () => {
    renderUi(<Harness />);

    fireEvent.click(screen.getByRole('group', { name: PAT_NAME }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') }));

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.given')), { target: { value: 'Robin' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.surname')), { target: { value: 'Reveal' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(screen.getByText(nls.t('features.tree.viewRefreshFailed'))).toBeInTheDocument());

    // Two spouse families make the Child row open a family submenu.
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    expect(screen.getByRole('menu', { name: CHILD_WITH })).toBeInTheDocument();
    expect(menuLeft()).toBeCloseTo(cardCenterX(PAT_NAME));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));

    await waitFor(() => expect(screen.getByRole('group', { name: SAVED_NAME })).toBeInTheDocument());
    expect(screen.queryByText(nls.t('features.tree.viewRefreshFailed'))).not.toBeInTheDocument();

    // The menu still belongs to Pat; the retry must not reveal Robin over it.
    expect(screen.getByRole('menu', { name: CHILD_WITH })).toBeInTheDocument();
    expect(menuLeft()).toBeCloseTo(cardCenterX(PAT_NAME));
  });
});
