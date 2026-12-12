import { useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NamesSection, emptyNameDraft, type NameDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const NAME_TYPE_KEYS = [
  'features.tree.names.type.birth',
  'features.tree.names.type.maiden',
  'features.tree.names.type.married',
  'features.tree.names.type.immigrant',
  'features.tree.names.type.aka',
  'features.tree.names.type.professional',
  'features.tree.names.type.religious',
] as const;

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
        {[name?.givenName, name?.middleName, name?.patronymic, name?.surname, name?.namePrefix, name?.nameSuffix]
          .filter(Boolean)
          .join('|')}
      </output>
    </>
  );
}

describe('NamesSection name fields', () => {
  it('edits the prefix/given/middle/patronymic/surname-prefix/surname/suffix/nickname fields', () => {
    renderUi(<StatefulNamesWithSummary initial={[emptyNameDraft()]} />);

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.given')), { target: { value: 'Anna' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.middleName')), {
      target: { value: 'Maria' },
    });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.patronymic')), {
      target: { value: 'Petrovich' },
    });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.surname')), { target: { value: 'Petrova' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.namePrefix')), { target: { value: 'Dr.' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.nameSuffix')), { target: { value: 'Jr.' } });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.surnamePrefix')), {
      target: { value: 'von' },
    });
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.names.nickname')), { target: { value: 'Anya' } });

    expect(screen.getByRole('status')).toHaveTextContent('Anna|Maria|Petrovich|Petrova|Dr.|Jr.');
  });

  it('does not repeat the assembled name above the fields', () => {
    renderUi(<StatefulNames initial={[{ ...emptyNameDraft(), givenName: 'Ivan', surname: 'Petrov' }]} />);

    expect(screen.queryByText('Ivan Petrov')).not.toBeInTheDocument();
  });

  it('lists the name fields in reading order', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);

    const fields = screen
      .getAllByRole('textbox')
      .map((input) => input.getAttribute('name'))
      .filter((name): name is string => name !== null);

    expect(fields).toEqual([
      'namePrefix',
      'givenName',
      'middleName',
      'patronymic',
      'surnamePrefix',
      'surname',
      'nameSuffix',
      'nickname',
    ]);
  });

  it('shows the patronymic in the main grid instead of a details disclosure', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);

    expect(screen.getByLabelText(nls.t('features.tree.names.patronymic'))).toHaveAttribute('name', 'patronymic');
    expect(document.querySelector('details')).toBeNull();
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

  it('keeps the untyped default name and removes other names', () => {
    const defaultName = emptyNameDraft();
    const alias = { ...emptyNameDraft('aka'), givenName: 'Vanya' };
    renderUi(<StatefulNames initial={[defaultName, alias]} />);

    expect(screen.getAllByRole('button', { name: nls.t('features.tree.names.remove') })).toHaveLength(1);
    expect(screen.getByText(nls.t('features.tree.names.type.aka'))).toBeInTheDocument();
  });

  it('protects the first name when no untyped name is present', () => {
    renderUi(<StatefulNames initial={[{ ...emptyNameDraft('birth'), givenName: 'Anna' }]} />);

    expect(screen.queryByRole('button', { name: nls.t('features.tree.names.remove') })).not.toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.names.type.birth'))).toBeInTheDocument();
  });

  it('adds a new name with the type chosen in the menu', () => {
    renderUi(<StatefulNames initial={[emptyNameDraft()]} />);

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.names.add') }));
    const menu = screen.getByRole('menu');
    for (const key of NAME_TYPE_KEYS) {
      expect(within(menu).getByRole('menuitem', { name: nls.t(key) })).toBeInTheDocument();
    }

    fireEvent.click(within(menu).getByRole('menuitem', { name: nls.t('features.tree.names.type.birth') }));

    expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))).toHaveLength(2);
    expect(screen.getByText(nls.t('features.tree.names.type.birth'))).toBeInTheDocument();
    expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))[1]).toHaveFocus();
  });
});
