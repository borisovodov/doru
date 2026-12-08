import { describe, expect, it } from 'vitest';
import type { DateDraft, NameDraft, PersonDraft } from '../src/domain/person/draft';
import {
  draftToRecord,
  emptyDate,
  emptyNameDraft,
  nameDraftEmpty,
  nameDraftToName,
  nameToDraft,
  personDraftMatches,
  personToDraft,
  pieceOf,
  setPieceValue,
} from '../src/domain/person/draft';
import type { FactRecord, NamePiece, PersonName, PersonRecord } from '@doru/domain';
import { namePayload } from '@doru/domain';

const piece = (kind: NamePiece['kind'], value: string, id = `${kind}-${value}`): NamePiece => ({
  id,
  kind,
  value,
  position: 0,
});

const nameDraft = (overrides: Partial<NameDraft> = {}): NameDraft => ({
  ...emptyNameDraft(),
  pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')],
  ...overrides,
});

const draft = (overrides: Partial<PersonDraft> = {}): PersonDraft => ({
  id: 'P1',
  names: [nameDraft()],
  namesTouched: true,
  sex: 'U',
  birth: emptyDate(),
  birthTouched: true,
  death: emptyDate(),
  deathTouched: true,
  isNew: false,
  ...overrides,
});

const dateDraft = (overrides: Partial<DateDraft> = {}): DateDraft => ({ ...emptyDate(), ...overrides });

const person = (overrides: Partial<PersonRecord> = {}): PersonRecord => ({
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
    primary: true,
    pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')],
  };

  it('copies and round-trips the GEDCOM pieces', () => {
    const draftName = nameToDraft(sourceName);
    expect(draftName).toMatchObject({
      id: 'N1',
      type: 'maiden',
      primary: true,
    });
    expect(draftName.pieces.map((entry) => entry.kind)).toEqual(['GIVN', 'SURN']);
    const written = nameDraftToName(draftName);
    expect(written).toMatchObject({
      id: 'N1',
      type: 'maiden',
      primary: true,
    });
    expect(written?.pieces.map((entry) => entry.kind)).toEqual(['GIVN', 'SURN']);
    expect(namePayload(written!)).toBe('Ivan Petrov');
  });

  it('preserves stored pieces verbatim, ids and positions included', () => {
    const stored: PersonName = {
      id: 'N1',
      pieces: [
        { id: 'G1', kind: 'GIVN', value: 'Anna', position: 0 },
        { id: 'G2', kind: 'GIVN', value: 'Maria', position: 1 },
        { id: 'S1', kind: 'SURN', value: 'Schmidt', position: 2 },
      ],
    };
    const draftName = nameToDraft(stored);
    expect(draftName.pieces).toEqual(stored.pieces);
    const written = nameDraftToName(draftName);
    expect(written?.pieces).toEqual(stored.pieces);
  });

  it('keeps a name with only a date (no text)', () => {
    const date = { kind: 'exact' as const, component: { year: 1900 } };
    expect(nameDraftEmpty(nameToDraft({ id: 'N1', pieces: [], date }))).toBe(false);
    expect(nameDraftToName(nameToDraft({ id: 'N1', pieces: [], date }))).toMatchObject({ id: 'N1', date });
  });
});

describe('empty name detection', () => {
  it('drops names without text', () => {
    expect(nameDraftEmpty(nameDraft({ pieces: [] }))).toBe(true);
    expect(nameDraftEmpty(nameDraft({ pieces: [], type: 'maiden' }))).toBe(true);
    expect(nameDraftEmpty(nameDraft())).toBe(false);
    expect(nameDraftEmpty(nameDraft({ pieces: [], callName: 'Anya' }))).toBe(false);
  });
});

describe('personToDraft', () => {
  it('copies every name, the sex and the birth/death facts', () => {
    const source = person({
      id: 'P1',
      sex: 'M',
      names: [
        { id: 'N1', pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')] },
        { id: 'N2', pieces: [piece('GIVN', 'Vanya')], type: 'aka' },
      ],
      facts: [
        {
          id: 'E1',
          personId: 'P1',
          tag: 'BIRT',
          date: { kind: 'exact', component: { year: 1923 } },
          placeId: 'PL1',
        },
        { id: 'E2', personId: 'P1', tag: 'OCCU', value: 'smith' },
      ],
    });
    const result = personToDraft(source);
    expect(result).toMatchObject({
      id: 'P1',
      sex: 'M',
      birth: { ...emptyDate(), year: '1923' },
      death: emptyDate(),
      isNew: false,
    });
    expect(result.names).toHaveLength(2);
    expect(result.names[0]).toMatchObject({ id: 'N1' });
    expect(pieceOf(result.names[0]!, 'GIVN')).toBe('Ivan');
    expect(result.names[1]).toMatchObject({ id: 'N2', type: 'aka' });
  });

  it('ignores a negated DEAT when reading the death date', () => {
    const source = person({
      facts: [
        {
          id: 'E1',
          personId: 'P1',
          tag: 'DEAT',
          negation: true,
          date: { kind: 'exact', component: { year: 1990 } },
        },
      ],
    });
    expect(personToDraft(source).death).toEqual(emptyDate());
  });

  it('keeps the X sex through the draft and back', () => {
    const source = person({ id: 'P1', sex: 'X', names: [], facts: [] });
    const draft = personToDraft(source);
    expect(draft.sex).toBe('X');
    expect(draftToRecord(draft).sex).toBe('X');
  });
});

describe('personDraftMatches', () => {
  const source = person({
    names: [{ id: 'N1', pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')] }],
    sex: 'M',
    facts: [
      { id: 'E1', personId: 'P1', tag: 'BIRT', date: { kind: 'exact', component: { year: 1923 } }, placeId: 'PL1' },
    ],
  });

  it('matches a draft built from the person', () => {
    expect(personDraftMatches(personToDraft(source), source)).toBe(true);
  });

  it('detects a changed name, sex or date', () => {
    const base = personToDraft(source);
    const renamed = {
      ...base,
      namesTouched: true,
      names: [setPieceValue({ ...base.names[0]! }, 'GIVN', 'John')],
    };
    expect(personDraftMatches(renamed, source)).toBe(false);
    expect(personDraftMatches({ ...base, sex: 'F', sexTouched: true }, source)).toBe(false);
    expect(personDraftMatches({ ...base, birthTouched: true, birth: dateDraft({ year: '1924' }) }, source)).toBe(false);
  });

  it('detects added, removed and reordered names', () => {
    const base = personToDraft(source);
    expect(
      personDraftMatches(
        { ...base, namesTouched: true, names: [...base.names, nameDraft({ pieces: [piece('GIVN', 'Vanya')] })] },
        source,
      ),
    ).toBe(false);
    expect(personDraftMatches({ ...base, namesTouched: true, names: [] }, source)).toBe(false);
    const twoNames = person({
      names: [
        { id: 'N1', pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')] },
        { id: 'N2', pieces: [piece('GIVN', 'Vanya')] },
      ],
    });
    expect(
      personDraftMatches(
        { ...personToDraft(twoNames), namesTouched: true, names: [...personToDraft(twoNames).names].reverse() },
        twoNames,
      ),
    ).toBe(false);
  });
});

describe('draftToRecord', () => {
  it('builds a record from a draft, dropping empty birth/death and empty names', () => {
    const record = draftToRecord(draft({ names: [nameDraft(), nameDraft({ pieces: [] })], sex: 'M' }));
    expect(record).toMatchObject({ id: 'P1', sex: 'M', facts: [] });
    expect(record.names).toHaveLength(1);
    expect(record.names[0]?.pieces.map((entry) => entry.kind)).toEqual(['GIVN', 'SURN']);
    expect(namePayload(record.names[0]!)).toBe('Ivan Petrov');
  });

  it('keeps no name entry for a fully empty draft', () => {
    const record = draftToRecord(draft({ names: [] }));
    expect(record.names).toEqual([]);
  });

  it('carries vendor name fields through an edit', () => {
    const existing = person({
      names: [
        {
          id: 'N1',
          type: 'other',
          typePhrase: 'Name at court',
          pieces: [piece('GIVN', 'Anna')],
          callName: 'Anya',
          patronymic: 'Ivanovna',
          title: 'Dr',
          shortName: 'A. Petrova',
          nameAsRecorded: 'Anna Petrova',
          givenNameUsed: 'Anya',
        },
      ],
    });
    expect(draftToRecord(personToDraft(existing), existing).names[0]).toMatchObject({
      typePhrase: 'Name at court',
      callName: 'Anya',
      patronymic: 'Ivanovna',
      title: 'Dr',
      shortName: 'A. Petrova',
      nameAsRecorded: 'Anna Petrova',
      givenNameUsed: 'Anya',
    });
  });

  it('writes every name of the draft, preserving ids', () => {
    const record = draftToRecord(
      draft({
        names: [
          nameDraft({ id: 'N1', primary: true }),
          nameDraft({ id: 'N2', pieces: [piece('GIVN', 'Vanya')], type: 'aka' }),
        ],
      }),
    );
    expect(record.names).toHaveLength(2);
    expect(record.names[0]).toMatchObject({ id: 'N1', primary: true });
    expect(record.names[0]?.pieces.map((entry) => entry.kind)).toEqual(['GIVN', 'SURN']);
    expect(record.names[1]).toMatchObject({ id: 'N2', type: 'aka' });
    expect(pieceOf(nameToDraft(record.names[1]!), 'GIVN')).toBe('Vanya');
  });

  it('updates birth in place but removes the positive death when its date is cleared', () => {
    const existing = person({
      names: [{ id: 'N1', pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')] }],
      facts: [
        { id: 'E1', personId: 'P1', tag: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } },
        { id: 'E2', personId: 'P1', tag: 'OCCU', value: 'smith' },
        { id: 'E3', personId: 'P1', tag: 'DEAT', date: { kind: 'exact', component: { year: 1950 } } },
      ],
    });
    const record = draftToRecord(
      draft({
        names: [nameDraft({ id: 'N1' })],
        sex: 'M',
        birth: dateDraft({ year: '1923' }),
        death: dateDraft(),
      }),
      existing,
    );
    expect(record.facts.map((fact) => fact.tag)).toEqual(['OCCU', 'BIRT']);
    expect(record.facts.find((fact) => fact.tag === 'BIRT')).toMatchObject({
      id: 'E1',
      date: { kind: 'exact', component: { year: 1923 } },
    });
  });

  it('adds a positive death when a date is entered and keeps the negated claim', () => {
    const negated: FactRecord = {
      id: 'E3',
      personId: 'P1',
      tag: 'DEAT',
      negation: true,
      date: { kind: 'exact', component: { year: 1990 } },
    };
    const existing = person({ facts: [negated] });
    const source = personToDraft(existing);
    const record = draftToRecord({ ...source, death: dateDraft({ year: '1950' }), deathTouched: true }, existing);
    const deaths = record.facts.filter((fact) => fact.tag === 'DEAT');
    expect(deaths).toHaveLength(2);
    expect(deaths).toContainEqual(negated);
    expect(deaths.find((fact) => fact.negation !== true)).toMatchObject({
      tag: 'DEAT',
      date: { kind: 'exact', component: { year: 1950 } },
    });
  });

  it('clears a positive death without touching a negated claim', () => {
    const positive: FactRecord = {
      id: 'E2',
      personId: 'P1',
      tag: 'DEAT',
      date: { kind: 'exact', component: { year: 1950 } },
    };
    const negated: FactRecord = { id: 'E3', personId: 'P1', tag: 'DEAT', negation: true };
    const existing = person({ facts: [positive, negated] });
    const source = personToDraft(existing);
    const record = draftToRecord({ ...source, death: emptyDate(), deathTouched: true }, existing);
    expect(record.facts.filter((fact) => fact.tag === 'DEAT')).toEqual([negated]);
  });

  it('preserves a bare death claim when the empty date kind changes', () => {
    const positive: FactRecord = { id: 'E2', personId: 'P1', tag: 'DEAT' };
    const existing = person({ facts: [positive] });
    const source = personToDraft(existing);
    const record = draftToRecord(
      { ...source, death: { ...source.death, kind: 'period' }, deathTouched: true },
      existing,
    );
    expect(record.facts.filter((fact) => fact.tag === 'DEAT')).toEqual([positive]);
  });

  it('preserves the positive death details when the date is unchanged', () => {
    const positive: FactRecord = {
      id: 'E2',
      personId: 'P1',
      tag: 'DEAT',
      date: { id: 'D1', kind: 'exact', component: { year: 1950 } },
      placeId: 'PL1',
      cause: 'pneumonia',
    };
    const existing = person({ facts: [positive] });
    const source = personToDraft(existing);
    const record = draftToRecord({ ...source, deathTouched: true }, existing);
    expect(record.facts).toContainEqual(positive);
  });

  it('keeps the place link independent from the date', () => {
    const existing = person({
      facts: [
        {
          id: 'E1',
          personId: 'P1',
          tag: 'BIRT',
          date: { id: 'D1', kind: 'exact', component: { year: 1900 } },
          placeId: 'PL1',
        },
      ],
    });
    const dateOnly = draftToRecord(draft({ birth: dateDraft({ year: '1901' }) }), existing);
    expect(dateOnly.facts.find((fact) => fact.tag === 'BIRT')).toMatchObject({
      id: 'E1',
      date: { id: 'D1', kind: 'exact', component: { year: 1901 } },
      placeId: 'PL1',
    });
  });

  it('keeps every field of an unchanged birth fact on an unrelated edit', () => {
    const richBirth: FactRecord = {
      id: 'E1',
      personId: 'P1',
      tag: 'BIRT',
      date: { id: 'D1', kind: 'exact', component: { year: 1900 } },
      placeId: 'PL1',
      addressId: 'A1',
      sortDate: { kind: 'exact', component: { year: 1899 } },
      cause: 'old age',
      ages: [{ id: 'AG1', years: 80 }],
      participants: [{ id: 'PR1', value: 'midwife', role: 'witness', position: 0 }],
      flags: ['preferred'],
    };
    const existing = person({
      names: [{ id: 'N1', pieces: [piece('GIVN', 'Ivan'), piece('SURN', 'Petrov')] }],
      facts: [richBirth],
    });
    const source = personToDraft(existing);
    const record = draftToRecord(
      draft({
        names: [nameDraft({ id: 'N1', pieces: [piece('GIVN', 'Vanya'), piece('SURN', 'Petrov')] })],
        birth: source.birth,
      }),
      existing,
    );
    expect(record.facts.find((fact) => fact.tag === 'BIRT')).toEqual(richBirth);
  });

  it('round-trips the calendar when the visible fields change', () => {
    const existing = person({
      facts: [
        {
          id: 'E1',
          personId: 'P1',
          tag: 'BIRT',
          date: {
            id: 'D1',
            kind: 'exact',
            calendar: 'julian',
            component: { year: 1900, month: 'OCT', day: 5 },
          },
        },
      ],
    });
    const birth = personToDraft(existing).birth;
    birth.year = '1901';
    const record = draftToRecord(draft({ birth }), existing);
    expect(record.facts.find((fact) => fact.tag === 'BIRT')?.date).toEqual({
      id: 'D1',
      kind: 'exact',
      calendar: 'julian',
      component: { year: 1901, month: 'OCT', day: 5 },
    });
  });

  it('creates fresh birth/death facts when there is no existing person', () => {
    const record = draftToRecord(draft({ birth: dateDraft({ year: '1923' }) }));
    expect(record.facts).toEqual([
      {
        id: expect.any(String) as string,
        personId: 'P1',
        tag: 'BIRT',
        date: { kind: 'exact', component: { year: 1923 } },
      },
    ]);
  });

  it('does not create a fact without a date', () => {
    const record = draftToRecord(draft());
    expect(record.facts).toEqual([]);
  });

  it('trims piece values typed through the form', () => {
    const typed = setPieceValue(setPieceValue(emptyNameDraft(), 'GIVN', '  Ivan '), 'SURN', ' Petrov ');
    const record = draftToRecord(draft({ names: [typed] }));
    expect(record.names[0]?.pieces.map((entry) => entry.value)).toEqual(['Ivan', 'Petrov']);
  });

  it('keeps a refreshed sex when the draft did not edit it', () => {
    const source = person({ sex: 'F' });
    const existing = person({ sex: 'M' });
    expect(draftToRecord(personToDraft(source), existing).sex).toBe('M');
    expect(draftToRecord({ ...personToDraft(source), sexTouched: true }, existing).sex).toBe('F');
  });

  it('keeps refreshed names and birth facts when the draft did not edit them', () => {
    const source = person({
      names: [{ id: 'N1', pieces: [piece('GIVN', 'Ivan')] }],
      facts: [{ id: 'B1', personId: 'P1', tag: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
    });
    const existing = person({
      names: [{ id: 'N1', pieces: [piece('GIVN', 'John')] }],
      facts: [{ id: 'B1', personId: 'P1', tag: 'BIRT', date: { kind: 'exact', component: { year: 1901 } } }],
    });
    const record = draftToRecord(personToDraft(source), existing);
    expect(record.names[0]?.pieces[0]?.value).toBe('John');
    expect(record.facts.find((fact) => fact.tag === 'BIRT')?.date).toMatchObject({ component: { year: 1901 } });
  });

  it('keeps a refreshed positive death fact when the draft did not edit it', () => {
    const source = person({
      facts: [{ id: 'D1', personId: 'P1', tag: 'DEAT', date: { kind: 'exact', component: { year: 1950 } } }],
    });
    const existing = person({
      facts: [{ id: 'D2', personId: 'P1', tag: 'DEAT', date: { kind: 'exact', component: { year: 1960 } } }],
    });
    const record = draftToRecord(personToDraft(source), existing);
    expect(record.facts.find((fact) => fact.tag === 'DEAT')?.date).toMatchObject({ component: { year: 1960 } });
  });
});
