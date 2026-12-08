import { describe, expect, it } from 'vitest';
import type { FactRecord } from '@doru/domain';
import { emptyDate } from '../src/domain/person/draft';
import {
  emptyFactDraft,
  factDraftToRecord,
  factFromPreset,
  factKindLabel,
  factPresetExists,
  factToDraft,
} from '../src/domain/fact/factDraft';

const fact = (overrides: Partial<FactRecord> = {}): FactRecord => ({
  id: 'F1',
  personId: 'P1',
  tag: 'BIRT',
  ...overrides,
});

describe('fact presets', () => {
  it('matches an equivalent tag and negation only', () => {
    const facts = [
      { tag: 'DEAT', negation: undefined },
      { tag: 'DEAT', negation: true },
    ];
    expect(factPresetExists(facts, { tag: 'DEAT' })).toBe(true);
    expect(factPresetExists(facts, { tag: 'DEAT', negation: true })).toBe(true);
    expect(factPresetExists([{ tag: 'DEAT', negation: true }], { tag: 'DEAT' })).toBe(false);
    expect(factPresetExists([{ tag: 'DEAT' }], { tag: 'DEAT', negation: true })).toBe(false);
    expect(factPresetExists(facts, { tag: 'BIRT' })).toBe(false);
  });

  it('does not match a dated negation to a date-less preset', () => {
    const dated = [{ tag: 'DEAT', negation: true, date: { kind: 'period' as const, component: { year: 1900 } } }];
    expect(factPresetExists(dated, { tag: 'DEAT', negation: true, dateLess: true })).toBe(false);
    expect(factPresetExists(dated, { tag: 'DEAT', negation: true })).toBe(true);
    expect(factPresetExists([{ tag: 'DEAT', negation: true }], { tag: 'DEAT', negation: true, dateLess: true })).toBe(
      true,
    );
  });

  it('builds a bare owned fact with the preset claim', () => {
    const dead = factFromPreset({ personId: 'P1' }, { tag: 'DEAT' });
    expect(dead).toMatchObject({ personId: 'P1', tag: 'DEAT' });
    expect(dead.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(dead.negation).toBeUndefined();
    expect(factFromPreset({ personId: 'P1' }, { tag: 'DEAT', negation: true })).toMatchObject({
      personId: 'P1',
      tag: 'DEAT',
      negation: true,
    });
  });
});

describe('emptyFactDraft', () => {
  it('builds an empty draft with the owner ids and a fresh id', () => {
    const draft = emptyFactDraft({ personId: 'P1' });
    expect(draft.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(draft).toMatchObject({
      personId: 'P1',
      familyId: undefined,
      tag: '',
      type: '',
      value: '',
      negation: false,
      date: emptyDate(),
      sortDate: emptyDate(),
      agency: '',
      religiousAffiliation: '',
      cause: '',
      sentence: '',
      quality: '',
      ages: [],
      participants: [],
      flags: [],
      primary: false,
      relatedFamilyId: '',
      adoptedBy: '',
      adoptionPhrase: '',
    });
  });
});

describe('factToDraft / factDraftToRecord', () => {
  it('round-trips every field', () => {
    const source = fact({
      tag: 'DEAT',
      type: 'EVEN',
      value: 'fell',
      negation: true,
      date: { kind: 'range', component: { year: 1990 }, end: { year: 1992 } },
      sortDate: { kind: 'exact', component: { year: 1991 } },
      placeId: 'PL1',
      addressId: 'AD1',
      placePrefix: 'near',
      eventNumber: '7',
      birthLength: '52 cm',
      birthWeight: '3.4 kg',
      cemetery: 'Central',
      fna: true,
      descriptionAware: true,
      map: { latitude: 54.19, longitude: 37.61 },
      agency: 'Archive',
      religiousAffiliation: 'Orthodox',
      cause: 'pneumonia',
      sentence: 'He died in {0}.',
      quality: '2',
      ages: [
        { id: 'A1', role: 'HUSB', years: 67, phrase: 'old' },
        { id: 'A2', years: 5, months: 3 },
      ],
      participants: [
        { id: 'W1', personId: 'P2', role: 'witness', position: 0 },
        { id: 'W2', value: 'Unknown woman', position: 1 },
      ],
      flags: ['private', 'tentative'],
      primary: true,
      familyLinks: [{ id: 'FF1', familyId: 'FAM1', adoptedBy: 'BOTH', phrase: 'both parents', position: 0 }],
    });
    const draft = factToDraft(source);
    expect(draft).toMatchObject({
      id: 'F1',
      personId: 'P1',
      tag: 'DEAT',
      type: 'EVEN',
      value: 'fell',
      negation: true,
      date: { ...emptyDate(), year: '1990', endYear: '1992', kind: 'range' },
      sortDate: { ...emptyDate(), year: '1991' },
      placeId: 'PL1',
      addressId: 'AD1',
      placePrefix: 'near',
      eventNumber: '7',
      birthLength: '52 cm',
      birthWeight: '3.4 kg',
      cemetery: 'Central',
      fna: true,
      descriptionAware: true,
      mapLatitude: '54.19',
      mapLongitude: '37.61',
      agency: 'Archive',
      religiousAffiliation: 'Orthodox',
      cause: 'pneumonia',
      sentence: 'He died in {0}.',
      quality: '2',
      ages: source.ages,
      participants: source.participants,
      flags: ['private', 'tentative'],
      primary: true,
      relatedFamilyId: 'FAM1',
      familyLinkId: 'FF1',
      adoptedBy: 'BOTH',
      adoptionPhrase: 'both parents',
    });
    expect(factDraftToRecord(draft)).toEqual(source);
  });

  it('drops empty optional fields', () => {
    const draft = emptyFactDraft({ personId: 'P1' });
    const record = factDraftToRecord({ ...draft, tag: 'BIRT' });
    expect(record).toEqual({
      id: draft.id,
      personId: 'P1',
      familyId: undefined,
      tag: 'BIRT',
      type: undefined,
      value: undefined,
      negation: undefined,
      date: undefined,
      sortDate: undefined,
      placeId: undefined,
      addressId: undefined,
      agency: undefined,
      religiousAffiliation: undefined,
      cause: undefined,
      sentence: undefined,
      quality: undefined,
      ages: undefined,
      participants: undefined,
      flags: undefined,
      primary: undefined,
    });
  });

  it('defaults an empty tag to EVEN', () => {
    const record = factDraftToRecord(emptyFactDraft({ personId: 'P1' }));
    expect(record.tag).toBe('EVEN');
  });

  it('keeps the place link separate from the date', () => {
    const draft = factToDraft(fact({ date: { kind: 'exact', component: { year: 1900 } }, placeId: 'PL1' }));
    const record = factDraftToRecord(draft);
    expect(record.placeId).toBe('PL1');
    expect(record.sortDate).toBeUndefined();
  });

  it('preserves extra sub-row fields verbatim', () => {
    const source = fact({
      ages: [{ id: 'A1', bound: 'before', weeks: 2 }],
    });
    const record = factDraftToRecord(factToDraft(source));
    expect(record.ages).toEqual(source.ages);
  });

  it('keeps the invisible date fields of an unchanged fact on an unrelated edit', () => {
    const source = fact({
      date: {
        id: 'D1',
        kind: 'exact',
        calendar: 'julian',
        component: { year: 1900, month: 'OCT', day: 5 },
      },
      placeId: 'PL1',
      sortDate: { kind: 'exact', component: { year: 1899 } },
    });
    const draft = factToDraft(source);
    draft.value = 'edited elsewhere';
    const record = factDraftToRecord(draft, source);
    expect(record.date).toEqual(source.date);
    expect(record.sortDate).toEqual(source.sortDate);
    expect(record.placeId).toBe('PL1');
  });

  it('round-trips the calendar and kind when the visible fields change', () => {
    const source = fact({
      date: {
        id: 'D1',
        kind: 'about',
        calendar: 'julian',
        component: { year: 1900, month: 'OCT', day: 5 },
      },
    });
    const draft = factToDraft(source);
    draft.date.year = '1901';
    const record = factDraftToRecord(draft, source);
    expect(record.date).toEqual({
      id: 'D1',
      kind: 'about',
      calendar: 'julian',
      component: { year: 1901, month: 'OCT', day: 5 },
    });
  });

  it('keeps a newly selected place link', () => {
    const source = fact({ placeId: 'PL1' });
    const draft = factToDraft(source);
    draft.placeId = 'PL2';
    expect(factDraftToRecord(draft, source)).toMatchObject({ placeId: 'PL2' });
  });

  it('drops the place link when it is cleared', () => {
    const source = fact({ placeId: 'PL1' });
    const draft = factToDraft(source);
    draft.placeId = undefined;
    expect(factDraftToRecord(draft, source).placeId).toBeUndefined();
  });
});

describe('factKindLabel', () => {
  it('joins the tag and the subtype', () => {
    expect(factKindLabel(factToDraft(fact({ tag: 'EVEN', type: 'graduation' })))).toBe('EVEN · graduation');
    expect(factKindLabel(factToDraft(fact()))).toBe('BIRT');
    expect(factKindLabel(emptyFactDraft({}))).toBe('—');
  });

  it('preserves family links outside the edited first link', () => {
    const source = fact({
      familyLinks: [
        { id: 'L1', familyId: 'F1', position: 0 },
        { id: 'L2', familyId: 'F2', position: 1 },
      ],
    });
    const edited = factToDraft(source);
    edited.primary = true;
    expect(factDraftToRecord(edited, source).familyLinks).toEqual(source.familyLinks);

    const cleared = factDraftToRecord({ ...edited, relatedFamilyId: '' }, source);
    expect(cleared.familyLinks).toEqual([source.familyLinks![1]]);

    // A stale draft must not recreate a link removed by another writer, but
    // the unrelated link still survives.
    const refreshed: FactRecord = { ...source, familyLinks: [source.familyLinks![1]!] };
    expect(factDraftToRecord(edited, refreshed).familyLinks).toEqual([source.familyLinks![1]]);
  });
});
