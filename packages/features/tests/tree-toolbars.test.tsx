import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { CanvasProvider } from '@doru/canvas';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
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
    expect(screen.getByRole('form', { name: nls.t('tree.canvas.addSpouse') })).toBeInTheDocument();
  });

  it('starts the union child draft from the union menu', () => {
    const ada = person('ada', 'Ada', 'One');
    const bert = person('bert', 'Bert', 'One');
    renderTree([ada, bert], [{ id: 'F1', partners: [ada.id, bert.id], children: [] }]);

    openUnion('Ada One & Bert One');
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addToFamily') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));

    expect(screen.getByRole('form', { name: nls.t('tree.canvas.addChild') })).toBeInTheDocument();
    // The menu never moves focus on selection, so the draft editor wins.
    expect(screen.getByRole('textbox', { name: nls.t('features.tree.field.given') })).toHaveFocus();
  });

  it('shows only the edit action for a parentless union', () => {
    const child = person('child', 'Child', 'One');
    const { openFamily } = renderTree([child], [{ id: 'F1', partners: [], children: [child.id] }]);

    openUnion('Child One …');
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.addToFamily') })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.editFamily') }));
    expect(openFamily).toHaveBeenCalledWith('F1');
    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.editFamily') })).not.toBeInTheDocument();
  });

  it('offers only Child when a single partner has no children', () => {
    renderUi(
      <CanvasProvider>
        <UnionAddMenu
          family={{ id: 'F1', partners: ['ada'], children: [] }}
          subtitle="Ada One"
          onSelect={vi.fn()}
          onClose={vi.fn()}
          triggerId="union-menu-trigger"
        />
      </CanvasProvider>,
    );

    expect(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: nls.t('tree.canvas.relative.spouse') })).not.toBeInTheDocument();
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
    const onSelect = vi.fn();
    const onClose = vi.fn();
    renderUi(
      <CanvasProvider>
        <PersonRelativeMenu
          person={person}
          families={families}
          personById={new Map(persons.map((entry) => [entry.id, entry]))}
          onSelect={onSelect}
          onClose={onClose}
          triggerId="person-menu-trigger"
        />
      </CanvasProvider>,
    );
    return { onSelect, onClose };
  }

  it('opens the parent family submenu and selects a concrete family target', () => {
    const pat = person('pat', 'Pat', 'Anchor');
    const sam = person('sam', 'Sam', 'First');
    const sky = person('sky', 'Sky', 'Second');
    const first: NewRecord<FamilyRecord> = { id: 'parent-first', partners: [sam.id], children: [pat.id] };
    const second: NewRecord<FamilyRecord> = { id: 'parent-second', partners: [sky.id], children: [pat.id] };
    const { onSelect } = renderPersonMenu(pat, [first, second], [pat, sam, sky]);

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.parent') }));
    const submenu = screen.getByRole('menu', { name: nls.t('tree.canvas.relative.parentWith') });
    const firstRow = within(submenu).getByRole('menuitem', { name: 'Sam First' });
    expect(within(submenu).getByRole('menuitem', { name: 'Sky Second' })).toBeInTheDocument();
    // Parent/sibling rows do not show child counts, even though both families have one.
    expect(within(firstRow).queryByText('1')).not.toBeInTheDocument();

    fireEvent.click(firstRow);
    expect(onSelect).toHaveBeenCalledWith('parent', { kind: 'family', familyId: first.id });
  });

  it('shows child counts on partnerless child rows too', () => {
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

    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    const submenu = screen.getByRole('menu', { name: nls.t('tree.canvas.relative.childWith') });
    expect(within(within(submenu).getByRole('menuitem', { name: 'Sam First' })).getByText('1')).toBeInTheDocument();
    // The existing single-parent family comes before the trailing new-family row.
    const partnerlessRow = within(submenu).getAllByRole('menuitem', {
      name: nls.t('tree.canvas.relative.noPartner'),
    })[0];
    expect(partnerlessRow).toBeDefined();
    expect(within(partnerlessRow!).getByText('2')).toBeInTheDocument();
  });
});
