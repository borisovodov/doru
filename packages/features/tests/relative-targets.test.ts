import { describe, expect, it } from 'vitest';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { relativeCandidateIssue, resolveRelativeTarget, unionAddRelations } from '../src/tree/relativeTargets';
import { nls } from '../src/nls';

function person(id: string, given: string, surname = 'Person'): NewRecord<PersonRecord> {
  return {
    id,
    sex: 'U',
    names: [
      {
        id: `name-${id}`,
        givenName: given,
        surname,
      },
    ],
    facts: [],
  };
}

function family(id: string, partners: string[], children: string[] = []): NewRecord<FamilyRecord> {
  return { id, partners, children };
}

const pat = person('pat', 'Pat', 'Anchor');
const sam = person('sam', 'Sam', 'First');
const sky = person('sky', 'Sky', 'Second');
const childOne = person('child-one', 'Child', 'One');
const childTwo = person('child-two', 'Child', 'Two');
const personById = new Map([pat, sam, sky, childOne, childTwo].map((record) => [record.id, record]));

const noPartner = nls.t('tree.canvas.relative.noPartner');
const newFamily = nls.t('tree.canvas.newFamily');
const existingFamily = nls.t('tree.canvas.relative.existingFamily');

describe('resolveRelativeTarget — child', () => {
  it('starts a new union when the person has no partner family', () => {
    expect(resolveRelativeTarget('child', pat.id, [], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-union', anchorPersonId: pat.id },
    });
  });

  it('uses the only partner family directly', () => {
    const only = family('family-one', [pat.id, sam.id], [childOne.id]);
    expect(resolveRelativeTarget('child', pat.id, [only], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'family', familyId: only.id },
    });
  });

  it('asks which union when several partner families exist', () => {
    const first = family('family-first', [pat.id, sam.id], [childOne.id]);
    const second = family('family-second', [pat.id, sky.id]);
    const choice = resolveRelativeTarget('child', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.title).toBe(nls.t('tree.canvas.relative.childWith'));
    expect(choice.options).toHaveLength(3);
    expect(choice.options[0]).toMatchObject({
      id: first.id,
      target: { kind: 'family', familyId: first.id },
      label: 'Sam First',
      partnerId: sam.id,
      childCount: 1,
    });
    expect(choice.options[1]).toMatchObject({
      id: second.id,
      target: { kind: 'family', familyId: second.id },
      label: 'Sky Second',
      partnerId: sky.id,
      childCount: 0,
    });
    expect(choice.options[2]).toMatchObject({
      target: { kind: 'new-union', anchorPersonId: pat.id },
      label: noPartner,
      hint: newFamily,
      startsNewFamily: true,
    });
  });

  it('distinguishes duplicate partners by their children', () => {
    const first = family('family-first', [pat.id, sam.id], [childOne.id]);
    const second = family('family-second', [pat.id, sam.id], [childTwo.id]);
    const choice = resolveRelativeTarget('child', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.options.map((option) => option.label)).toEqual([
      'Sam First · Child One',
      'Sam First · Child Two',
      noPartner,
    ]);
  });

  it('falls back to the family id fragment for duplicate childless partners', () => {
    const first = family('aaaaaaaa-1', [pat.id, sam.id]);
    const second = family('bbbbbbbb-2', [pat.id, sam.id]);
    const choice = resolveRelativeTarget('child', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.options.map((option) => option.label)).toEqual([
      'Sam First · aaaaaaaa',
      'Sam First · bbbbbbbb',
      noPartner,
    ]);
  });

  it('labels a partnerless family and disambiguates duplicates', () => {
    const first = family('aaaaaaaa-1', [pat.id], [childOne.id]);
    const second = family('bbbbbbbb-2', [pat.id]);
    const choice = resolveRelativeTarget('child', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.options[0]).toMatchObject({
      label: `${noPartner} · Child One`,
      hint: existingFamily,
      childCount: 1,
    });
    expect(choice.options[1]).toMatchObject({ label: `${noPartner} · bbbbbbbb`, hint: existingFamily });
    expect(choice.options[1]?.partnerId).toBeUndefined();
  });
});

describe('resolveRelativeTarget — spouse', () => {
  it('always starts a new union and never opens a submenu', () => {
    const partnerFamily = family('family-one', [pat.id, sam.id]);
    expect(resolveRelativeTarget('spouse', pat.id, [partnerFamily], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-union', anchorPersonId: pat.id },
    });
  });
});

describe('resolveRelativeTarget — parent', () => {
  it('starts a new parent family when none exists', () => {
    expect(resolveRelativeTarget('parent', pat.id, [family('other', [sam.id])], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-parent-family', childId: pat.id },
    });
  });

  it('fills the only parent family when it has an open slot', () => {
    const only = family('parent-one', [sam.id], [pat.id]);
    expect(resolveRelativeTarget('parent', pat.id, [only], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'family', familyId: only.id },
    });
  });

  it('fills a parentless union directly', () => {
    const only = family('parentless', [], [pat.id]);
    expect(resolveRelativeTarget('parent', pat.id, [only], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'family', familyId: only.id },
    });
  });

  it('starts a new parent family when the only family already has two partners', () => {
    const only = family('parent-full', [sam.id, sky.id], [pat.id]);
    expect(resolveRelativeTarget('parent', pat.id, [only], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-parent-family', childId: pat.id },
    });
  });

  it('lists only parent families with an open slot when several exist', () => {
    const open = family('parent-open', [sam.id], [pat.id]);
    const full = family('parent-full', [sam.id, sky.id], [pat.id]);
    const parentless = family('parentless', [], [pat.id]);
    const choice = resolveRelativeTarget('parent', pat.id, [open, full, parentless], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.title).toBe(nls.t('tree.canvas.relative.parentWith'));
    expect(choice.options.map((option) => option.id)).toEqual([open.id, parentless.id, 'new-family']);
    expect(choice.options[0]).toMatchObject({ target: { kind: 'family', familyId: open.id }, label: 'Sam First' });
    expect(choice.options[1]).toMatchObject({
      target: { kind: 'family', familyId: parentless.id },
      label: 'Pat Anchor …',
    });
    expect(choice.options[2]).toMatchObject({
      target: { kind: 'new-parent-family', childId: pat.id },
      label: newFamily,
      startsNewFamily: true,
    });
  });

  it('starts a new parent family when every existing one is full', () => {
    const first = family('parent-one', [sam.id, sky.id], [pat.id]);
    const second = family('parent-two', [sam.id, childOne.id], [pat.id]);
    expect(resolveRelativeTarget('parent', pat.id, [first, second], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-parent-family', childId: pat.id },
    });
  });

  it('disambiguates duplicate parent-family labels', () => {
    const first = family('aaaaaaaa-1', [sam.id], [pat.id]);
    const second = family('bbbbbbbb-2', [sam.id], [pat.id]);
    const choice = resolveRelativeTarget('parent', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.options.map((option) => option.label)).toEqual([
      'Sam First · Pat Anchor · aaaaaaaa',
      'Sam First · Pat Anchor · bbbbbbbb',
      newFamily,
    ]);
  });
});

describe('resolveRelativeTarget — sibling', () => {
  it('starts a new parent family when none exists', () => {
    expect(resolveRelativeTarget('sibling', pat.id, [], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'new-parent-family', childId: pat.id },
    });
  });

  it('uses the only parent family directly, even when it is full', () => {
    const only = family('parent-full', [sam.id, sky.id], [pat.id]);
    expect(resolveRelativeTarget('sibling', pat.id, [only], personById)).toEqual({
      kind: 'direct',
      target: { kind: 'family', familyId: only.id },
    });
  });

  it('lists every parent family plus a new one', () => {
    const first = family('parent-one', [sam.id], [pat.id]);
    const second = family('parent-two', [sam.id, sky.id], [pat.id]);
    const choice = resolveRelativeTarget('sibling', pat.id, [first, second], personById);

    expect(choice.kind).toBe('submenu');
    if (choice.kind !== 'submenu') {
      return;
    }
    expect(choice.title).toBe(nls.t('tree.canvas.relative.siblingWith'));
    expect(choice.options.map((option) => option.id)).toEqual([first.id, second.id, 'new-family']);
    expect(choice.options[2]).toMatchObject({
      target: { kind: 'new-parent-family', childId: pat.id },
      label: newFamily,
    });
  });
});

describe('relativeCandidateIssue', () => {
  it('blocks someone already in the chosen family in that role', () => {
    const partnerFamily = family('partner-family', [pat.id, sam.id], [childOne.id]);
    const parentFamily = family('parent-family', [sam.id], [pat.id]);

    expect(
      relativeCandidateIssue('child', pat.id, childOne.id, { kind: 'family', familyId: partnerFamily.id }, [
        partnerFamily,
      ]),
    ).toBe('alreadyChild');
    expect(
      relativeCandidateIssue('sibling', pat.id, childOne.id, { kind: 'family', familyId: partnerFamily.id }, [
        partnerFamily,
      ]),
    ).toBe('alreadyChild');
    expect(
      relativeCandidateIssue('parent', pat.id, sam.id, { kind: 'family', familyId: parentFamily.id }, [parentFamily]),
    ).toBe('alreadyParent');
    expect(
      relativeCandidateIssue('spouse', pat.id, sam.id, { kind: 'new-union', anchorPersonId: pat.id }, [partnerFamily]),
    ).toBe('alreadySpouse');
  });

  it('blocks links that would close a parent cycle', () => {
    const patParentFamily = family('pat-parents', [sam.id], [pat.id]);
    const patChildFamily = family('pat-children', [pat.id], [childOne.id]);
    const grandchild = person('grandchild', 'Grand', 'Child');
    const childFamily = family('child-family', [childOne.id], [grandchild.id]);
    const families = [patParentFamily, patChildFamily, childFamily];

    expect(
      relativeCandidateIssue('child', pat.id, sam.id, { kind: 'new-union', anchorPersonId: pat.id }, families),
    ).toBe('cycle');
    expect(
      relativeCandidateIssue('parent', pat.id, childOne.id, { kind: 'new-parent-family', childId: pat.id }, families),
    ).toBe('cycle');
    expect(
      relativeCandidateIssue('sibling', pat.id, sam.id, { kind: 'family', familyId: patParentFamily.id }, families),
    ).toBe('cycle');
    expect(
      relativeCandidateIssue('spouse', pat.id, childOne.id, { kind: 'family', familyId: patChildFamily.id }, families),
    ).toBe('cycle');
    expect(
      relativeCandidateIssue(
        'spouse',
        pat.id,
        grandchild.id,
        { kind: 'family', familyId: patChildFamily.id },
        families,
      ),
    ).toBe('cycle');
  });

  it('allows an unrelated existing person', () => {
    const familyOne = family('partner-family', [pat.id, sam.id]);
    const unrelated = person('other', 'Other', 'Person');
    expect(
      relativeCandidateIssue('child', pat.id, unrelated.id, { kind: 'family', familyId: familyOne.id }, [familyOne]),
    ).toBeUndefined();
  });
});

describe('unionAddRelations', () => {
  it('offers nothing for a parentless union', () => {
    expect(unionAddRelations(family('parentless', [], ['child']))).toEqual([]);
  });

  it('offers a child for any union with a partner', () => {
    expect(unionAddRelations(family('couple', ['a', 'b']))).toEqual(['child']);
    expect(unionAddRelations(family('single', ['a']))).toEqual(['child']);
  });

  it('offers a spouse only to complete a single-parent family with a child', () => {
    expect(unionAddRelations(family('single-parent', ['a'], ['c']))).toEqual(['child', 'spouse']);
    expect(unionAddRelations(family('single-parentless', ['a']))).toEqual(['child']);
  });
});
