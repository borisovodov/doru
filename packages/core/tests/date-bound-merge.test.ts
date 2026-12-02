import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom70 } from '@doru/gedcom';
import { mergeDateBounds, splitDateBounds, type DateValue } from '../src/model/types';
import { buildGedcomDataset } from '../src/export/gedcom';
import { importGedcomDataset } from '../src/import/gedcom';
import { cleanupRepo, makeRepo } from './helpers';

const exact = (year: number): DateValue => ({ kind: 'exact', component: { year } });

function parseDataset(text: string) {
  const result = parse(new TextEncoder().encode(text));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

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

  it('keeps the primary qualifier and retains the secondary phrase', () => {
    const before = { kind: 'before' as const, component: { year: 1900 } };
    expect(mergeDateBounds(before, { kind: 'unknown', phrase: 'before the war' }, 'range')).toEqual({
      ...before,
      phrase: 'before the war',
    });
  });

  it('does not move an end-bound phrase to the start on split', () => {
    const merged = mergeDateBounds(
      exact(1900),
      {
        kind: 'exact',
        component: { year: 1910 },
        phrase: 'end recorded in the register',
      },
      'range',
    );
    expect(merged?.phrase).toBeUndefined();
    expect(splitDateBounds(merged)).toEqual({
      start: { kind: 'exact', component: { year: 1900 } },
      end: { kind: 'exact', component: { year: 1910 } },
    });
  });

  it('keeps a start-only period open-ended on split', () => {
    expect(
      splitDateBounds({
        kind: 'period',
        component: { year: 1900 },
        phrase: 'from the register',
      }),
    ).toEqual({
      start: { kind: 'period', component: { year: 1900 }, phrase: 'from the register' },
    });
  });

  it('keeps the phrase of the only dated endpoint', () => {
    expect(
      mergeDateBounds(
        { kind: 'unknown', phrase: 'start phrase' },
        { kind: 'exact', component: { year: 1930 } },
        'range',
      ),
    ).toEqual({
      kind: 'range',
      end: { year: 1930 },
      phrase: 'start phrase',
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

  it('keeps the phrase on an open-ended range end', () => {
    expect(
      splitDateBounds({
        kind: 'range',
        end: { year: 1900 },
        phrase: 'to 1900',
      }),
    ).toEqual({
      end: {
        kind: 'exact',
        component: { year: 1900 },
        phrase: 'to 1900',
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
      importGedcomDataset(parsed.value.dataset, fixture.repo);
      const person = fixture.repo.listAllPersons().find((entry) => entry.names.some((name) => name.given === 'Ivan'));
      expect(person?.facts[0]?.date).toMatchObject({
        kind: 'exact',
        component: { year: 1900 },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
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

  it('keeps a start-only association period open-ended on export', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      fixture.repo.insertPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      fixture.repo.insertAssociation({
        id: 'A1',
        personId: 'P1',
        otherPersonId: 'P2',
        role: 'witness',
        relationship: 'friend',
        period: { kind: 'period', component: { year: 1900 } },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).toContain('3 _START FROM 1900');
      expect(serialized.value).not.toContain('3 _END');

      const target = makeRepo();
      try {
        importGedcomDataset(parseDataset(serialized.value), target.repo);
        expect(target.repo.listAssociations()[0]?.period).toMatchObject({
          kind: 'period',
          component: { year: 1900 },
        });
        expect(target.repo.listAssociations()[0]?.period?.end).toBeUndefined();
      } finally {
        cleanupRepo(target);
      }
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
            tag: 'RESI',
            date: { kind: 'period', component: { year: 1900 }, end: { month: 'JAN', day: 2 } },
          },
          {
            id: 'F2',
            personId: 'P1',
            tag: 'OCCU',
            date: { kind: 'period', component: { month: 'JAN', day: 2 }, end: { year: 1910 } },
          },
        ],
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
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

  it('imports _DATE2 as a range and _PERIOD as a period', () => {
    const fixture = makeRepo();
    try {
      const parsed = parse(new TextEncoder().encode(GEDCOM));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok || parsed.value.kind !== 'dataset') {
        return;
      }
      importGedcomDataset(parsed.value.dataset, fixture.repo);
      const person = fixture.repo.listAllPersons().find((entry) => entry.names.some((name) => name.given === 'Ivan'));
      expect(person?.facts[0]?.date).toMatchObject({
        kind: 'range',
        component: { year: 1900 },
        end: { year: 1910 },
      });
      expect(fixture.repo.listAssociations().find((entry) => entry.personId === person?.id)?.period).toMatchObject({
        kind: 'period',
        component: { year: 1920 },
        end: { year: 1930 },
      });

      const serialized = serializeGedcom70(buildGedcomDataset(fixture.repo));
      expect(serialized.ok).toBe(true);
      if (!serialized.ok) {
        return;
      }
      expect(serialized.value).not.toContain('_DATE2');
      expect(serialized.value).toMatch(/2 DATE (BET 1900 AND 1910|FROM 1900 TO 1910)/);
      expect(serialized.value).toContain('3 _START 1920');
      expect(serialized.value).toContain('3 _END 1930');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
