import { describe, expect, it } from 'vitest';
import type { FactRecord } from '@doru/domain';
import { emptyDate } from '../src/domain/person/draft';
import {
  emptyFactDraft,
  factDraftMatches,
  factDraftToRecord,
  factFromPreset,
  factPresetExists,
  factRecordsEqual,
  factToDraft,
  mergeFactDraft,
  setFactType,
} from '../src/domain/fact/factDraft';

const fact = (overrides: Partial<FactRecord> = {}): FactRecord => ({
  id: 'F1',
  personId: 'P1',
  type: 'BIRT',
  ...overrides,
});

describe('fact presets', () => {
  it('matches an equivalent type and negation only', () => {
    const facts = [
      { type: 'DEAT' as const, negation: undefined },
      { type: 'DEAT' as const, negation: true },
    ];
    expect(factPresetExists(facts, { type: 'DEAT' })).toBe(true);
    expect(factPresetExists(facts, { type: 'DEAT', negation: true })).toBe(true);
    expect(factPresetExists([{ type: 'DEAT', negation: true }], { type: 'DEAT' })).toBe(false);
    expect(factPresetExists([{ type: 'DEAT' }], { type: 'DEAT', negation: true })).toBe(false);
    expect(factPresetExists(facts, { type: 'BIRT' })).toBe(false);
  });

  it('does not match a dated negation to a date-less preset', () => {
    const dated = [
      { type: 'DEAT' as const, negation: true, date: { kind: 'period' as const, component: { year: 1900 } } },
    ];
    expect(factPresetExists(dated, { type: 'DEAT', negation: true, dateLess: true })).toBe(false);
    expect(factPresetExists(dated, { type: 'DEAT', negation: true })).toBe(true);
    expect(factPresetExists([{ type: 'DEAT', negation: true }], { type: 'DEAT', negation: true, dateLess: true })).toBe(
      true,
    );
  });

  it('builds a bare owned fact with the preset claim', () => {
    const dead = factFromPreset({ personId: 'P1' }, { type: 'DEAT' });
    expect(dead).toMatchObject({ personId: 'P1', type: 'DEAT' });
    expect(dead.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(dead.negation).toBeUndefined();
    expect(factFromPreset({ personId: 'P1' }, { type: 'DEAT', negation: true })).toMatchObject({
      personId: 'P1',
      type: 'DEAT',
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
      type: '',
      value: '',
      negation: false,
      date: emptyDate(),
      agency: '',
      religiousAffiliation: '',
      cause: '',
      relatedFamilyId: '',
      adoptedBy: '',
      adoptionPhrase: '',
    });
  });
});

describe('factToDraft / factDraftToRecord', () => {
  it('round-trips every field', () => {
    const source = fact({
      type: 'ADOP',
      value: 'fell',
      negation: true,
      date: { kind: 'range', component: { year: 1990 }, end: { year: 1992 } },
      placeId: 'PL1',
      addressId: 'AD1',
      agency: 'Archive',
      religiousAffiliation: 'Orthodox',
      cause: 'pneumonia',
      eventFamilyId: 'FAM1',
      adoptedBy: 'BOTH',
      adoptionPhrase: 'both parents',
    });
    const draft = factToDraft(source);
    expect(draft).toMatchObject({
      id: 'F1',
      personId: 'P1',
      type: 'ADOP',
      value: 'fell',
      negation: true,
      date: { ...emptyDate(), year: '1990', endYear: '1992', kind: 'range' },
      placeId: 'PL1',
      addressId: 'AD1',
      agency: 'Archive',
      religiousAffiliation: 'Orthodox',
      cause: 'pneumonia',
      relatedFamilyId: 'FAM1',
      adoptedBy: 'BOTH',
      adoptionPhrase: 'both parents',
    });
    expect(factDraftToRecord(draft)).toEqual(source);
  });

  it('drops empty optional fields', () => {
    const draft = emptyFactDraft({ personId: 'P1' });
    const record = factDraftToRecord({ ...draft, type: 'BIRT' });
    expect(record).toEqual({
      id: draft.id,
      personId: 'P1',
      familyId: undefined,
      type: 'BIRT',
      value: undefined,
      negation: undefined,
      date: undefined,
      placeId: undefined,
      addressId: undefined,
      agency: undefined,
      religiousAffiliation: undefined,
      cause: undefined,
    });
  });

  it('defaults an empty type to the owner default', () => {
    expect(factDraftToRecord(emptyFactDraft({ personId: 'P1' })).type).toBe('BIRT');
    expect(factDraftToRecord(emptyFactDraft({ familyId: 'F1' })).type).toBe('MARR');
  });

  it('drops the event family and adoption marker for a non-ADOP type', () => {
    const source = fact({
      type: 'ADOP',
      eventFamilyId: 'F1',
      adoptedBy: 'BOTH',
      adoptionPhrase: 'both parents',
    });
    const draft = factToDraft(source);
    const record = factDraftToRecord({ ...draft, type: 'DEAT' });
    expect(record.eventFamilyId).toBeUndefined();
    expect(record.adoptedBy).toBeUndefined();
    expect(record.adoptionPhrase).toBeUndefined();
  });

  it('drops negation for an attribute type', () => {
    const source = fact({ type: 'DEAT', negation: true });
    const draft = factToDraft(source);
    const record = factDraftToRecord({ ...draft, type: 'OCCU' }, source);
    expect(record.negation).toBeUndefined();
  });

  it('keeps the place link separate from the date', () => {
    const draft = factToDraft(fact({ date: { kind: 'exact', component: { year: 1900 } }, placeId: 'PL1' }));
    const record = factDraftToRecord(draft);
    expect(record.placeId).toBe('PL1');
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
    });
    const draft = factToDraft(source);
    draft.value = 'edited elsewhere';
    const record = factDraftToRecord(draft, source);
    expect(record.date).toEqual(source.date);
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

describe('setFactType', () => {
  it('clears the event family and adoption details outside their types', () => {
    const draft = factToDraft(fact({ type: 'ADOP', eventFamilyId: 'F1', adoptedBy: 'HUSB', adoptionPhrase: 'x' }));
    expect(setFactType(draft, 'DEAT')).toMatchObject({
      relatedFamilyId: '',
      adoptedBy: '',
      adoptionPhrase: '',
    });
  });

  it('keeps a same-type event negation but drops it on a type change', () => {
    const draft = factToDraft(fact({ type: 'DEAT', negation: true }));
    expect(setFactType(draft, 'DEAT').negation).toBe(true);
    expect(setFactType(draft, 'BIRT').negation).toBe(false);
  });
});

describe('factDraftMatches', () => {
  it('accepts an untouched draft and rejects edited fields', () => {
    const source = fact({ value: 'Teacher' });
    const draft = factToDraft(source);
    expect(factDraftMatches(draft, source)).toBe(true);
    expect(factDraftMatches({ ...draft, value: 'Head teacher' }, source)).toBe(false);
  });

  it('treats a staged place as dirty', () => {
    const source = fact();
    const draft = factToDraft(source);
    expect(factDraftMatches({ ...draft, newPlace: { id: 'PL2', place: 'New place' } }, source)).toBe(false);
  });
});

describe('factRecordsEqual', () => {
  it('acknowledges a saved date regardless of key order or its row id', () => {
    const submitted = fact({ date: { kind: 'exact', component: { year: 1816 } } });
    const stored = fact({ date: { id: 'D1', component: { year: 1816 }, kind: 'exact' } });
    expect(factRecordsEqual(submitted, stored)).toBe(true);
    expect(factRecordsEqual(submitted, fact({ date: { id: 'D1', kind: 'exact', component: { year: 1815 } } }))).toBe(
      false,
    );
    expect(factRecordsEqual(submitted, fact({ value: 'Different' }))).toBe(false);
  });
});

describe('mergeFactDraft', () => {
  it('keeps edited fields and accepts refreshed untouched fields', () => {
    const base = fact({ value: 'Teacher' });
    const current = { ...factToDraft(base), value: 'Head teacher' };
    const refreshed = factToDraft(fact({ value: 'Teacher', cause: 'Refreshed cause' }));
    expect(mergeFactDraft(current, factToDraft(base), refreshed)).toMatchObject({
      value: 'Head teacher',
      cause: 'Refreshed cause',
    });
  });
});
