import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { FamilySection } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function person(id: string, sex: NewRecord<PersonRecord>['sex'], givenName: string): NewRecord<PersonRecord> {
  return { id, sex, names: [{ id: `name-${id}`, givenName }], facts: [] };
}

const ivan = person('P1', 'M', 'Ivan');
const maria = person('P2', 'F', 'Maria');
const sam = person('P3', 'U', 'Sam');

function family(partners: string[]): NewRecord<FamilyRecord> {
  return { id: 'F1', partners, children: [] };
}

async function renderSection(
  personId: string,
  persons: NewRecord<PersonRecord>[],
  families: NewRecord<FamilyRecord>[],
) {
  renderUi(
    <FamilySection
      personId={personId}
      persons={persons}
      families={families}
      places={[]}
      refresh={async () => undefined}
      onAddFamily={vi.fn(async () => undefined)}
      onUpdateFamily={vi.fn(async () => undefined)}
      onDeleteFamily={vi.fn(async () => undefined)}
      getFacts={async () => []}
      onAddFact={vi.fn(async () => undefined)}
      onDeleteFact={vi.fn(async () => undefined)}
    />,
  );
  await act(async () => {});
}

describe('FamilySection terminology', () => {
  it('offers a wife to a single male parent', async () => {
    await renderSection(ivan.id, [ivan], [family([ivan.id])]);

    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addWife') })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(nls.t('features.tree.families.addWife'))).toBeInTheDocument();
  });

  it('offers a husband to a single female parent', async () => {
    await renderSection(maria.id, [maria], [family([maria.id])]);

    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addHusband') })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(nls.t('features.tree.families.addHusband'))).toBeInTheDocument();
  });

  it('stays neutral for an unknown-sex parent', async () => {
    await renderSection(sam.id, [sam], [family([sam.id])]);

    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addPartner') })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(nls.t('features.tree.families.addPartner'))).toBeInTheDocument();
  });
});
