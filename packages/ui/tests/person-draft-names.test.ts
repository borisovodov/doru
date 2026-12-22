import { describe, expect, it } from 'vitest';
import type { NameDraft, PersonDraft } from '../src/domain/person/draft';
import {
  defaultNameDraft,
  draftToRecord,
  emptyNameDraft,
  mergeNameDrafts,
  nameDraftEmpty,
  nameDraftToName,
  nameToDraft,
  newPersonDraft,
  personDraftMatches,
  personToDraft,
} from '../src/domain/person/draft';
import type { FactRecord, PersonName, PersonRecord, NewRecord } from '@doru/domain';
import { namePayload } from '@doru/domain';

const nameDraft = (overrides: Partial<NameDraft> = {}): NameDraft => ({
  ...emptyNameDraft(),
  givenName: 'Ivan',
  surname: 'Petrov',
  ...overrides,
});

const draft = (overrides: Partial<PersonDraft> = {}): PersonDraft => ({
  id: 'P1',
  names: [nameDraft()],
  namesTouched: true,
  sex: 'U',
  isNew: false,
  ...overrides,
});

const person = (overrides: Partial<NewRecord<PersonRecord>> = {}): NewRecord<PersonRecord> => ({
  id: 'P1',
  sex: 'U',
  names: [],
  facts: [],
  ...overrides,
});

describe('nameToDraft / nameDraftToName', () => {
  const sourceName: PersonName = {
    id: 'N1',
    type: 'maiden',
    givenName: 'Ivan',
    surname: 'Petrov',
  };

  it('copies and round-trips the structured fields', () => {
    const draftName = nameToDraft(sourceName);
    expect(draftName).toMatchObject({
      id: 'N1',
      type: 'maiden',
      givenName: 'Ivan',
      surname: 'Petrov',
    });
    const written = nameDraftToName(draftName);
    expect(written).toMatchObject({
      id: 'N1',
      type: 'maiden',
      givenName: 'Ivan',
      surname: 'Petrov',
    });
    expect(namePayload(written!)).toBe('Ivan Petrov');
  });

  it('treats an unknown stored name type as untyped in the editor', () => {
    expect(nameToDraft({ id: 'N1', type: 'custom', givenName: 'Ivan' }).type).toBe('');
  });

  it('preserves stored fields verbatim', () => {
    const stored: PersonName = {
      id: 'N1',
      givenName: 'Anna',
      middleName: 'Maria',
      surname: 'Schmidt',
    };
    const draftName = nameToDraft(stored);
    expect(draftName).toMatchObject({ givenName: 'Anna', middleName: 'Maria', surname: 'Schmidt' });
    const written = nameDraftToName(draftName);
    expect(written).toMatchObject({ givenName: 'Anna', middleName: 'Maria', surname: 'Schmidt' });
  });
});

describe('empty name detection', () => {
  it('drops names without text', () => {
    expect(nameDraftEmpty(nameDraft({ givenName: '', surname: '' }))).toBe(true);
    expect(nameDraftEmpty(nameDraft({ givenName: '', surname: '', type: 'maiden' }))).toBe(true);
    expect(nameDraftEmpty(nameDraft())).toBe(false);
    expect(nameDraftEmpty(nameDraft({ givenName: '', surname: '', patronymic: 'Ivanovna' }))).toBe(false);
  });
});

describe('new person draft', () => {
  it('offers the first name without a type', () => {
    const draft = newPersonDraft('Ada');
    expect(draft.names[0]?.type).toBe('');
    expect(nameDraftToName(draft.names[0]!)?.type).toBeUndefined();
  });
});

describe('defaultNameDraft', () => {
  it('ignores blank rows when choosing the editor header name', () => {
    const filled = nameDraft({ id: 'N1', type: 'married', givenName: 'Anna', surname: 'Petrova' });
    expect(defaultNameDraft(draft({ names: [emptyNameDraft(), filled] }))?.id).toBe('N1');
  });

  it('returns undefined when every row is blank', () => {
    expect(defaultNameDraft(draft({ names: [emptyNameDraft()] }))).toBeUndefined();
  });

  it('lets a filled Aka row outrank professional and religious names', () => {
    expect(
      defaultNameDraft(draft({ names: [nameDraft({ type: 'professional' }), nameDraft({ type: 'aka' })] }))?.type,
    ).toBe('aka');
    expect(
      defaultNameDraft(draft({ names: [nameDraft({ type: 'religious' }), nameDraft({ type: 'aka' })] }))?.type,
    ).toBe('aka');
  });
});

describe('personToDraft', () => {
  it('copies every name and the sex, ignoring facts', () => {
    const source = person({
      id: 'P1',
      sex: 'M',
      names: [
        { id: 'N1', givenName: 'Ivan', surname: 'Petrov' },
        { id: 'N2', givenName: 'Vanya', type: 'aka' },
      ],
      facts: [
        {
          id: 'E1',
          personId: 'P1',
          type: 'BIRT',
          date: { kind: 'exact', component: { year: 1923 } },
          placeId: 'PL1',
        },
        { id: 'E2', personId: 'P1', type: 'OCCU', value: 'smith' },
      ],
    });
    const result = personToDraft(source);
    expect(result).toMatchObject({ id: 'P1', sex: 'M', isNew: false });
    expect(result).not.toHaveProperty('birth');
    expect(result).not.toHaveProperty('death');
    expect(result.names).toHaveLength(2);
    expect(result.names[0]).toMatchObject({ id: 'N1', givenName: 'Ivan', surname: 'Petrov' });
    expect(result.names[1]).toMatchObject({ id: 'N2', givenName: 'Vanya', type: 'aka' });
  });

  it('adds an empty untyped default name when the person has none', () => {
    const source = person({
      id: 'P1',
      sex: 'F',
      names: [{ id: 'N1', type: 'birth', givenName: 'Anna', surname: 'Ivanova' }],
      facts: [],
    });
    const draft = personToDraft(source);
    expect(draft.names).toHaveLength(2);
    expect(draft.names[0]).toMatchObject({ type: '' });
    expect(nameDraftEmpty(draft.names[0]!)).toBe(true);
    expect(draft.names[1]).toMatchObject({ id: 'N1', type: 'birth', givenName: 'Anna' });
  });

  it('gives a person with no names an empty untyped default name', () => {
    const draft = personToDraft(person({ id: 'P1', sex: 'X', names: [], facts: [] }));
    expect(draft.names).toHaveLength(1);
    expect(draft.names[0]?.type).toBe('');
    expect(nameDraftEmpty(draft.names[0]!)).toBe(true);
  });

  it('keeps the X sex through the draft and back', () => {
    const source = person({ id: 'P1', sex: 'X', names: [], facts: [] });
    const draft = personToDraft(source);
    expect(draft.sex).toBe('X');
    expect(draftToRecord(draft).sex).toBe('X');
  });
});

describe('mergeNameDrafts', () => {
  it('keeps editor-only rows while adopting persisted names', () => {
    const persistedDefault = nameDraft({ id: 'D1', givenName: '', surname: '' });
    const persistedIvan = nameDraft({ id: 'N1', givenName: 'Ivan Updated' });
    const currentDefault = nameDraft({ id: 'D2', givenName: '', surname: '' });
    const currentIvan = nameDraft({ id: 'N1', givenName: 'Ivan' });
    const added = nameDraft({ id: 'N2', type: 'birth', givenName: '', surname: '' });

    const merged = mergeNameDrafts([currentDefault, currentIvan, added], [persistedDefault, persistedIvan]);

    expect(merged.map((name) => name.id)).toEqual(['D2', 'N1', 'N2']);
    expect(merged[1]?.givenName).toBe('Ivan Updated');
    expect(merged[2]).toMatchObject({ id: 'N2', type: 'birth' });
  });

  it('restores the persisted untyped default only when the current list has none', () => {
    const persistedDefault = nameDraft({ id: 'D1', givenName: '', surname: '' });
    const typed = nameDraft({ id: 'N1', type: 'birth' });
    expect(mergeNameDrafts([typed], [persistedDefault, typed]).map((name) => name.id)).toEqual(['D1', 'N1']);

    const currentDefault = nameDraft({ id: 'D2', givenName: '', surname: '' });
    expect(mergeNameDrafts([currentDefault], [persistedDefault]).map((name) => name.id)).toEqual(['D2']);
  });

  it('drops filled rows missing from persisted data but keeps empty editor rows', () => {
    const deleted = nameDraft({ id: 'N1', givenName: 'Ivan' });
    const added = nameDraft({ id: 'N2', type: 'birth', givenName: '', surname: '' });
    const concurrent = nameDraft({ id: 'N3', givenName: 'Maria' });

    expect(mergeNameDrafts([deleted, added], [concurrent])).toEqual([added, concurrent]);
  });
});

describe('personDraftMatches', () => {
  const source = person({
    names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
    sex: 'M',
    facts: [
      { id: 'E1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1923 } }, placeId: 'PL1' },
    ],
  });

  it('matches a draft built from the person', () => {
    expect(personDraftMatches(personToDraft(source), source)).toBe(true);
  });

  it('matches a typed-only person after adding the untyped default row', () => {
    const typedOnly = person({
      names: [{ id: 'N1', type: 'birth', givenName: 'Anna', surname: 'Ivanova' }],
    });
    expect(personDraftMatches(personToDraft(typedOnly), typedOnly)).toBe(true);
  });

  it('ignores empty name rows', () => {
    const base = personToDraft(source);
    expect(personDraftMatches({ ...base, namesTouched: true, names: [...base.names, emptyNameDraft()] }, source)).toBe(
      true,
    );
  });

  it('detects a changed name or sex', () => {
    const base = personToDraft(source);
    const renamed = {
      ...base,
      namesTouched: true,
      names: [{ ...base.names[0]!, givenName: 'John' }],
    };
    expect(personDraftMatches(renamed, source)).toBe(false);
    expect(personDraftMatches({ ...base, sex: 'F', sexTouched: true }, source)).toBe(false);
  });

  it('ignores facts added, edited or removed elsewhere', () => {
    const base = personToDraft(source);
    const changed = person({
      ...source,
      facts: [
        ...source.facts,
        { id: 'E2', personId: 'P1', type: 'DEAT', date: { kind: 'exact', component: { year: 1990 } } },
      ],
    });
    expect(personDraftMatches(base, changed)).toBe(true);
    expect(personDraftMatches(base, person({ ...source, facts: [] }))).toBe(true);
  });

  it('detects added and removed names and ignores reordering', () => {
    const base = personToDraft(source);
    expect(
      personDraftMatches(
        { ...base, namesTouched: true, names: [...base.names, nameDraft({ givenName: 'Vanya', surname: '' })] },
        source,
      ),
    ).toBe(false);
    expect(personDraftMatches({ ...base, namesTouched: true, names: [] }, source)).toBe(false);
    const twoNames = person({
      names: [
        { id: 'N1', givenName: 'Ivan', surname: 'Petrov' },
        { id: 'N2', givenName: 'Vanya' },
      ],
    });
    // Names are an unordered set: the same names in another array order are
    // not an edit.
    expect(
      personDraftMatches(
        { ...personToDraft(twoNames), namesTouched: true, names: [...personToDraft(twoNames).names].reverse() },
        twoNames,
      ),
    ).toBe(true);
  });
});

describe('draftToRecord', () => {
  it('builds a record from a draft, dropping empty names and creating no facts', () => {
    const record = draftToRecord(draft({ names: [nameDraft(), nameDraft({ givenName: '', surname: '' })], sex: 'M' }));
    expect(record).toMatchObject({ id: 'P1', sex: 'M', facts: [] });
    expect(record.names).toHaveLength(1);
    expect(record.names[0]).toMatchObject({ givenName: 'Ivan', surname: 'Petrov' });
    expect(namePayload(record.names[0]!)).toBe('Ivan Petrov');
  });

  it('keeps no name entry for a fully empty draft', () => {
    const record = draftToRecord(draft({ names: [] }));
    expect(record.names).toEqual([]);
  });

  it('carries the vendor patronymic through an edit', () => {
    const existing = person({
      names: [
        {
          id: 'N1',
          type: 'religious',
          givenName: 'Anna',
          patronymic: 'Ivanovna',
        },
      ],
    });
    const edited = { ...personToDraft(existing), namesTouched: true };
    expect(draftToRecord(edited, existing).names[0]).toMatchObject({
      givenName: 'Anna',
      type: 'religious',
      patronymic: 'Ivanovna',
    });
  });

  it('writes every name of the draft, preserving ids', () => {
    const record = draftToRecord(
      draft({
        names: [nameDraft({ id: 'N1' }), nameDraft({ id: 'N2', givenName: 'Vanya', surname: '', type: 'aka' })],
      }),
    );
    expect(record.names).toHaveLength(2);
    expect(record.names[0]).toMatchObject({ id: 'N1', givenName: 'Ivan', surname: 'Petrov' });
    expect(record.names[1]).toMatchObject({ id: 'N2', type: 'aka', givenName: 'Vanya' });
    expect(nameToDraft(record.names[1]!).givenName).toBe('Vanya');
  });

  it('keeps every stored fact untouched on an identity edit', () => {
    const facts: FactRecord[] = [
      {
        id: 'E1',
        personId: 'P1',
        type: 'BIRT',
        date: { id: 'D1', kind: 'exact', component: { year: 1900 } },
        placeId: 'PL1',
      },
      { id: 'E2', personId: 'P1', type: 'DEAT', date: { kind: 'exact', component: { year: 1950 } } },
      { id: 'E3', personId: 'P1', type: 'OCCU', value: 'smith' },
    ];
    const existing = person({
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
      facts,
    });
    const record = draftToRecord(draft({ names: [nameDraft({ id: 'N1', givenName: 'Vanya' })], sex: 'M' }), existing);
    expect(record.facts).toEqual(facts);
  });

  it('creates no facts for a new person', () => {
    expect(draftToRecord(draft()).facts).toEqual([]);
  });

  it('trims name values typed through the form', () => {
    const typed = { ...emptyNameDraft(), givenName: '  Ivan ', surname: ' Petrov ' };
    const record = draftToRecord(draft({ names: [typed] }));
    expect(record.names[0]).toMatchObject({ givenName: 'Ivan', surname: 'Petrov' });
  });

  it('keeps a refreshed sex when the draft did not edit it', () => {
    const source = person({ sex: 'F' });
    const existing = person({ sex: 'M' });
    expect(draftToRecord(personToDraft(source), existing).sex).toBe('M');
    expect(draftToRecord({ ...personToDraft(source), sexTouched: true }, existing).sex).toBe('F');
  });

  it('keeps refreshed names and facts when the draft did not edit them', () => {
    const source = person({
      names: [{ id: 'N1', givenName: 'Ivan' }],
      facts: [{ id: 'B1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
    });
    const existing = person({
      names: [{ id: 'N1', givenName: 'John' }],
      facts: [{ id: 'B1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1901 } } }],
    });
    const record = draftToRecord(personToDraft(source), existing);
    expect(record.names[0]?.givenName).toBe('John');
    expect(record.facts).toEqual(existing.facts);
  });
});
