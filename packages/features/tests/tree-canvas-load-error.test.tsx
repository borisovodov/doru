import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { TreeCanvas } from '@doru/features/tree';
import type { TreeCanvasApi } from '../src/tree/TreeCanvas';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

describe('TreeCanvas initial load failure', () => {
  it('shows the load error with a retry action', async () => {
    const refreshTree = vi.fn(async () => true);
    const api = stubApi<TreeCanvasApi>({
      refreshTree,
      getPersonCounts: vi.fn(async () => ({})),
      openEditor: vi.fn(),
      openFamily: vi.fn(),
    });
    renderUi(
      <TreeCanvas
        persons={[]}
        families={[]}
        ready={false}
        loadFailed
        api={api}
        focusPersonId={null}
        onFocusPerson={vi.fn()}
      />,
    );

    expect(screen.getByText(nls.t('features.tree.loadFailed'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    await waitFor(() => expect(refreshTree).toHaveBeenCalledTimes(1));
  });
});
