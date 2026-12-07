import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { FamilyRecord, PersonRecord } from '@doru/domain';
import { FamilyTargetPicker } from '../src/tree/FamilyTargetPicker';
import { renderUi } from '../../../test/ui/harness';

const ada: PersonRecord = {
  id: 'person-ada',
  sex: 'F',
  names: [{ id: 'name-ada', given: 'Ada', surname: 'Lovelace' }],
  facts: [],
};

const grace: PersonRecord = {
  id: 'person-grace',
  sex: 'F',
  names: [{ id: 'name-grace', given: 'Grace', surname: 'Hopper' }],
  facts: [],
};

const adaJunior: PersonRecord = {
  id: 'person-ada-junior',
  sex: 'F',
  names: [{ id: 'name-ada-junior', given: 'Ada', surname: 'Lovelace Jr.' }],
  facts: [],
};

const graceJunior: PersonRecord = {
  id: 'person-grace-junior',
  sex: 'F',
  names: [{ id: 'name-grace-junior', given: 'Grace', surname: 'Hopper Jr.' }],
  facts: [],
};

function union(id: string, children: string[] = []): FamilyRecord {
  return { id, partners: [ada.id, grace.id], children };
}

function renderPicker(families: FamilyRecord[]) {
  const onPick = vi.fn();
  renderUi(
    <FamilyTargetPicker
      title="Choose a union"
      families={families}
      persons={[ada, grace, adaJunior, graceJunior]}
      onPick={onPick}
    />,
  );
  return { onPick };
}

describe('FamilyTargetPicker', () => {
  it('distinguishes families with the same partners by their children', () => {
    const { onPick } = renderPicker([union('family-a', [adaJunior.id]), union('family-b', [graceJunior.id])]);

    const first = screen.getByRole('button', { name: 'Ada Lovelace & Grace Hopper · Ada Lovelace Jr.' });
    const second = screen.getByRole('button', { name: 'Ada Lovelace & Grace Hopper · Grace Hopper Jr.' });
    expect(first).not.toBe(second);

    fireEvent.click(first);
    expect(onPick).toHaveBeenCalledWith('family-a');
    fireEvent.click(second);
    expect(onPick).toHaveBeenCalledWith('family-b');
  });

  it('falls back to a stable family id fragment when the families have no children', () => {
    renderPicker([union('family-1111aaaa'), union('family-2222bbbb')]);

    expect(screen.getByRole('button', { name: 'Ada Lovelace & Grace Hopper · family-1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ada Lovelace & Grace Hopper · family-2' })).toBeInTheDocument();
  });

  it('leaves unique partner labels unchanged', () => {
    renderPicker([union('family-only', [adaJunior.id]), { id: 'family-other', partners: [ada.id], children: [] }]);

    expect(screen.getByRole('button', { name: 'Ada Lovelace & Grace Hopper' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ada Lovelace' })).toBeInTheDocument();
  });
});
