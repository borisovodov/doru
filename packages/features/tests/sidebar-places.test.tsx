import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { SidebarPlaces } from '../src/sidebar/SidebarPlaces';
import { renderUi } from '../../../test/ui/harness';

describe('SidebarPlaces', () => {
  it('does not label a geocoded place', () => {
    renderUi(
      <SidebarPlaces
        places={[{ id: 'PL1', place: 'Moscow', latitude: 55.7558, longitude: 37.6173 }]}
        onOpenPlace={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Moscow' })).toBeInTheDocument();
  });
});
