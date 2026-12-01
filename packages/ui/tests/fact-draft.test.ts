import { describe, expect, it } from 'vitest';
import type { FactRecord } from '@doru/core';
import { emptyDate } from '../src/domain/person/draft';
import { emptyFactDraft, factDraftToRecord, factKindLabel, factToDraft } from '../src/domain/fact/factDraft';

const fact = (overrides: Partial<FactRecord> = {}): FactRecord => ({
  id: 'F1',
  personId: 'P1',
  tag: 'BIRT',
  ...overrides,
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
      place: '',
      placeIdTouched: false,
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
      place: 'Moscow',
      placeId: 'PL1',
      additionalPlaceIds: ['PL2'],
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
      place: 'Moscow',
      placeId: 'PL1',
      additionalPlaceIds: ['PL2'],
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
      place: undefined,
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

  it('reads the place separately from the date', () => {
    const draft = factToDraft(fact({ date: { kind: 'exact', component: { year: 1900 } }, place: 'Tula' }));
    draft.place = 'Kazan';
    const record = factDraftToRecord(draft);
    expect(record.place).toBe('Kazan');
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
      place: 'Tula',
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

  it('keeps a newly picked place link while the text changes', () => {
    const source = fact({ place: 'Moscow', placeId: 'PL1' });
    const draft = factToDraft(source);
    draft.place = 'Tula';
    draft.placeId = 'PL2';
    draft.placeIdTouched = true;
    expect(factDraftToRecord(draft, source)).toMatchObject({ place: 'Tula', placeId: 'PL2' });
  });

  it('keeps an explicitly reselected place link when its name changed', () => {
    const source = fact({ place: 'Tula', placeId: 'PL1' });
    const draft = factToDraft(source);
    draft.place = 'Moscow';
    draft.placeId = 'PL1';
    draft.placeIdTouched = true;
    expect(factDraftToRecord(draft, source)).toMatchObject({ place: 'Moscow', placeId: 'PL1' });
  });

  it('drops the place link when the place text changes', () => {
    const source = fact({ place: 'Tula', placeId: 'PL1' });
    const draft = factToDraft(source);
    draft.place = 'Kazan';
    const record = factDraftToRecord(draft, source);
    expect(record.place).toBe('Kazan');
    expect(record.placeId).toBeUndefined();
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
