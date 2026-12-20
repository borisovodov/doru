import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FamilyRecord, NewRecord, PersonRecord } from '@doru/domain';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const pat: NewRecord<PersonRecord> = {
  id: 'pat',
  sex: 'M',
  names: [{ id: 'name-pat', givenName: 'Pat', surname: 'Anchor' }],
  facts: [],
};

const sam: NewRecord<PersonRecord> = {
  id: 'sam',
  sex: 'F',
  names: [{ id: 'name-sam', givenName: 'Sam', surname: 'Known' }],
  facts: [],
};

const families: NewRecord<FamilyRecord>[] = [];

function renderCanvas(linkRelative: TreeCanvasApi['linkRelative'], onFocusPerson = vi.fn()) {
  const api = stubApi<TreeCanvasApi>({
    linkRelative,
    refreshTree: vi.fn(async () => true),
    getPersonCounts: vi.fn(async () => ({})),
    openEditor: vi.fn(),
    openFamily: vi.fn(),
  });
  renderUi(
    <TreeCanvas
      persons={[pat, sam]}
      families={families}
      api={api}
      focusPersonId={pat.id}
      onFocusPerson={onFocusPerson}
    />,
  );
  return { api, onFocusPerson };
}

function openExistingPersonPicker(): void {
  fireEvent.click(screen.getByRole('group', { name: 'Pat Anchor' }));
  fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addRelative') }));
  fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
  fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }));
}

describe('TreeCanvas linking an existing relative', () => {
  it('links the chosen person, closes the picker and reveals them', async () => {
    const linkRelative = vi.fn(async () => ({ refreshFailed: false, isLatestWrite: true }));
    const { onFocusPerson } = renderCanvas(linkRelative);

    openExistingPersonPicker();
    const search = screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') });
    fireEvent.change(search, { target: { value: 'sam' } });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sam Known' }));

    await waitFor(() =>
      expect(linkRelative).toHaveBeenCalledWith(
        { relation: 'child', anchorPersonId: pat.id, target: { kind: 'new-union', anchorPersonId: pat.id } },
        sam.id,
      ),
    );
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(onFocusPerson).toHaveBeenCalledWith(sam.id));
  });

  it('links an existing child from the union toolbar and reveals them', async () => {
    const kim: NewRecord<PersonRecord> = {
      id: 'kim',
      sex: 'F',
      names: [{ id: 'name-kim', givenName: 'Kim', surname: 'Candidate' }],
      facts: [],
    };
    const family: NewRecord<FamilyRecord> = { id: 'F1', partners: [pat.id, sam.id], children: [] };
    const linkRelative = vi.fn(async () => ({ refreshFailed: false, isLatestWrite: true }));
    const onFocusPerson = vi.fn();
    const api = stubApi<TreeCanvasApi>({
      linkRelative,
      refreshTree: vi.fn(async () => true),
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    });
    renderUi(
      <TreeCanvas
        persons={[pat, sam, kim]}
        families={[family]}
        api={api}
        focusPersonId={pat.id}
        onFocusPerson={onFocusPerson}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pat Anchor & Sam Known' }));
    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.addToFamily') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.child') }));
    fireEvent.click(screen.getByRole('menuitem', { name: nls.t('tree.canvas.relative.chooseExisting') }));
    fireEvent.change(screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') }), {
      target: { value: 'kim' },
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Kim Candidate' }));

    await waitFor(() =>
      expect(linkRelative).toHaveBeenCalledWith(
        { relation: 'child', anchorPersonId: pat.id, target: { kind: 'family', familyId: family.id } },
        kim.id,
      ),
    );
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(onFocusPerson).toHaveBeenCalledWith(kim.id));
  });

  it('shows the stale-view notice after a committed link whose reload failed', async () => {
    const linkRelative = vi.fn(async () => ({ refreshFailed: true, isLatestWrite: true }));
    const refreshTree = vi.fn(async () => true);
    const api = stubApi<TreeCanvasApi>({
      linkRelative,
      refreshTree,
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    });
    const onFocusPerson = vi.fn();
    renderUi(
      <TreeCanvas
        persons={[pat, sam]}
        families={families}
        api={api}
        focusPersonId={pat.id}
        onFocusPerson={onFocusPerson}
      />,
    );

    openExistingPersonPicker();
    fireEvent.change(screen.getByRole('textbox', { name: nls.t('tree.canvas.relative.search') }), {
      target: { value: 'sam' },
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sam Known' }));

    await waitFor(() => expect(screen.getByText(nls.t('features.tree.viewRefreshFailed'))).toBeInTheDocument());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(onFocusPerson).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    await waitFor(() => expect(screen.queryByText(nls.t('features.tree.viewRefreshFailed'))).not.toBeInTheDocument());
    await waitFor(() => expect(onFocusPerson).toHaveBeenCalledWith(sam.id));
  });
});
