import { describe, expect, it } from 'vitest';
import type { DateValue, FactRecord } from '../src/model/types';
import { cleanupRepo, makeRepo } from './helpers';

const day = (year: number, month: string, dayOfMonth: number): DateValue => ({
  kind: 'exact',
  component: { year, month, day: dayOfMonth },
});

const fact = (id: string, overrides: Partial<FactRecord> = {}): FactRecord => ({
  id,
  personId: 'P1',
  tag: 'EVEN',
  ...overrides,
});

describe('fact date ordering', () => {
  it('prefers sortDate and compares the full day', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('F1', { date: day(1900, 'JAN', 1), sortDate: day(1900, 'MAY', 20) }),
          fact('F2', { date: day(1900, 'FEB', 1), sortDate: day(1900, 'MAY', 10) }),
          fact('F3', { date: day(1900, 'MAY', 15) }),
          fact('F4', { sortDate: day(1900, 'MAY', 21) }),
          fact('F5', { sortDate: day(1900, 'MAY', 19) }),
          fact('F6'),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual([
        'F2',
        'F3',
        'F5',
        'F1',
        'F4',
        'F6',
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('places BEF before and AFT after the same component', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('AFTER', { sortDate: { kind: 'after', component: { year: 1900 } } }),
          fact('EXACT', { sortDate: { kind: 'exact', component: { year: 1900 } } }),
          fact('BEFORE', { sortDate: { kind: 'before', component: { year: 1900 } } }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['BEFORE', 'EXACT', 'AFTER']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('compares calendar month codes', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('BRUM', {
            sortDate: {
              kind: 'exact',
              calendar: 'french_republican',
              component: { year: 2, month: 'BRUM', day: 1 },
            },
          }),
          fact('VEND', {
            sortDate: {
              kind: 'exact',
              calendar: 'french_republican',
              component: { year: 2, month: 'VEND', day: 1 },
            },
          }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['VEND', 'BRUM']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the end of an open range that has no usable start', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('OPEN', {
            sortDate: { kind: 'range', component: { month: 'DEC', day: 31 }, end: { year: 1900 } },
          }),
          fact('PRIOR', { date: day(1899, 'JAN', 1) }),
          fact('NEXT', { date: day(1901, 'JAN', 1) }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['PRIOR', 'OPEN', 'NEXT']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('sorts AFT by the end of the year or month', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('YEAR_AFTER', { sortDate: { kind: 'after', component: { year: 1900 } } }),
          fact('MONTH_AFTER', {
            sortDate: { kind: 'after', component: { year: 1900, month: 'FEB' } },
          }),
          fact('FEB_FIRST', { sortDate: day(1900, 'FEB', 1) }),
          fact('FEB_LAST', { sortDate: day(1900, 'FEB', 28) }),
          fact('JAN_LAST', { sortDate: day(1900, 'JAN', 31) }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual([
        'JAN_LAST',
        'FEB_FIRST',
        'FEB_LAST',
        'MONTH_AFTER',
        'YEAR_AFTER',
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the Julian leap rule for an AFT month boundary', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('AFTER_FEB', {
            sortDate: {
              kind: 'after',
              calendar: 'julian',
              component: { year: 1900, month: 'FEB' },
            },
          }),
          fact('FEB_29', {
            sortDate: { kind: 'exact', calendar: 'julian', component: { year: 1900, month: 'FEB', day: 29 } },
          }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['FEB_29', 'AFTER_FEB']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the final month of a thirteen-month calendar for an AFT year', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('YEAR_AFTER', {
            sortDate: { kind: 'after', calendar: 'french_republican', component: { year: 3 } },
          }),
          fact('COMP', {
            sortDate: {
              kind: 'exact',
              calendar: 'french_republican',
              component: { year: 3, month: 'COMP', day: 6 },
            },
          }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['COMP', 'YEAR_AFTER']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('ignores a sort date in an opaque extension calendar', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('OPAQUE', {
            date: day(1900, 'JAN', 1),
            sortDate: { kind: 'exact', calendar: 'ext_cal', component: { year: 42 } },
          }),
          fact('EARLIER', { date: day(1899, 'JAN', 1) }),
          fact('LATER', { date: day(1901, 'JAN', 1) }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['EARLIER', 'OPAQUE', 'LATER']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('falls back to the display date when a hint month cannot be resolved', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('ALIAS_HINT', {
            date: day(1900, 'MAR', 1),
            sortDate: { kind: 'exact', component: { year: 1900, month: '_MAR', day: 1 } },
          }),
          fact('FEBRUARY', { sortDate: day(1900, 'FEB', 1) }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['FEBRUARY', 'ALIAS_HINT']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('falls back to date when sortDate only has a phrase', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          fact('F1', { date: day(1901, 'JAN', 1), sortDate: { kind: 'unknown', phrase: 'after the war' } }),
          fact('F2', { date: day(1900, 'JAN', 1) }),
          fact('F3', { date: day(1902, 'JAN', 1) }),
        ],
      });

      expect(fixture.repo.listFactsForPerson('P1').map((entry) => entry.id)).toEqual(['F2', 'F1', 'F3']);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
