import { describe, expect, it } from 'vitest';
import type { DateDraft, NameDraft, PersonDraft } from '../src/domain/person/draft';
import {
  rebaseDate,
  dateDraftBlank,
  dateDraftsEqual,
  draftInitials,
  draftSpan,
  emptyDate,
  emptyNameDraft,
  fromDateDraft,
  nameDraftDisplay,
  nameDraftEmpty,
  newPersonDraft,
  toDateDraft,
} from '../src/domain/person/draft';

const nameDraft = (overrides: Partial<NameDraft> = {}): NameDraft => ({
  ...emptyNameDraft(),
  givenName: 'Ivan',
  surname: 'Petrov',
  ...overrides,
});

const draft = (overrides: Partial<PersonDraft> = {}): PersonDraft => ({
  id: 'P1',
  names: [nameDraft()],
  sex: 'U',
  birth: emptyDate(),
  death: emptyDate(),
  isNew: false,
  ...overrides,
});

const dateDraft = (overrides: Partial<DateDraft> = {}): DateDraft => ({ ...emptyDate(), ...overrides });

describe('emptyDate', () => {
  it('starts with every field empty and exact quality', () => {
    expect(emptyDate()).toEqual({
      year: '',
      month: '',
      day: '',
      endYear: '',
      endMonth: '',
      endDay: '',
      kind: 'exact',
      calendar: '',
    });
  });
});

describe('dateDraftBlank', () => {
  it('treats the empty draft as blank', () => {
    expect(dateDraftBlank(emptyDate())).toBe(true);
  });

  it('keeps a draft with a date component', () => {
    expect(dateDraftBlank(dateDraft({ year: '1923' }))).toBe(false);
  });

  it('keeps a calendar', () => {
    expect(dateDraftBlank(dateDraft({ calendar: 'julian' }))).toBe(false);
  });
});

describe('nameDraftDisplay', () => {
  it('is empty for a missing name', () => {
    expect(nameDraftDisplay(undefined)).toBe('');
  });

  it('joins the structured fields without GEDCOM slashes', () => {
    expect(nameDraftDisplay(nameDraft())).toBe('Ivan Petrov');
    expect(nameDraftDisplay(nameDraft({ givenName: 'Ivan', surname: '' }))).toBe('Ivan');
    expect(nameDraftDisplay(nameDraft({ givenName: '', surname: '' }))).toBe('');
  });
});

describe('draftInitials', () => {
  it('returns "?" when there are no names', () => {
    expect(draftInitials(draft({ names: [] }))).toBe('?');
  });

  it('derives initials from given and surname', () => {
    expect(draftInitials(draft())).toBe('IP');
  });

  it('derives initials from the first two payload words', () => {
    expect(
      draftInitials(
        draft({
          names: [nameDraft({ givenName: 'Anna', middleName: 'Maria', surname: 'Ivanova' })],
        }),
      ),
    ).toBe('AM');
  });

  it('works with a single piece', () => {
    expect(draftInitials(draft({ names: [nameDraft({ givenName: 'Ivan', surname: '' })] }))).toBe('I');
    expect(draftInitials(draft({ names: [nameDraft({ givenName: '', surname: 'Petrov' })] }))).toBe('P');
  });

  it('ignores whitespace-only name fields', () => {
    expect(draftInitials(draft({ names: [nameDraft({ givenName: '   ', surname: 'Petrov' })] }))).toBe('P');
  });

  it('prefers the primary name', () => {
    expect(
      draftInitials(
        draft({
          names: [
            nameDraft({ id: 'N1', givenName: 'Maria', surname: 'Sidorova' }),
            nameDraft({ id: 'N2', primary: true, givenName: 'Maria', surname: 'Ivanova' }),
          ],
        }),
      ),
    ).toBe('MI');
  });
});

describe('draftSpan', () => {
  const withBirth = (birth: DateDraft): PersonDraft => draft({ birth });

  it('is empty when both dates are empty', () => {
    expect(draftSpan(draft())).toBe('');
  });

  it('shows one side only', () => {
    expect(draftSpan(withBirth(dateDraft({ year: '1923' })))).toBe('1923');
  });

  it('appends the age when both years are plain', () => {
    const span = draftSpan(draft({ birth: dateDraft({ year: '1923' }), death: dateDraft({ year: '1990' }) }));
    expect(span).toBe('1923 – 1990 (67)');
  });

  it('skips the age for negative or implausible spans', () => {
    expect(draftSpan(draft({ birth: dateDraft({ year: '1990' }), death: dateDraft({ year: '1923' }) }))).toBe(
      '1990 – 1923',
    );
    expect(draftSpan(draft({ birth: dateDraft({ year: '1800' }), death: dateDraft({ year: '1990' }) }))).toBe(
      '1800 – 1990',
    );
  });

  it('appends the age for approximate dates', () => {
    expect(
      draftSpan(draft({ birth: dateDraft({ year: '1923', kind: 'about' }), death: dateDraft({ year: '1990' }) })),
    ).toBe('~1923 – 1990 (67)');
  });
});

describe('newPersonDraft', () => {
  it('builds an empty new-person draft with a fresh id and one empty name', () => {
    const created = newPersonDraft();
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(created).toMatchObject({ sex: 'U', isNew: true });
    expect(created.names).toHaveLength(1);
    expect(created.names[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(nameDraftEmpty(created.names[0]!)).toBe(true);
  });
});

describe('date refinements', () => {
  it('treats a kind-only empty date as no date', () => {
    expect(dateDraftsEqual(emptyDate(), dateDraft({ kind: 'about' }))).toBe(true);
    expect(dateDraftsEqual(dateDraft({ kind: 'about' }), dateDraft({ kind: 'before' }))).toBe(true);
    expect(nameDraftEmpty({ ...emptyNameDraft(), date: dateDraft({ kind: 'about' }) })).toBe(true);
  });

  it('round-trips the kind and calendar', () => {
    const date = toDateDraft({
      kind: 'estimated',
      calendar: 'hebrew',
      component: { year: 5780 },
    });
    expect(date.kind).toBe('estimated');
    expect(date.calendar).toBe('hebrew');
    expect(fromDateDraft(date)).toEqual({
      kind: 'estimated',
      calendar: 'hebrew',
      component: { year: 5780 },
    });
  });

  it('keeps non-Gregorian month codes through the round trip', () => {
    const date = toDateDraft({
      kind: 'exact',
      calendar: 'french_republican',
      component: { year: 12, month: 'VEND' },
    });
    expect(date.month).toBe('VEND');
    expect(fromDateDraft(date)).toEqual({
      kind: 'exact',
      calendar: 'french_republican',
      component: { year: 12, month: 'VEND' },
    });
  });

  it('writes every kind as-is', () => {
    for (const kind of ['exact', 'about', 'calculated', 'estimated', 'before', 'after'] as const) {
      expect(fromDateDraft(dateDraft({ kind, year: '1900' }))).toEqual({
        kind,
        component: { year: 1900 },
      });
    }
  });

  it('carries the date row id through rebaseDate', () => {
    const stored = {
      id: 'D1',
      kind: 'exact' as const,
      component: { year: 1900 },
    };
    const next = { kind: 'exact' as const, component: { year: 1901 } };
    expect(rebaseDate(next, stored)).toEqual({
      id: 'D1',
      kind: 'exact',
      component: { year: 1901 },
    });
  });

  it('returns the next date when nothing is stored', () => {
    const next = { kind: 'exact' as const, component: { year: 1901 } };
    expect(rebaseDate(next, undefined)).toBe(next);
    expect(rebaseDate(undefined, { kind: 'exact', component: { year: 1900 } })).toBeUndefined();
  });
});

describe('toDateDraft', () => {
  it('turns undefined into an empty draft', () => {
    expect(toDateDraft(undefined)).toEqual(emptyDate());
  });

  it('copies every date field', () => {
    expect(
      toDateDraft({
        kind: 'range',
        component: { year: 1920, month: 'MAR', day: 4 },
        end: { year: 1930, month: 'MAY', day: 6 },
      }),
    ).toEqual({
      ...emptyDate(),
      year: '1920',
      month: 'MAR',
      day: '4',
      endYear: '1930',
      endMonth: 'MAY',
      endDay: '6',
      kind: 'range',
    });
  });
});

describe('fromDateDraft', () => {
  it('returns undefined for an empty draft', () => {
    expect(fromDateDraft(emptyDate())).toBeUndefined();
  });

  it('parses the component fields and normalizes a numeric Gregorian month', () => {
    expect(fromDateDraft(dateDraft({ year: '1923', month: '6', day: '1' }))).toEqual({
      kind: 'exact',
      component: { year: 1923, month: 'JUN', day: 1 },
    });
  });

  it('keeps a range with its end', () => {
    expect(fromDateDraft(dateDraft({ kind: 'range', year: '1920', endYear: '1930' }))).toEqual({
      kind: 'range',
      component: { year: 1920 },
      end: { year: 1930 },
    });
  });

  it('keeps a period with its open end', () => {
    expect(fromDateDraft(dateDraft({ kind: 'period', year: '1920' }))).toEqual({
      kind: 'period',
      component: { year: 1920 },
    });
  });

  it('keeps non-numeric month codes as strings', () => {
    expect(fromDateDraft(dateDraft({ year: '1650', month: 'VEND' }))).toEqual({
      kind: 'exact',
      component: { year: 1650, month: 'VEND' },
    });
  });

  it('drops hidden end fields when the kind does not use them', () => {
    expect(fromDateDraft(dateDraft({ endYear: '1900' }))).toBeUndefined();
    expect(fromDateDraft(dateDraft({ kind: 'range', endYear: '1900' }))).toEqual({
      kind: 'range',
      end: { year: 1900 },
    });
  });
});
