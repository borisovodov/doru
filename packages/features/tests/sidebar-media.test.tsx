import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { SidebarMedia } from '../src/sidebar/SidebarMedia';
import { renderUi } from '../../../test/ui/harness';

describe('SidebarMedia', () => {
  it('labels rows by title and uses the untitled placeholder instead of paths', () => {
    renderUi(
      <SidebarMedia
        persons={[]}
        onOpenMedia={vi.fn()}
        media={[
          { id: 'M1', title: 'Portrait', path: 'media/abc.jpg', absolutePath: '/demo/abc.jpg' },
          { id: 'M2', path: 'media/family.jpg', absolutePath: '/demo/family.jpg' },
          { id: 'M3', path: 'https://example.com/photos/anna.jpg?token=1', absolutePath: '' },
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'Portrait' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Untitled media' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'family.jpg' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'anna.jpg' })).not.toBeInTheDocument();
  });
});
