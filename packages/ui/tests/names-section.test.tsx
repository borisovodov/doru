import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NamesSection, emptyNameDraft, type NameDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

function StatefulNames({ initial }: { initial: NameDraft[] }) {
  const [names, setNames] = useState(initial);
  return <NamesSection names={names} onChange={setNames} />;
}

function StatefulNamesWithSummary({ initial }: { initial: NameDraft[] }) {
  const [names, setNames] = useState(initial);
  const name = names[0];
  return (
    <>
      <NamesSection names={names} onChange={setNames} />
      <output>
        {[name?.givenName, name?.middleName, name?.surname, name?.namePrefix, name?.nameSuffix]
          .filter(Boolean)
          .join('|')}
      </output>
    </>
  );
}

describe('NamesSection name fields', () => {
  it('edits the first/middle/last/title/suffix/prefix/nickname fields', () => {
    renderUi(<StatefulNamesWithSummary initial={[emptyNameDraft()]} />);

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.first')), { target: { value: 'Anna' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.middleName')), {
      target: { value: 'Maria' },
    });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.last')), { target: { value: 'Petrova' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.titlePiece')), { target: { value: 'Dr.' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.suffix')), { target: { value: 'Jr.' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.surnamePrefix')), {
      target: { value: 'von' },
    });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.nickname')), { target: { value: 'Anya' } });

    expect(screen.getByRole('status')).toHaveTextContent('Anna|Maria|Petrova|Dr.|Jr.');
  });

  it('keeps a name-level attachment panel next to the name', () => {
    const initial = emptyNameDraft();
    renderUi(
      <NamesSection
        names={[initial]}
        onChange={() => undefined}
        renderAttachments={(name) => <span>attachments:{name.id}</span>}
      />,
    );

    expect(screen.getByText(`attachments:${initial.id}`)).toBeInTheDocument();
  });

  it('offers the name types with their user-facing labels', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);
    for (const type of [
      'birth',
      'maiden',
      'married',
      'adoptive',
      'double-barrelled',
      'family',
      'formal',
      'immigrant',
      'aka',
      'professional',
      'religious',
      'nick',
      'variation',
      'other',
    ] as const) {
      expect(screen.getAllByRole('option', { name: nls.t(`features.tree.names.type.${type}`) }).length).toBeGreaterThan(
        0,
      );
    }
  });

  it('adds a new name as Other so it does not take over the default', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.names.add') }));
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(2);
    expect(selects[1]).toHaveValue('other');
  });
});
