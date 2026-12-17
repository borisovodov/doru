import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { emptyChildLinkDraft, emptyFamilyDraft, emptyPartnerLinkDraft } from '@doru/ui/domain';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { FamilyEditor } from '@doru/features';
import type { FamilyEditorApi } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const ada: NewRecord<PersonRecord> = {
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

const katherine: NewRecord<PersonRecord> = {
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

const grace: NewRecord<PersonRecord> = {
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

const alan: NewRecord<PersonRecord> = {
  id: 'person-alan',
  sex: 'M',
  names: [
    {
      id: 'name-alan',
      givenName: 'Alan',
      surname: 'Turing',
    },
  ],
  facts: [],
};

const sam: NewRecord<PersonRecord> = {
  id: 'person-sam',
  sex: 'U',
  names: [
    {
      id: 'name-sam',
      givenName: 'Sam',
      surname: 'Riley',
    },
  ],
  facts: [],
};

async function renderEditor(
  draft = emptyFamilyDraft(),
  options: { onOpenPerson?: ((personId: string) => void) | undefined } = {},
) {
  const onChange = vi.fn();
  const api = stubApi<FamilyEditorApi>({
    getFacts: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
  });
  const element = (nextDraft: typeof draft) => (
    <FamilyEditor
      draft={nextDraft}
      onChange={onChange}
      persons={[ada, grace, katherine, alan, sam]}
      factCounts={new Map()}
      api={api}
      onOpenPerson={options.onOpenPerson}
    />
  );

  const view = renderUi(element(draft));
  await act(async () => {});
  return {
    draft,
    onChange,
    rerender: async (nextDraft: typeof draft) => {
      view.rerender(element(nextDraft));
      await act(async () => {});
    },
  };
}

function draftWithPartners(partnerIds: string[]) {
  return {
    ...emptyFamilyDraft(),
    partnerLinks: partnerIds.map((personId) => emptyPartnerLinkDraft(personId)),
    childLinks: [emptyChildLinkDraft('person-grace')],
  };
}

describe('FamilyEditor', () => {
  it('renders partners and children as list rows', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id), emptyPartnerLinkDraft(katherine.id)],
      childLinks: [emptyChildLinkDraft(grace.id)],
    };
    await renderEditor(draft);

    const partners = screen.getByRole('region', { name: nls.t('features.tree.families.partners') });
    const children = screen.getByRole('region', { name: nls.t('features.tree.families.children') });
    expect(within(partners).getAllByRole('listitem')).toHaveLength(2);
    expect(within(children).getAllByRole('listitem')).toHaveLength(1);
    expect(within(partners).getAllByRole('button', { name: nls.t('features.tree.family.removeMember') })).toHaveLength(
      2,
    );
    expect(
      within(children).getByRole('button', { name: nls.t('features.tree.family.removeMember') }),
    ).toBeInTheDocument();
    expect(
      within(children).getByLabelText(nls.t('features.tree.family.parentRelation', 'Ada Lovelace')),
    ).toBeInTheDocument();
  });

  it('opens person tabs from partner and child names', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id), emptyPartnerLinkDraft(katherine.id)],
      childLinks: [emptyChildLinkDraft(grace.id)],
    };
    const onOpenPerson = vi.fn();
    await renderEditor(draft, { onOpenPerson });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.open', 'Ada Lovelace') }));
    expect(onOpenPerson).toHaveBeenCalledWith(ada.id);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.open', 'Grace Hopper') }));
    expect(onOpenPerson).toHaveBeenCalledWith(grace.id);
  });

  it('keeps person names as plain text without a navigation callback', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id)],
      childLinks: [emptyChildLinkDraft(grace.id)],
    };
    await renderEditor(draft);

    const partners = screen.getByRole('region', { name: nls.t('features.tree.families.wife') });
    const children = screen.getByRole('region', { name: nls.t('features.tree.families.children') });
    expect(within(partners).getByText('Ada Lovelace')).toBeInTheDocument();
    expect(within(children).getByText('Grace Hopper')).toBeInTheDocument();
    expect(within(partners).queryByRole('button', { name: nls.t('features.targets.open', 'Ada Lovelace') })).toBeNull();
    expect(within(children).queryByRole('button', { name: nls.t('features.targets.open', 'Grace Hopper') })).toBeNull();
  });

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
            parent1Relation: 'birth',
            parent2Relation: 'birth',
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

    const father = screen.getByLabelText(nls.t('features.tree.family.parent1Relation'));
    expect(Array.from(father.querySelectorAll('option')).some((option) => option.value === '')).toBe(false);

    fireEvent.change(father, { target: { value: 'step' } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        childLinks: [expect.objectContaining({ childId: 'person-grace', parent1Relation: 'step' })],
      }),
    );
  });

  it('shows an imported empty relation as a disabled blank option', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      childLinks: [{ ...emptyChildLinkDraft('person-grace'), parent1Relation: '', parent2Relation: '' }],
    };
    await renderEditor(draft);

    const father = screen.getByLabelText(nls.t('features.tree.family.parent1Relation'));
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
          parent1Relation: 'step',
          parent2Relation: 'birth',
        },
      ],
    };
    const { onChange } = await renderEditor(draft);
    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0]!, { target: { value: katherine.id } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.families.addHusband') }));

    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.childLinks[0]).toMatchObject({
      childId: grace.id,
      parent1Relation: 'step',
      parent2Relation: 'birth',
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

  it('uses husband, wife, father and mother terms for an opposite-sex pair', async () => {
    await renderEditor(draftWithPartners([alan.id, ada.id]));

    expect(screen.getByText(nls.t('features.tree.families.husbandAndWife'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.fatherRelation'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.motherRelation'))).toBeInTheDocument();
  });

  it('uses father and husband terms for a single male parent', async () => {
    await renderEditor(draftWithPartners([alan.id]));

    expect(screen.getByText(nls.t('features.tree.families.husband'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addWife') })).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.fatherRelation'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parent2Relation'))).toBeInTheDocument();
  });

  it('uses mother and wife terms for a single female parent', async () => {
    await renderEditor(draftWithPartners([ada.id]));

    expect(screen.getByText(nls.t('features.tree.families.wife'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addHusband') })).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.motherRelation'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parent2Relation'))).toBeInTheDocument();
  });

  it('labels same-sex parents by partner name without father or mother wording', async () => {
    await renderEditor(draftWithPartners([ada.id, grace.id]));

    expect(screen.getByText(nls.t('features.tree.families.partners'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parentRelation', 'Ada Lovelace'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parentRelation', 'Grace Hopper'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.family.fatherRelation'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.family.motherRelation'))).not.toBeInTheDocument();
  });

  it('falls back to neutral parent wording for unknown sex and single unknown parents', async () => {
    await renderEditor(draftWithPartners([sam.id]));

    expect(screen.getByText(nls.t('features.tree.families.partners'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('features.tree.families.addPartner') })).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parentRelation', 'Sam Riley'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parent2Relation'))).toBeInTheDocument();
  });

  it('switches terminology when the family becomes same-sex', async () => {
    const { rerender } = await renderEditor(draftWithPartners([alan.id]));
    expect(screen.getByLabelText(nls.t('features.tree.family.fatherRelation'))).toBeInTheDocument();

    await rerender(draftWithPartners([alan.id, ada.id]));
    expect(screen.getByLabelText(nls.t('features.tree.family.fatherRelation'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.motherRelation'))).toBeInTheDocument();

    await rerender(draftWithPartners([ada.id, grace.id]));
    expect(screen.getByLabelText(nls.t('features.tree.family.parentRelation', 'Ada Lovelace'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.family.parentRelation', 'Grace Hopper'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.family.fatherRelation'))).not.toBeInTheDocument();
  });

  it('moves child relations with the surviving parent when a partner is removed', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(alan.id), emptyPartnerLinkDraft(ada.id)],
      childLinks: [
        {
          ...emptyChildLinkDraft('person-grace'),
          parent1Relation: 'step',
          parent2Relation: 'birth',
        },
      ],
    };
    const { onChange } = await renderEditor(draft);
    fireEvent.click(screen.getAllByRole('button', { name: nls.t('features.tree.family.removeMember') })[0]!);

    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.partnerLinks.map((link: { personId: string }) => link.personId)).toEqual([ada.id]);
    expect(next.childLinks[0]).toMatchObject({
      childId: 'person-grace',
      parent1Relation: 'birth',
      parent2Relation: '',
    });
  });

  it('moves child relations with the existing parent when a new partner sorts first', async () => {
    const draft = {
      ...emptyFamilyDraft(),
      partnerLinks: [emptyPartnerLinkDraft(ada.id)],
      childLinks: [
        {
          ...emptyChildLinkDraft('person-grace'),
          parent1Relation: 'step',
          parent2Relation: 'birth',
        },
      ],
    };
    const { onChange } = await renderEditor(draft);
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0]!, { target: { value: alan.id } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.families.addHusband') }));

    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.partnerLinks.map((link: { personId: string }) => link.personId)).toEqual([alan.id, ada.id]);
    expect(next.childLinks[0]).toMatchObject({
      childId: 'person-grace',
      parent1Relation: 'birth',
      parent2Relation: 'step',
    });
  });
});
