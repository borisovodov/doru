import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, RelativeIntent, NewRecord } from '@doru/domain';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
import { nls } from '../src/nls';
import { CARD_WIDTH } from '../src/tree/sizes';
import { renderUi, stubApi } from '../../../test/ui/harness';

const pat: NewRecord<PersonRecord> = {
  id: 'person-pat',
  sex: 'M',
  names: [
    {
      id: 'name-pat',
      givenName: 'Pat',
      surname: 'Anchor',
    },
  ],
  facts: [],
};

const sam: NewRecord<PersonRecord> = {
  id: 'person-sam',
  sex: 'F',
  names: [
    {
      id: 'name-sam',
      givenName: 'Sam',
      surname: 'First',
    },
  ],
  facts: [],
};

const sky: NewRecord<PersonRecord> = {
  id: 'person-sky',
  sex: 'F',
  names: [
    {
      id: 'name-sky',
      givenName: 'Sky',
      surname: 'Second',
    },
  ],
  facts: [],
};

const firstUnion: NewRecord<FamilyRecord> = { id: 'family-first', partners: [pat.id, sam.id], children: [] };
const secondUnion: NewRecord<FamilyRecord> = { id: 'family-second', partners: [pat.id, sky.id], children: [] };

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
  const [persons, setPersons] = useState<NewRecord<PersonRecord>[]>([pat, sam, sky]);
  const [families, setFamilies] = useState<NewRecord<FamilyRecord>[]>([firstUnion, secondUnion]);
  const [api] = useState<TreeCanvasApi>(() => {
    // A plain cell keeps the committed write available to the retry.
    const savedPerson: { person: NewRecord<PersonRecord> | null } = { person: null };
    return stubApi<TreeCanvasApi>({
      addPerson: vi.fn(async () => undefined),
      // The relative write commits, but the snapshot reload that follows it
      // fails, leaving the saved person out of the canvas for now.
      addRelative: vi.fn(async (_intent: RelativeIntent, person: NewRecord<PersonRecord>) => {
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

interface PendingSave {
  intent: RelativeIntent;
  person: NewRecord<PersonRecord>;
  complete(isLatestWrite: boolean): void;
}

function OverlapHarness({ onFocusPerson }: { onFocusPerson: (personId: string) => void }) {
  const [persons, setPersons] = useState<NewRecord<PersonRecord>[]>([pat]);
  const [families, setFamilies] = useState<NewRecord<FamilyRecord>[]>([]);
  const [api] = useState<TreeCanvasApi>(() =>
    stubApi<TreeCanvasApi>({
      addRelative: vi.fn(
        (intent: RelativeIntent, person: NewRecord<PersonRecord>) =>
          new Promise<{ refreshFailed: boolean; isLatestWrite: boolean }>((resolve) => {
            pendingSaves.push({
              intent,
              person,
              complete(isLatestWrite) {
                setFamilies((current) => [
                  ...current,
                  intent.relation === 'parent'
                    ? { id: 'family-parent', partners: [person.id], children: [pat.id] }
                    : { id: 'family-child', partners: [pat.id], children: [person.id] },
                ]);
                setPersons((current) => [...current, person]);
                resolve({ refreshFailed: false, isLatestWrite });
              },
            });
          }),
      ),
      refreshTree: vi.fn(async () => true),
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    }),
  );
  return (
    <TreeCanvas persons={persons} families={families} api={api} focusPersonId={pat.id} onFocusPerson={onFocusPerson} />
  );
}

let pendingSaves: PendingSave[] = [];

function openRelativeDraft(relation: 'parent' | 'child'): HTMLElement {
  fireEvent.click(screen.getByRole('group', { name: PAT_NAME }));
  fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
  fireEvent.click(
    screen.getByRole('menuitem', {
      name: nls.t(relation === 'parent' ? 'tree.canvas.relative.parent' : 'tree.canvas.relative.child'),
    }),
  );
  fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
  return screen.getByRole('form', {
    name: nls.t(relation === 'parent' ? 'tree.canvas.addParent' : 'tree.canvas.addChild'),
  });
}

function fillDraft(form: HTMLElement, given: string, surname: string): void {
  fireEvent.change(within(form).getByLabelText(nls.t('features.tree.field.given')), { target: { value: given } });
  fireEvent.change(within(form).getByLabelText(nls.t('features.tree.field.surname')), { target: { value: surname } });
}

describe('TreeCanvas overlapping draft saves', () => {
  it('applies the latest saved person reveal after the remaining draft closes', async () => {
    pendingSaves = [];
    renderUi(<OverlapHarness onFocusPerson={vi.fn()} />);

    const parentForm = openRelativeDraft('parent');
    fillDraft(parentForm, 'Zed', 'Parent');
    const childForm = openRelativeDraft('child');
    fillDraft(childForm, 'Amy', 'Child');

    fireEvent.submit(parentForm);
    fireEvent.submit(childForm);
    await waitFor(() => expect(pendingSaves).toHaveLength(2));
    const parentSave = pendingSaves.find((save) => save.intent.relation === 'parent');
    const childSave = pendingSaves.find((save) => save.intent.relation === 'child');
    expect(parentSave).toBeDefined();
    expect(childSave).toBeDefined();

    // The newer child write completes while the older parent draft is still open.
    await act(async () => {
      childSave?.complete(true);
    });
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: nls.t('tree.canvas.addChild') })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('form', { name: nls.t('tree.canvas.addParent') })).toBeInTheDocument();
    // The child reveal must wait: the focused anchor stays selected while the
    // parent draft is open, so the selected non-focus toolbar is not shown.
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.focusPerson') })).not.toBeInTheDocument();

    // The older write finishes last and must not swallow the newer reveal.
    await act(async () => {
      parentSave?.complete(false);
    });
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: nls.t('tree.canvas.addParent') })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.getByRole('group', { name: 'Amy Child' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    const menu = screen.getByRole('menu', { name: nls.t('tree.canvas.addRelative') });
    const describedBy = menu.getAttribute('aria-describedby');
    expect(describedBy ? document.getElementById(describedBy)?.textContent : null).toBe('Amy Child');
  });
});

describe('TreeCanvas hidden first-person placeholder', () => {
  it('does not let a canceled placeholder block a relative reveal', async () => {
    let resolveSave: ((result: { refreshFailed: boolean; isLatestWrite: boolean }) => void) | undefined;
    const addRelative = vi.fn(
      (_intent: RelativeIntent, _person: NewRecord<PersonRecord>) =>
        new Promise<{ refreshFailed: boolean; isLatestWrite: boolean }>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const api = stubApi<TreeCanvasApi>({
      addRelative,
      refreshTree: vi.fn(async () => true),
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    });
    const onFocusPerson = vi.fn();
    const renderTree = (persons: NewRecord<PersonRecord>[], families: NewRecord<FamilyRecord>[]) => (
      <TreeCanvas
        persons={persons}
        families={families}
        api={api}
        focusPersonId={persons[0]?.id ?? null}
        onFocusPerson={onFocusPerson}
      />
    );
    const view = renderUi(renderTree([], []));

    // Enter and cancel the empty-tree placeholder, leaving an idle draft entry.
    const placeholder = screen.getByRole('group', { name: nls.t('tree.canvas.addFirstPerson') });
    fireEvent.keyDown(placeholder, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.cancel') }));
    expect(screen.queryByRole('form', { name: nls.t('tree.canvas.addFirstPerson') })).not.toBeInTheDocument();

    // The first person is created via the People sidebar while the tree stays mounted.
    act(() => {
      view.rerender(renderTree([pat], []));
    });
    fireEvent.click(screen.getByRole('group', { name: PAT_NAME }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
    const childForm = screen.getByRole('form', { name: nls.t('tree.canvas.addChild') });
    fireEvent.change(within(childForm).getByLabelText(nls.t('features.tree.field.given')), {
      target: { value: 'Amy' },
    });
    fireEvent.change(within(childForm).getByLabelText(nls.t('features.tree.field.surname')), {
      target: { value: 'Child' },
    });
    fireEvent.submit(childForm);
    await waitFor(() => expect(addRelative).toHaveBeenCalledTimes(1));
    const savedPerson = addRelative.mock.calls[0]?.[1];
    expect(savedPerson).toBeDefined();
    if (savedPerson === undefined) {
      return;
    }

    await act(async () => {
      view.rerender(
        renderTree([pat, savedPerson], [{ id: 'family-child', partners: [pat.id], children: [savedPerson.id] }]),
      );
      resolveSave?.({ refreshFailed: false, isLatestWrite: true });
    });
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: nls.t('tree.canvas.addChild') })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.getByRole('group', { name: 'Amy Child' })).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: nls.t('tree.canvas.focusPerson') })).toBeInTheDocument(),
    );
  });
});

describe('TreeCanvas pending reveal', () => {
  it('does not move an open menu to a person revealed by a stale-view retry', async () => {
    renderUi(<Harness />);

    fireEvent.click(screen.getByRole('group', { name: PAT_NAME }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.given')), { target: { value: 'Robin' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.surname')), { target: { value: 'Reveal' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));

    await waitFor(() => expect(screen.getByText(nls.t('features.tree.viewRefreshFailed'))).toBeInTheDocument());

    // Two spouse families make the Child → Create new person step ask for a family.
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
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
