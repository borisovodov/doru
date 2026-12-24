import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { CanvasProvider } from '@doru/canvas';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
import { ExistingRelativePicker } from '../src/tree/ExistingRelativePicker';
import { PersonRelativeMenu } from '../src/tree/PersonRelativeMenu';
import { UnionAddMenu } from '../src/tree/UnionAddMenu';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function person(id: string, given: string, surname: string): NewRecord<PersonRecord> {
  return {
    id,
    sex: 'U',
    names: [
      {
        id: `name-${id}`,
        givenName: given,
        surname,
      },
    ],
    facts: [],
  };
}

function renderTree(persons: NewRecord<PersonRecord>[], families: NewRecord<FamilyRecord>[]) {
  const openFamily = vi.fn();
  const onFocusPerson = vi.fn();
  const api = stubApi<TreeCanvasApi>({
    getPersonCounts: vi.fn(async () => ({})),
    openEditor: vi.fn(),
    openFamily,
  });
  renderUi(
    <TreeCanvas
      persons={persons}
      families={families}
      api={api}
      focusPersonId={persons[0]?.id ?? null}
      onFocusPerson={onFocusPerson}
    />,
  );
  return { openFamily, onFocusPerson };
}

function openUnion(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('union toolbar', () => {
  it('offers only Child when the union already has two partners', () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'One');
    const child = person('child', 'Child', 'One');
    renderTree([ada, bert, child], [{ id: 'F1', partners: [ada.id, bert.id], children: [child.id] }]);

    openUnion('Ada One & Bert One');
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addToFamily') }));

    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addToFamily') })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') })).not.toBeInTheDocument();
  });

  it('offers Child and Spouse to complete a single-parent family with a child', () => {
    const parent = person('parent', 'Parent', 'One');
    const child = person('child', 'Child', 'One');
    renderTree([parent, child], [{ id: 'F1', partners: [parent.id], children: [child.id] }]);

    openUnion('Parent One');
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addToFamily') }));

    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') }));
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addSpouse') })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
    expect(screen.getByRole('form', { name: nls.t('tree.canvas.addSpouse') })).toBeInTheDocument();
  });

  it('starts the union child draft from the union menu', () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'One');
    renderTree([ada, bert], [{ id: 'F1', partners: [ada.id, bert.id], children: [] }]);

    openUnion('Ada One & Bert One');
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addToFamily') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));

    expect(screen.getByRole('form', { name: nls.t('tree.canvas.addChild') })).toBeInTheDocument();
    // The menu never moves focus on selection, so the draft editor wins.
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.field.given') })).toHaveFocus();
  });

  it('shows only the edit action for a parentless sibling union', () => {
    const child = person('child', 'Child', 'One');
    const sibling = person('sibling', 'Sibling', 'One');
    const { openFamily } = renderTree([child, sibling], [{ id: 'F1', partners: [], children: [child.id, sibling.id] }]);

    openUnion('Child One …');
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.addToFamily') })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.editFamily') }));
    expect(openFamily).toHaveBeenCalledWith('F1');
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.editFamily') })).not.toBeInTheDocument();
  });

  it('offers only Child when a single partner has no children', () => {
    const ada = person('ada', 'Ada', 'One');
    renderUi(
      <CanvasProvider>
        <UnionAddMenu
          family={{ id: 'F1', partners: [ada.id], children: [] }}
          families={[]}
          personById={new Map([[ada.id, ada]])}
          subtitle="Ada One"
          onCreate={vi.fn()}
          onLink={vi.fn(async () => undefined)}
          onClose={vi.fn()}
          triggerId="union-menu-trigger"
        />
      </CanvasProvider>,
    );

    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') })).not.toBeInTheDocument();
  });

  it('links an existing child into the selected union through the picker', async () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'One');
    const child = person('child', 'Child', 'One');
    const nina = person('nina', 'Nina', 'New');
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: [ada.id, bert.id], children: [child.id] };
    const onCreate = vi.fn();
    const onLink = vi.fn(async () => undefined);
    const onClose = vi.fn();
    renderUi(
      <CanvasProvider>
        <UnionAddMenu
          family={family}
          families={[family]}
          personById={new Map([ada, bert, child, nina].map((entry) => [entry.id, entry]))}
          subtitle="Ada One & Bert One"
          onCreate={onCreate}
          onLink={onLink}
          onClose={onClose}
          triggerId="union-menu-trigger"
        />
      </CanvasProvider>,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }));
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.relative.chooseTitle') })).toBeInTheDocument();
    expect(screen.getByText(`${nls.t('tree.canvas.relative.child')} · Ada One & Bert One`)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') })).toHaveFocus();
    expect(screen.getByRole('menuitem', { name: 'Child One' })).toBeDisabled();
    expect(screen.queryByRole('menuitem', { name: 'Ada One' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Nina New' }));
    expect(onLink).toHaveBeenCalledWith('child', { kind: 'family', familyId: family.id }, nina.id);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('links an existing spouse into a single-parent union', async () => {
    const ada = person('ada', 'Ada', 'One');
    const child = person('child', 'Child', 'One');
    const bert = person('bert', 'Bert', 'Two');
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: [ada.id], children: [child.id] };
    const onLink = vi.fn(async () => undefined);
    const onClose = vi.fn();
    renderUi(
      <CanvasProvider>
        <UnionAddMenu
          family={family}
          families={[family]}
          personById={new Map([ada, child, bert].map((entry) => [entry.id, entry]))}
          subtitle="Ada One"
          onCreate={vi.fn()}
          onLink={onLink}
          onClose={onClose}
          triggerId="union-menu-trigger"
        />
      </CanvasProvider>,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }));
    const childRow = screen.getByRole('menuitem', { name: 'Child One' });
    expect(childRow).toBeDisabled();
    expect(childRow).toHaveAccessibleDescription(nls.t('tree.canvas.relative.cycle'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Bert Two' }));
    expect(onLink).toHaveBeenCalledWith('spouse', { kind: 'family', familyId: family.id }, bert.id);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('does not close a menu when a dismissed picker finishes linking', async () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'Two');
    let resolveLink: (() => void) | undefined;
    const onLink = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLink = resolve;
        }),
    );
    const onClose = vi.fn();
    const view = renderUi(
      <CanvasProvider>
        <ExistingRelativePicker
          anchorPerson={ada}
          relation="child"
          target={{ kind: 'new-union', anchorPersonId: ada.id }}
          families={[]}
          personById={new Map([ada, bert].map((entry) => [entry.id, entry]))}
          subtitle="Child · Ada One"
          onLink={onLink}
          onClose={onClose}
          onBack={vi.fn()}
          triggerId="picker-trigger"
        />
      </CanvasProvider>,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Bert Two' }));
    expect(onLink).toHaveBeenCalledTimes(1);
    view.unmount();
    resolveLink?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('finds an unnamed candidate by its displayed placeholder', () => {
    const ada = person('ada', 'Ada', 'One');
    const unnamed: NewRecord<PersonRecord> = { id: 'unnamed', sex: 'U', names: [], facts: [] };
    renderUi(
      <CanvasProvider>
        <ExistingRelativePicker
          anchorPerson={ada}
          relation="child"
          target={{ kind: 'new-union', anchorPersonId: ada.id }}
          families={[]}
          personById={
            new Map([
              [ada.id, ada],
              [unnamed.id, unnamed],
            ])
          }
          subtitle="Child · Ada One"
          onLink={vi.fn(async () => undefined)}
          onClose={vi.fn()}
          onBack={vi.fn()}
          triggerId="picker-trigger"
        />
      </CanvasProvider>,
    );

    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    fireEvent.change(search, { target: { value: 'unnamed person' } });
    expect(screen.getByRole('menuitem', { name: 'Unnamed person' })).toBeInTheDocument();
  });

  it('asks for an overlay remeasure when search results change', () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'Two');
    const onLayoutChange = vi.fn();
    renderUi(
      <CanvasProvider>
        <ExistingRelativePicker
          anchorPerson={ada}
          relation="child"
          target={{ kind: 'new-union', anchorPersonId: ada.id }}
          families={[]}
          personById={new Map([ada, bert].map((entry) => [entry.id, entry]))}
          subtitle="Child · Ada One"
          onLink={vi.fn(async () => undefined)}
          onClose={vi.fn()}
          onBack={vi.fn()}
          triggerId="picker-trigger"
          onLayoutChange={onLayoutChange}
        />
      </CanvasProvider>,
    );
    expect(onLayoutChange).not.toHaveBeenCalled();

    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    fireEvent.change(search, { target: { value: 'bert' } });
    expect(onLayoutChange).toHaveBeenCalledTimes(1);
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(onLayoutChange).toHaveBeenCalledTimes(2);
  });
});

describe('person card toolbar', () => {
  it('focuses a non-focused card and hides the action on the focused card', () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'One');
    const { onFocusPerson } = renderTree([ada, bert], [{ id: 'F1', partners: [ada.id], children: [bert.id] }]);

    fireEvent.click(screen.getByRole('group', { name: 'Ada One' }));
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.focusPerson') })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('group', { name: 'Bert One' }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.focusPerson') }));
    expect(onFocusPerson).toHaveBeenCalledWith('bert');
  });
});

describe('person relative menu', () => {
  function renderPersonMenu(
    person: NewRecord<PersonRecord>,
    families: NewRecord<FamilyRecord>[],
    persons: NewRecord<PersonRecord>[],
  ) {
    const onCreate = vi.fn();
    const onLink = vi.fn(async () => undefined);
    const onClose = vi.fn();
    renderUi(
      <CanvasProvider>
        <PersonRelativeMenu
          person={person}
          families={families}
          personById={new Map(persons.map((entry) => [entry.id, entry]))}
          onCreate={onCreate}
          onLink={onLink}
          onClose={onClose}
          triggerId="person-menu-trigger"
        />
      </CanvasProvider>,
    );
    return { onCreate, onLink, onClose };
  }

  function openMode(role: string): void {
    fireEvent.click(screen.getByRole('menuitem', { name: role }));
  }

  function openExistingPicker(): void {
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }));
  }

  it('offers only roles in the root menu and asks how to add after a role', () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const { onCreate, onClose } = renderPersonMenu(pat, [], [pat, sam]);

    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addRelative') })).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }),
    ).not.toBeInTheDocument();

    openMode(nls.t('tree.canvas.relative.spouse'));
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addSpouse') })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
    expect(onCreate).toHaveBeenCalledWith('spouse', { kind: 'new-union', anchorPersonId: pat.id });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks for a concrete family before creating or linking a parent', () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const sky = person('sky', 'Sky', 'Second');
    const first: NewRecord<FamilyRecord> = { id: 'parent-first', partners: [sam.id], children: [pat.id] };
    const second: NewRecord<FamilyRecord> = { id: 'parent-second', partners: [sky.id], children: [pat.id] };
    const { onCreate, onClose } = renderPersonMenu(pat, [first, second], [pat, sam, sky]);

    openMode(nls.t('tree.canvas.relative.parent'));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
    const targetMenu = screen.getByRole('menu', { name: nls.t('tree.canvas.relative.parentWith') });
    const firstRow = within(targetMenu).getByRole('menuitem', { name: 'Sam First' });
    expect(within(targetMenu).getByRole('menuitem', { name: 'Sky Second' })).toBeInTheDocument();
    // Parent/sibling rows do not show child counts, even though both families have one.
    expect(within(firstRow).queryByText('1')).not.toBeInTheDocument();

    fireEvent.click(firstRow);
    expect(onCreate).toHaveBeenCalledWith('parent', { kind: 'family', familyId: first.id });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows child counts on partnerless child rows', () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const childOne = person('child-one', 'Child', 'One');
    const childTwo = person('child-two', 'Child', 'Two');
    const childThree = person('child-three', 'Child', 'Three');
    const withPartner: NewRecord<FamilyRecord> = {
      id: 'family-couple',
      partners: [pat.id, sam.id],
      children: [childOne.id],
    };
    const withoutPartner: NewRecord<FamilyRecord> = {
      id: 'family-single',
      partners: [pat.id],
      children: [childTwo.id, childThree.id],
    };
    renderPersonMenu(pat, [withPartner, withoutPartner], [pat, sam, childOne, childTwo, childThree]);

    openMode(nls.t('tree.canvas.relative.child'));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') }));
    const targetMenu = screen.getByRole('menu', { name: nls.t('tree.canvas.relative.childWith') });
    expect(within(within(targetMenu).getByRole('menuitem', { name: 'Sam First' })).getByText('1')).toBeInTheDocument();
    // The existing single-parent family comes before the trailing new-family row.
    const partnerlessRow = within(targetMenu).getAllByRole('menuitem', {
      name: nls.t('tree.canvas.relative.noPartner'),
    })[0];
    expect(partnerlessRow).toBeDefined();
    expect(within(partnerlessRow!).getByText('2')).toBeInTheDocument();
  });

  it('searches existing people without a role switcher and links the chosen person', async () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const sky = person('sky', 'Sky', 'Second');
    const couple: NewRecord<FamilyRecord> = { id: 'family-one', partners: [pat.id, sam.id], children: [] };
    const { onLink, onClose } = renderPersonMenu(pat, [couple], [pat, sam, sky]);

    openMode(nls.t('tree.canvas.relative.spouse'));
    openExistingPicker();
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.relative.chooseTitle') })).toBeInTheDocument();
    expect(screen.getByText(`${nls.t('tree.canvas.relative.spouse')} · Pat Anchor`)).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: nls.t('tree.canvas.relative.child') })).not.toBeInTheDocument();
    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    expect(search).toHaveFocus();

    // The anchor is not a candidate; an existing spouse is visible but disabled with a reason.
    expect(screen.queryByRole('menuitem', { name: 'Pat Anchor' })).not.toBeInTheDocument();
    const samRow = screen.getByRole('menuitem', { name: 'Sam First' });
    expect(samRow).toBeDisabled();
    expect(samRow).toHaveAccessibleDescription(nls.t('tree.canvas.relative.alreadySpouse'));

    fireEvent.change(search, { target: { value: 'sky' } });
    expect(screen.queryByRole('menuitem', { name: 'Sam First' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sky Second' }));
    expect(onLink).toHaveBeenCalledWith('spouse', { kind: 'new-union', anchorPersonId: pat.id }, sky.id);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('shows the empty result and keeps the picker open when linking fails', async () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const { onLink, onClose } = renderPersonMenu(pat, [], [pat, sam]);
    onLink.mockRejectedValueOnce(new Error('closed'));

    openMode(nls.t('tree.canvas.relative.child'));
    openExistingPicker();
    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(screen.getByText(nls.t('tree.canvas.relative.searchEmpty'))).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'sam' } });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sam First' }));
    await waitFor(() => expect(screen.getByText(nls.t('tree.canvas.relative.linkFailed'))).toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.relative.chooseTitle') })).toBeInTheDocument();
  });

  it('walks back from the picker to the mode step and then the role menu', () => {
    const pat = person('pat', 'Pat', 'Anchor');
    renderPersonMenu(pat, [], [pat]);

    openMode(nls.t('tree.canvas.relative.child'));
    openExistingPicker();
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.relative.chooseTitle') })).toBeInTheDocument();
    const back = screen.getByRole('button', { name: nls.t('tree.canvas.relative.back') });
    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    fireEvent.keyDown(search, { key: 'Tab', shiftKey: true });
    expect(back).toHaveFocus();
    fireEvent.click(back);
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addChild') })).toBeInTheDocument();

    const createNew = screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.createNew') });
    expect(createNew).toHaveFocus();
    fireEvent.keyDown(createNew, { key: 'Tab', shiftKey: true });
    const modeBack = screen.getByRole('button', { name: nls.t('tree.canvas.relative.back') });
    expect(modeBack).toHaveFocus();
    fireEvent.click(modeBack);
    expect(screen.getByRole('menu', { name: nls.t('tree.canvas.addRelative') })).toBeInTheDocument();
  });
});
