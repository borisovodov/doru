import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Menu, type MenuEntry } from '../src/patterns/menu/Menu';
import { MenuButton } from '../src/patterns/menu/MenuButton';
import { renderUi } from '../../../test/ui/harness';

function renderOpenMenu() {
  const onClose = vi.fn();
  const onSelect = vi.fn();
  const onNewFamily = vi.fn();
  const entries: MenuEntry[] = [
    {
      kind: 'item',
      id: 'child',
      label: 'Child',
      hint: 'Son or daughter',
      submenu: [
        {
          kind: 'item',
          id: 'olga',
          label: 'Olga Ivanova',
          hint: 'Existing family',
          onSelect,
        },
        { kind: 'separator', id: 'submenu-separator' },
        {
          kind: 'item',
          id: 'new-family',
          label: 'Without a partner',
          hint: 'New family',
          onSelect: onNewFamily,
        },
      ],
    },
    { kind: 'separator', id: 'root-separator' },
    {
      kind: 'item',
      id: 'spouse',
      label: 'Spouse',
      hint: 'Husband, wife or partner',
      onSelect,
    },
  ];

  renderUi(
    <>
      {/* The app renders the menu before the toolbar trigger in the overlay stack. */}
      <Menu title="Add relative" subtitle="Pat Anchor" entries={entries} triggerId="menu-trigger" onClose={onClose} />
      <button id="menu-trigger" type="button">
        Open
      </button>
    </>,
  );

  return { onClose, onSelect, onNewFamily };
}

describe('Menu', () => {
  it('renders a labelled menu with the header outside it and focuses the first item', () => {
    renderOpenMenu();

    const menu = screen.getByRole('menu', { name: 'Add relative' });
    expect(menu).toHaveAttribute('data-canvas-no-wheel');
    expect(menu.parentElement).toHaveAttribute('data-canvas-no-wheel');
    expect(screen.getByText('Pat Anchor')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Child' })).toHaveFocus();
    expect(screen.getByRole('menuitem', { name: 'Spouse' })).toBeInTheDocument();
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Olga Ivanova' })).not.toBeInTheDocument();
  });

  it('moves focus with vertical arrows, Home and End, skipping separators', () => {
    renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });
    const spouse = screen.getByRole('menuitem', { name: 'Spouse' });

    fireEvent.keyDown(child, { key: 'ArrowDown' });
    expect(spouse).toHaveFocus();
    fireEvent.keyDown(spouse, { key: 'ArrowDown' });
    expect(child).toHaveFocus();
    fireEvent.keyDown(child, { key: 'ArrowUp' });
    expect(spouse).toHaveFocus();
    fireEvent.keyDown(spouse, { key: 'Home' });
    expect(child).toHaveFocus();
    fireEvent.keyDown(child, { key: 'End' });
    expect(spouse).toHaveFocus();
  });

  it('selects with Enter and Space without moving focus', () => {
    const { onClose, onSelect } = renderOpenMenu();
    const spouse = screen.getByRole('menuitem', { name: 'Spouse' });
    spouse.focus();

    fireEvent.keyDown(spouse, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(spouse).toHaveFocus();

    fireEvent.keyDown(spouse, { key: ' ' });
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('opens a submenu by click and ArrowRight, aligning focus with its first row', () => {
    renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });

    fireEvent.click(child);
    expect(screen.getByRole('menu', { name: 'Child' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Olga Ivanova' })).toHaveFocus();
    // The root menu and the submenu each own one separator.
    expect(screen.getAllByRole('separator')).toHaveLength(2);

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Olga Ivanova' }), { key: 'ArrowLeft' });
    expect(screen.queryByRole('menu', { name: 'Child' })).not.toBeInTheDocument();
    expect(child).toHaveFocus();

    fireEvent.keyDown(child, { key: 'ArrowRight' });
    expect(screen.getByRole('menu', { name: 'Child' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Olga Ivanova' })).toHaveFocus();
  });

  it('returns focus to an already-open submenu when its parent is activated again', () => {
    renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });
    fireEvent.click(child);
    const olga = screen.getByRole('menuitem', { name: 'Olga Ivanova' });
    expect(olga).toHaveFocus();

    child.focus();
    fireEvent.click(child);
    expect(olga).toHaveFocus();
  });

  it('closes the submenu on Escape before closing the whole menu on the next Escape', () => {
    const { onClose } = renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });

    fireEvent.keyDown(child, { key: 'ArrowRight' });
    const submenuItem = screen.getByRole('menuitem', { name: 'Olga Ivanova' });
    fireEvent.keyDown(submenuItem, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Child' })).not.toBeInTheDocument();
    expect(child).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(child, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('selects a submenu row and closes the root menu', () => {
    const { onClose, onSelect } = renderOpenMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Child' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Olga Ivanova' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Tab after the browser moves focus to the next control', async () => {
    const user = userEvent.setup();
    const { onClose } = renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });
    expect(child).toHaveFocus();

    await user.tab();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('closes the whole menu and returns focus to the trigger on Tab from a submenu', () => {
    const { onClose } = renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });
    fireEvent.keyDown(child, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Olga Ivanova' }), { key: 'Tab' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('activates a leaf item once for Enter and Space with native button defaults', async () => {
    const user = userEvent.setup();
    const { onClose, onSelect } = renderOpenMenu();
    const spouse = screen.getByRole('menuitem', { name: 'Spouse' });
    spouse.focus();

    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('dismisses on an outside pointerdown but not on the trigger', () => {
    const { onClose } = renderOpenMenu();
    const child = screen.getByRole('menuitem', { name: 'Child' });
    child.focus();

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Open' }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(child).toHaveFocus();
  });

  it('describes an item with its hint while keeping the label as the name', () => {
    renderOpenMenu();

    const child = screen.getByRole('menuitem', { name: 'Child' });
    expect(child).toHaveAccessibleDescription('Son or daughter');
  });

  it('keeps the menu open for entries that own their step transition', () => {
    const onClose = vi.fn();
    const onStep = vi.fn();
    renderUi(
      <Menu
        title="Step"
        entries={[
          { kind: 'item', id: 'step', label: 'Next', keepOpen: true, onSelect: onStep },
          { kind: 'item', id: 'done', label: 'Done', onSelect: vi.fn() },
        ]}
        triggerId="menu-trigger"
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Next' }));
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports a header leading control, searchable before-list focus and an empty state', () => {
    const onClose = vi.fn();
    const onBack = vi.fn();
    const { rerender } = renderUi(
      <>
        <Menu
          title="Search"
          subtitle="Pat Anchor"
          headerLeading={
            <button type="button" onClick={onBack}>
              Back
            </button>
          }
          beforeList={<input aria-label="Search people" />}
          autoFocus={false}
          entries={[{ kind: 'item', id: 'first', label: 'First', onSelect: vi.fn() }]}
          triggerId="menu-trigger"
          onClose={onClose}
        />
        <button id="menu-trigger" type="button">
          Open
        </button>
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    const back = screen.getByRole('button', { name: 'Back' });
    const input = screen.getByRole('textbox', { name: 'Search people' });
    input.focus();
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true });
    expect(back).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    input.focus();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'First' })).toHaveFocus();

    const first = screen.getByRole('menuitem', { name: 'First' });
    first.focus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(input).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true });
    expect(back).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    input.focus();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();

    rerender(
      <Menu
        title="Search"
        beforeList={<input aria-label="Search people" />}
        autoFocus={false}
        entries={[]}
        emptyText="No matching people"
        triggerId="menu-trigger"
        onClose={onClose}
      />,
    );
    expect(screen.getByText('No matching people')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
  });

  it('toggles the trigger expanded state', () => {
    renderUi(
      <MenuButton
        label="Add relative"
        open={false}
        icon={<span aria-hidden="true">+</span>}
        onClick={() => undefined}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Add relative' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
