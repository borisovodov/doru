import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NamesSection, emptyNameDraft, type NameDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const kindLabel = nls.t('features.tree.date.kind');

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

describe('NamesSection validity period', () => {
  it('keeps the chosen date type on an empty name date', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);

    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'about' } });
    expect(screen.getByLabelText(kindLabel)).toHaveValue('about');
  });
});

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

  it('offers the GEDCOM name types with their user-facing labels', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.birth') }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.maiden') }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.married') }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.aka') }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.nick') }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.variation') }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByRole('option', { name: nls.t('features.tree.names.type.other') }).length).toBeGreaterThan(0);
  });
});
