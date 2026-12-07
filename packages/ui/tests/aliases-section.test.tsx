import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { PersonRecord } from '@doru/domain';
import { AliasesSection } from '../src/domain/person/AliasesSection';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const person: PersonRecord = { id: 'P1', names: [{ id: 'N1', given: 'Ivan' }], sex: 'M', facts: [] };
const other: PersonRecord = { id: 'P2', names: [{ id: 'N2', given: 'Maria' }], sex: 'F', facts: [] };

describe('AliasesSection', () => {
  it('disables save until another person is selected', () => {
    renderUi(
      <AliasesSection
        personId="P1"
        aliases={[]}
        persons={[person, other]}
        onAdd={async () => {}}
        onDelete={async () => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.aliases.add') }));
    const save = screen.getByRole('button', { name: nls.t('features.tree.save') });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByRole('combobox', { name: nls.t('features.tree.aliases.person') }), {
      target: { value: 'P2' },
    });
    expect(save).toBeEnabled();
  });
});
