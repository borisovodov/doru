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
  const pieces = names[0]?.pieces.map((piece) => `${piece.kind}:${piece.value}`).join('|') ?? '';
  return (
    <>
      <NamesSection names={names} onChange={setNames} />
      <output>{pieces}</output>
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

describe('NamesSection name pieces', () => {
  it('edits the first/middle/last/title/suffix/prefix/nickname pieces', () => {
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

    expect(screen.getByRole('status')).toHaveTextContent(
      'GIVN:Anna|GIVN:Maria|SURN:Petrova|NPFX:Dr.|NSFX:Jr.|SPFX:von|NICK:Anya',
    );
  });

  it('edits every extra GIVN through Middle Name without a duplicate piece row', () => {
    const initial = emptyNameDraft();
    initial.pieces = [
      { id: 'G1', kind: 'GIVN', value: 'Anna', position: 0 },
      { id: 'G2', kind: 'GIVN', value: 'Maria', position: 1 },
      { id: 'G3', kind: 'GIVN', value: 'Elisabeth', position: 2 },
      { id: 'S1', kind: 'SURN', value: 'Petrova', position: 3 },
    ];
    renderUi(<StatefulNamesWithSummary initial={[initial]} />);

    const middle = screen.getByLabelText(nls.t('features.tree.names.middleName'));
    expect(middle).toHaveValue('Maria Elisabeth');
    expect(screen.queryByLabelText(nls.t('features.tree.names.piece.value'))).toBeNull();
    expect(screen.queryAllByRole('option', { name: nls.t('features.tree.names.piece.GIVN') })).toHaveLength(0);

    fireEvent.change(middle, { target: { value: 'Maria Anna' } });

    // The single Middle Name field owns the ordered GIVN extras and writes
    // them as one string; the advanced list does not repeat any GIVN row.
    expect(screen.getByRole('status')).toHaveTextContent('GIVN:Anna|GIVN:Maria Anna|SURN:Petrova');
    expect(screen.queryByLabelText(nls.t('features.tree.names.piece.value'))).toBeNull();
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
