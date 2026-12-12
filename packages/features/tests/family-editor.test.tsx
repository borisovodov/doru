import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { emptyChildLinkDraft, emptyFamilyDraft, emptyPartnerLinkDraft } from '@doru/ui/domain';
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

const katherine: PersonRecord = {
  id: 'person-katherine',
  sex: 'F',
  names: [
    {
      id: 'name-katherine',
      givenName: 'Katherine',
      surname: 'Johnson',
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
      persons={[ada, grace, katherine]}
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
      expect.objectContaining({
        childLinks: [
          expect.objectContaining({
            childId: grace.id,
            fatherRelation: 'birth',
            motherRelation: 'birth',
          }),
        ],
      }),
    );
  });

  it('reports a child relation change and offers no empty option', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      childLinks: [emptyChildLinkDraft('person-grace')],
    };
    const { onChange } = await renderEditor(draft);

    const father = screen.getByLabelText(nls.t('features.tree.family.fatherRelation'));
    expect(Array.from(father.querySelectorAll('option')).some((option) => option.value === '')).toBe(false);

    fireEvent.change(father, { target: { value: 'step' } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        childLinks: [expect.objectContaining({ childId: 'person-grace', fatherRelation: 'step' })],
      }),
    );
  });

  it('shows an imported empty relation as a disabled blank option', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      childLinks: [{ ...emptyChildLinkDraft('person-grace'), fatherRelation: '', motherRelation: '' }],
    };
    await renderEditor(draft);

    const father = screen.getByLabelText(nls.t('features.tree.family.fatherRelation'));
    const empty = Array.from(father.querySelectorAll('option')).find((option) => option.value === '');
    expect(empty).toBeDefined();
    expect(empty).toBeDisabled();
  });

  it('keeps existing child details when adding a partner', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id)],
      childLinks: [
        {
          ...emptyChildLinkDraft(grace.id),
          fatherRelation: 'step',
          motherRelation: 'birth',
        },
      ],
    };
    const { onChange } = await renderEditor(draft);
    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0]!, { target: { value: katherine.id } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.families.addPartner') }));

    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.childLinks[0]).toMatchObject({
      childId: grace.id,
      fatherRelation: 'step',
      motherRelation: 'birth',
    });
  });

  it('keeps existing partner details when adding a child', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id)],
      childLinks: [],
    };
    const { onChange } = await renderEditor(draft);
    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[1]!, { target: { value: grace.id } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.families.addChild') }));

    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.partnerLinks[0]).toMatchObject({ personId: ada.id });
  });
});
