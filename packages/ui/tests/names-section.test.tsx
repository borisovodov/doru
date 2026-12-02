import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NamesSection, emptyNameDraft, emptyVariantDraft, type NameDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const kindLabel = nls.t('features.tree.date.kind');

function StatefulNames({ initial }: { initial: NameDraft[] }) {
  const [names, setNames] = useState(initial);
  return <NamesSection names={names} onChange={setNames} />;
}

describe('NamesSection validity period', () => {
  it('keeps the chosen date type on an empty name date', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);

    fireEvent.change(screen.getByLabelText(kindLabel), { target: { value: 'about' } });
    expect(screen.getByLabelText(kindLabel)).toHaveValue('about');
  });

  it('keeps the chosen date type on an empty variant date', () => {
    renderUi(<StatefulNames initial={[{ ...emptyNameDraft(), variants: [emptyVariantDraft()] }]} />);

    const kinds = screen.getAllByLabelText(kindLabel);
    expect(kinds).toHaveLength(2);
    fireEvent.change(kinds[1]!, { target: { value: 'before' } });
    expect(screen.getAllByLabelText(kindLabel)[1]).toHaveValue('before');
  });
});
