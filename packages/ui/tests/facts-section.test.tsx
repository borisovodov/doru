import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FactRecord } from '@doru/domain';
import { FactsSection } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const noop = async () => undefined;

function renderFacts(onAddFact: (fact: FactRecord) => Promise<void>, refresh: () => Promise<FactRecord[]>) {
  renderUi(
    <FactsSection
      owner={{ personId: 'P1' }}
      events={[]}
      persons={[]}
      families={[]}
      places={[]}
      placeApi={{ addPlace: noop, updateFactWithPlace: noop }}
      addresses={[]}
      refresh={refresh}
      onAddFact={onAddFact}
      onUpdateFact={noop}
      onDeleteFact={noop}
    />,
  );
}

describe('FactsSection death presets', () => {
  it('does not clear the guard while the insert is in flight', async () => {
    let resolveInsert!: () => void;
    const insert = new Promise<void>((resolve) => {
      resolveInsert = resolve;
    });
    const onAddFact = vi.fn().mockReturnValueOnce(insert).mockResolvedValue(undefined);
    const refresh = vi.fn(async () => [] as FactRecord[]);
    renderFacts(onAddFact, refresh);

    const dead = screen.getByRole('button', { name: nls.t('features.tree.deathStatus.dead') });
    fireEvent.click(dead);
    fireEvent.click(dead);

    expect(onAddFact).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();

    resolveInsert();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));

    fireEvent.click(dead);
    await waitFor(() => expect(onAddFact).toHaveBeenCalledTimes(2));
  });
});
