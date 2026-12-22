import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { mergeDateBounds, splitDateBounds, type DateValue } from '@doru/domain';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo, nameField } from './helpers';

const exact = (year: number): DateValue => ({ kind: 'exact', component: { year } });

describe('mergeDateBounds / splitDateBounds', () => {
  it('folds two bounds into one range', () => {
    expect(mergeDateBounds(exact(1900), exact(1910), 'range')).toEqual({
      kind: 'range',
      component: { year: 1900 },
      end: { year: 1910 },
    });
  });

  it('keeps an open-ended bound', () => {
    expect(mergeDateBounds(undefined, exact(1910), 'range')).toEqual({
      kind: 'range',
      end: { year: 1910 },
    });
    expect(mergeDateBounds(exact(1900), undefined, 'range')).toEqual(exact(1900));
  });

  it('uses an explicit Gregorian hint over a non-Gregorian end', () => {
    expect(
      mergeDateBounds(
        { kind: 'exact', component: { year: 1900 } },
        { kind: 'exact', calendar: 'hebrew', component: { year: 1910 } },
        'range',
        { declared: true },
      ),
    ).toEqual({
      kind: 'range',
      component: { year: 1900 },
      end: { year: 1910 },
    });
  });

  it('clears an inherited calendar for a declared Gregorian hint', () => {
    expect(
      mergeDateBounds(
        { kind: 'exact', calendar: 'hebrew', component: { year: 1900 } },
        { kind: 'exact', component: { year: 1910 } },
        'range',
        { declared: true },
      ),
    ).toEqual({
      kind: 'range',
      component: { year: 1900 },
      end: { year: 1910 },
    });
  });

  it('keeps a lone period bound as an open period', () => {
    expect(mergeDateBounds(exact(1900), undefined, 'period')).toEqual({
      kind: 'period',
      component: { year: 1900 },
    });
  });

  it('keeps both bounds when the start is already a period', () => {
    const both = { kind: 'period' as const, component: { year: 1900 }, end: { year: 1910 } };
    expect(mergeDateBounds(both, undefined, 'period')).toEqual(both);
    expect(mergeDateBounds({ kind: 'period' as const, end: { year: 1910 } }, undefined, 'period')).toEqual({
      kind: 'period',
      end: { year: 1910 },
    });
  });

  it('keeps a period start intact when the secondary end has no year', () => {
    const both = { kind: 'period' as const, component: { year: 1900 }, end: { year: 1910 } };
    expect(mergeDateBounds(both, { kind: 'exact', component: { month: 'JAN', day: 2 } }, 'period')).toEqual(both);
    expect(
      mergeDateBounds(
        { kind: 'period' as const, end: { year: 1910 } },
        { kind: 'exact', component: { month: 'JAN', day: 2 } },
        'period',
      ),
    ).toEqual({ kind: 'period', end: { year: 1910 } });
    expect(
      mergeDateBounds(
        { kind: 'period' as const, component: { month: 'JAN', day: 1 }, end: { year: 1910 } },
        { kind: 'exact', component: { month: 'FEB', day: 2 } },
        'period',
      ),
    ).toEqual({ kind: 'period', component: { month: 'JAN', day: 1 }, end: { year: 1910 } });
  });

  it('keeps the primary qualifier when the secondary date has no bound', () => {
    const before = { kind: 'before' as const, component: { year: 1900 } };
    expect(mergeDateBounds(before, { kind: 'exact' }, 'range')).toEqual(before);
  });

  it('keeps a start-only period open-ended on split', () => {
    expect(
      splitDateBounds({
        kind: 'period',
        component: { year: 1900 },
      }),
    ).toEqual({
      start: { kind: 'period', component: { year: 1900 } },
    });
  });

  it('merges the only dated endpoint', () => {
    expect(mergeDateBounds({ kind: 'exact' }, { kind: 'exact', component: { year: 1930 } }, 'range')).toEqual({
      kind: 'range',
      end: { year: 1930 },
    });
  });

  it('splits a range back into two exact bounds', () => {
    expect(
      splitDateBounds({
        kind: 'range',
        component: { year: 1900, month: 'MAY' },
        end: { year: 1910, month: 'JUN', day: 7 },
      }),
    ).toEqual({
      start: { kind: 'exact', component: { year: 1900, month: 'MAY' } },
      end: { kind: 'exact', component: { year: 1910, month: 'JUN', day: 7 } },
    });
  });

  it('keeps a non-range value as the start bound', () => {
    expect(splitDateBounds({ kind: 'about', component: { year: 1900 } })).toEqual({
      start: { kind: 'about', component: { year: 1900 } },
    });
  });

  it('keeps an open-ended range end', () => {
    expect(
      splitDateBounds({
        kind: 'range',
        end: { year: 1900 },
      }),
    ).toEqual({
      end: {
        kind: 'exact',
        component: { year: 1900 },
      },
    });
  });
});

const GEDCOM = [
  '0 HEAD',
  '1 GEDC',
  '2 VERS 7.0',
  '1 SOUR TEST',
  '0 @I1@ INDI',
  '1 NAME Ivan /Petrov/',
  '1 BIRT',
  '2 DATE 1900',
  '2 _DATE2 1910',
  '1 ASSO @I2@',
  '2 ROLE GODP',
  '2 _PERIOD',
  '3 _START 1920',
  '3 _END 1930',
  '0 @I2@ INDI',
  '1 NAME Maria /Sidorova/',
  '0 TRLR',
].join('\n');

describe('GEDCOM date-slot folding', () => {
  it('exports the primary date when the secondary bound has no year', () => {
    const fixture = makeRepo();
    try {
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 DATE 1900',
        '2 _DATE2 2 JAN',
        '0 TRLR',
      ].join('\n');
      const parsed = parse(new TextEncoder().encode(gedcom));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      importGedcomDataset(parsed.value.dataset, fixture.service);
      const person = fixture.repo
        .listAllPersons()
        .find((entry) => entry.names.some((name) => nameField(name, 'GIVN') === 'Ivan'));
      expect(person?.facts[0]?.date).toMatchObject({
        kind: 'exact',
        component: { year: 1900 },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('2 DATE 1900');
      expect(serialized.value).not.toContain('_DATE2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the dated bound of a period whose other bound has no year', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            type: 'RESI',
            date: { kind: 'period', component: { year: 1900 }, end: { month: 'JAN', day: 2 } },
          },
          {
            id: 'F2',
            personId: 'P1',
            type: 'OCCU',
            date: { kind: 'period', component: { month: 'JAN', day: 2 }, end: { year: 1910 } },
          },
        ],
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('2 DATE FROM 1900');
      expect(serialized.value).toContain('2 DATE TO 1910');
      expect(serialized.value).not.toMatch(/2 DATE .*JAN/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops a fact date when a split _DATE2 bound is invalid', () => {
    const fixture = makeRepo();
    try {
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 DATE FRENCH_R 1 VEND 12',
        '2 _DATE2 FRENCH_R 23 COMP 13',
        '0 TRLR',
      ].join('\n');
      const parsed = parse(new TextEncoder().encode(gedcom));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      importGedcomDataset(parsed.value.dataset, fixture.service);
      const person = fixture.repo
        .listAllPersons()
        .find((entry) => entry.names.some((name) => nameField(name, 'GIVN') === 'Ivan'));
      expect(person?.facts).toHaveLength(1);
      expect(person?.facts[0]).toMatchObject({ type: 'BIRT' });
      expect(person?.facts[0]?.date).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops a _DATE2 merge whose bounds resolve to incompatible calendars', () => {
    const fixture = makeRepo();
    try {
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 7.0',
        '0 @I1@ INDI',
        '1 NAME Ivan /Petrov/',
        '1 BIRT',
        '2 DATE HEBREW 12 TSH 5780',
        '2 _DATE2 GREGORIAN 1 JAN 1900',
        '0 TRLR',
      ].join('\n');
      const parsed = parse(new TextEncoder().encode(gedcom));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      importGedcomDataset(parsed.value.dataset, fixture.service);
      const person = fixture.repo
        .listAllPersons()
        .find((entry) => entry.names.some((name) => nameField(name, 'GIVN') === 'Ivan'));
      expect(person?.facts).toHaveLength(1);
      expect(person?.facts[0]).toMatchObject({ type: 'BIRT' });
      expect(person?.facts[0]?.date).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('imports _DATE2 as a range and ignores association periods', () => {
    const fixture = makeRepo();
    try {
      const parsed = parse(new TextEncoder().encode(GEDCOM));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      importGedcomDataset(parsed.value.dataset, fixture.service);
      const person = fixture.repo
        .listAllPersons()
        .find((entry) => entry.names.some((name) => nameField(name, 'GIVN') === 'Ivan'));
      expect(person?.facts[0]?.date).toMatchObject({
        kind: 'range',
        component: { year: 1900 },
        end: { year: 1910 },
      });
      const serialized = serializeGedcom70(buildGedcomDataset(fixture.service));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).not.toContain('_DATE2');
      expect(serialized.value).toMatch(/2 DATE (BET 1900 AND 1910|FROM 1900 TO 1910)/);
      expect(serialized.value).not.toContain('_START 1920');
      expect(serialized.value).not.toContain('_END 1930');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
