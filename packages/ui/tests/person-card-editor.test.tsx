import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { PersonCardEditor } from '../src/domain/person/PersonCardEditor';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function fillGiven(name = 'Anna'): void {
  fireEvent.change(screen.getByRole('textbox', { name: nls.t('features.tree.field.given') }), {
    target: { value: name },
  });
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.save') }));
}

describe('PersonCardEditor sex selector', () => {
  it('opens with unknown and saves the selected sex', () => {
    const onSave = vi.fn();
    renderUi(<PersonCardEditor onSave={onSave} onCancel={vi.fn()} />);

    const female = screen.getByRole('button', { name: nls.t('features.tree.sex.F') });
    const male = screen.getByRole('button', { name: nls.t('features.tree.sex.M') });
    expect(female).toHaveAttribute('aria-pressed', 'false');
    expect(male).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(female);
    expect(female).toHaveAttribute('aria-pressed', 'true');
    expect(male).toHaveAttribute('aria-pressed', 'false');

    fillGiven();
    save();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ sex: 'F' });
  });

  it('saves the card name without a type', () => {
    const onSave = vi.fn();
    renderUi(<PersonCardEditor onSave={onSave} onCancel={vi.fn()} />);

    fillGiven();
    save();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[0].names[0]).toMatchObject({ givenName: 'Anna' });
    expect(onSave.mock.calls[0]?.[0].names[0]).not.toHaveProperty('type');
  });

  it('toggles the active value back to unknown', () => {
    const onSave = vi.fn();
    renderUi(<PersonCardEditor onSave={onSave} onCancel={vi.fn()} />);

    const male = screen.getByRole('button', { name: nls.t('features.tree.sex.M') });
    fireEvent.click(male);
    fireEvent.click(male);
    expect(male).toHaveAttribute('aria-pressed', 'false');

    fillGiven();
    save();
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ sex: 'U' });
  });

  it('saves a nameless person when both name fields are empty', () => {
    const onSave = vi.fn();
    renderUi(<PersonCardEditor onSave={onSave} onCancel={vi.fn()} />);

    save();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ names: [] });
  });

  it('lists Female before Male', () => {
    renderUi(<PersonCardEditor onSave={vi.fn()} onCancel={vi.fn()} />);

    const group = screen.getByRole('group', { name: nls.t('features.tree.field.sex') });
    const options = within(group).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual([
      nls.t('features.tree.sex.F'),
      nls.t('features.tree.sex.M'),
    ]);
  });
});
