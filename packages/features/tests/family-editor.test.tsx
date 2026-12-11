import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { emptyChildLinkDraft, emptyFamilyDraft } from '@doru/ui/domain';
import type { PersonRecord } from '@doru/domain';
import { FamilyEditor } from '@doru/features';
import type { FamilyEditorApi } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const ada: PersonRecord = {
  id: 'person-ada',
  sex: 'F',
  names: [
    {
      id: 'name-ada',
      givenName: 'Ada',
      surname: 'Lovelace',
    },
  ],
  facts: [],
};

const grace: PersonRecord = {
  id: 'person-grace',
  sex: 'F',
  names: [
    {
      id: 'name-grace',
      givenName: 'Grace',
      surname: 'Hopper',
    },
  ],
  facts: [],
};

async function renderEditor(draft = emptyFamilyDraft()) {
  const onChange = vi.fn();
  const api = stubApi<FamilyEditorApi>({
    getFacts: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
  });

  renderUi(
    <FamilyEditor
      draft={draft}
      onChange={onChange}
      persons={[ada, grace]}
      families={[]}
      sources={[]}
      api={api}
      onOpenSource={vi.fn()}
    />,
  );

  await act(async () => {});
  return { draft, onChange };
}

describe('FamilyEditor', () => {
  it('adds a partner and a child from the candidate lists', async () => {
    const { onChange } = await renderEditor();
    const selects = screen.getAllByRole('combobox');
    const addPartner = screen.getByRole('button', { name: nls.t('features.tree.families.addPartner') });
    const addChild = screen.getByRole('button', { name: nls.t('features.tree.families.addChild') });
    expect(addPartner).toBeDisabled();
    expect(addChild).toBeDisabled();

    fireEvent.change(selects[0]!, { target: { value: ada.id } });
    expect(addPartner).toBeEnabled();
    fireEvent.click(addPartner);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ partnerLinks: [expect.objectContaining({ personId: ada.id })] }),
    );

    fireEvent.change(selects[1]!, { target: { value: grace.id } });
    expect(addChild).toBeEnabled();
    fireEvent.click(addChild);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ childLinks: [expect.objectContaining({ childId: grace.id })] }),
    );
  });

  it('reports a child phrase through onChange', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      childLinks: [emptyChildLinkDraft('person-grace')],
    };
    const { onChange } = await renderEditor(draft);

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.family.childPhrase')), {
      target: { value: 'first child' },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        childLinks: [expect.objectContaining({ childId: 'person-grace', phrase: 'first child' })],
      }),
    );
  });
});
