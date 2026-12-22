import { describe, expect, it } from 'vitest';
import { parse, serializeGedcom551, serializeGedcom70, type GedcomDataset } from '@doru/gedcom';
import { deathStatusOf, type PersonRecord } from '@doru/domain';
import type { NewRecord } from '@doru/domain';
import { buildGedcomDataset, importGedcomDataset } from '../src';
import { cleanupRepo, makeRepo, type RepoFixture } from './helpers';

function parseDataset(lines: string[]): GedcomDataset {
  const result = parse(new TextEncoder().encode(lines.join('\n')));
  if (!result.ok || result.value.kind !== 'dataset') {
    throw new Error('fixture failed to parse');
  }
  return result.value.dataset;
}

function individual(lines: string[]): string[] {
  return ['0 HEAD', '1 GEDC', '2 VERS 7.0', ...lines, '0 TRLR'];
}

function withImported(lines: string[], check: (fixture: RepoFixture, person: NewRecord<PersonRecord>) => void): void {
  const fixture = makeRepo();
  try {
    importGedcomDataset(parseDataset(lines), fixture.service);
    const person = fixture.repo.listAllPersons()[0];
    if (person === undefined) {
      throw new Error('fixture imported no person');
    }
    check(fixture, person);
  } finally {
    cleanupRepo(fixture);
  }
}

function exportTexts(service: Parameters<typeof buildGedcomDataset>[0]): { text70: string; text551: string } {
  const dataset = buildGedcomDataset(service);
  const text70 = serializeGedcom70(dataset);
  const text551 = serializeGedcom551(dataset);
  if (!text70.ok || !text551.ok) {
    throw new Error('fixture failed to serialize');
  }
  return { text70: text70.value, text551: text551.value };
}

function deathFacts(person: NewRecord<PersonRecord>): NewRecord<PersonRecord>['facts'] {
  return person.facts.filter((fact) => fact.type === 'DEAT');
}

describe('death facts from person-level GEDCOM flags', () => {
  it('turns ISDEAD Y into a positive DEAT and exports DEAT Y without ISDEAD', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 ISDEAD Y']), (fixture, person) => {
      const facts = deathFacts(person);
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({ type: 'DEAT', negation: undefined });
      const { text70, text551 } = exportTexts(fixture.service);
      for (const text of [text70, text551]) {
        expect(text).toMatch(/^1 DEAT Y$/m);
        expect(text).not.toContain('ISDEAD');
      }
    });
  });

  it('turns ISDEAD N into a negated DEAT and writes NO DEAT / _NLIV', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 ISDEAD N']), (fixture, person) => {
      expect(deathFacts(person)).toEqual([expect.objectContaining({ type: 'DEAT', negation: true })]);
      expect(deathStatusOf(person)).toBe('alive');
      const { text70, text551 } = exportTexts(fixture.service);
      expect(text70).toMatch(/^1 NO DEAT$/m);
      expect(text551).toMatch(/^1 _NLIV$/m);
    });
  });

  it('keeps an existing DEAT when ISDEAD N adds the opposite claim', () => {
    withImported(
      individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 DEAT', '2 DATE 1990', '1 ISDEAD N']),
      (fixture, person) => {
        const facts = deathFacts(person);
        expect(facts).toHaveLength(2);
        expect(facts).toContainEqual(expect.objectContaining({ type: 'DEAT', negation: undefined }));
        expect(facts).toContainEqual(expect.objectContaining({ type: 'DEAT', negation: true }));
        expect(deathStatusOf(person)).toBe('dead');
        const { text70, text551 } = exportTexts(fixture.service);
        expect(text70).toMatch(/^1 DEAT$/m);
        expect(text70).toMatch(/^1 NO DEAT$/m);
        expect(text551).toMatch(/^1 DEAT$/m);
        expect(text551).toMatch(/^1 _NLIV$/m);
      },
    );
  });

  it('turns a bare or explicit-Y _LIVING marker into a negated DEAT, not a generic fact', () => {
    for (const marker of ['1 _LIVING', '1 _LIVING Y']) {
      withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', marker]), (fixture, person) => {
        expect(person.facts).toHaveLength(1);
        expect(person.facts[0]).toMatchObject({ type: 'DEAT', negation: true });
        expect(deathStatusOf(person)).toBe('alive');
        const { text70, text551 } = exportTexts(fixture.service);
        expect(text70).toMatch(/^1 NO DEAT$/m);
        expect(text70).not.toMatch(/^1 FACT$/m);
        expect(text551).toMatch(/^1 _NLIV$/m);
      });
    }
  });

  it('keeps DEAT and _LIVING Y as coexisting claims', () => {
    withImported(
      individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 DEAT', '2 DATE 1990', '1 _LIVING Y']),
      (fixture, person) => {
        expect(deathFacts(person)).toHaveLength(2);
        expect(deathStatusOf(person)).toBe('dead');
        const { text70, text551 } = exportTexts(fixture.service);
        expect(text70).toMatch(/^1 DEAT$/m);
        expect(text70).toMatch(/^1 NO DEAT$/m);
        expect(text551).toMatch(/^1 DEAT$/m);
        expect(text551).toMatch(/^1 _NLIV$/m);
      },
    );
  });

  it('adds a date-less living claim beside a dated negation', () => {
    withImported(
      individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 NO DEAT', '2 DATE FROM 1900 TO 1990', '1 _LIVING Y']),
      (_fixture, person) => {
        const facts = deathFacts(person);
        expect(facts).toHaveLength(2);
        expect(facts).toContainEqual(
          expect.objectContaining({
            type: 'DEAT',
            negation: true,
            date: expect.objectContaining({ kind: 'period' }),
          }),
        );
        expect(facts.some((fact) => fact.type === 'DEAT' && fact.negation === true && fact.date === undefined)).toBe(
          true,
        );
        expect(deathStatusOf(person)).toBe('alive');
      },
    );
  });

  it('adds a date-less living claim beside a dated negation from ISDEAD N', () => {
    withImported(
      individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 NO DEAT', '2 DATE FROM 1900 TO 1990', '1 ISDEAD N']),
      (_fixture, person) => {
        const facts = deathFacts(person);
        expect(facts).toHaveLength(2);
        expect(facts.some((fact) => fact.type === 'DEAT' && fact.negation === true && fact.date === undefined)).toBe(
          true,
        );
        expect(deathStatusOf(person)).toBe('alive');
      },
    );
  });

  it('drops _LIVING N instead of storing a generic fact', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 _LIVING N']), (_fixture, person) => {
      expect(person.facts).toHaveLength(0);
      expect(deathStatusOf(person)).toBeUndefined();
    });
  });
});

describe('positive DEAT export', () => {
  it('re-exports a bare DEAT Y marker', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 DEAT Y']), (fixture, person) => {
      const facts = deathFacts(person);
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({ type: 'DEAT', negation: undefined, value: undefined });
      const { text70, text551 } = exportTexts(fixture.service);
      expect(text70).toMatch(/^1 DEAT Y$/m);
      expect(text551).toMatch(/^1 DEAT Y$/m);
    });
  });

  it('treats an empty-string value as a bare assertion', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [],
        facts: [{ id: 'F1', personId: 'P1', type: 'DEAT', value: '' }],
      });
      const { text70, text551 } = exportTexts(fixture.service);
      for (const text of [text70, text551]) {
        expect(text).toMatch(/^1 DEAT Y$/m);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not add Y when the death has a date', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 DEAT', '2 DATE 1990']), (fixture) => {
      const { text70, text551 } = exportTexts(fixture.service);
      for (const text of [text70, text551]) {
        expect(text).not.toMatch(/^1 DEAT Y$/m);
        expect(text).toMatch(/^1 DEAT\r?\n2 DATE 1990$/m);
      }
    });
  });

  it('writes DEAT Y when the death carries only a note', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 DEAT', '2 NOTE cause unknown']), (fixture) => {
      const { text70, text551 } = exportTexts(fixture.service);
      for (const text of [text70, text551]) {
        expect(text).toMatch(/^1 DEAT Y$/m);
        expect(text).toMatch(/^2 NOTE cause unknown$/m);
      }
    });
  });
});

describe('negated DEAT export', () => {
  it('round-trips NO DEAT as a negated fact and writes NO DEAT / _NLIV', () => {
    withImported(individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 NO DEAT']), (fixture, person) => {
      expect(deathFacts(person)).toEqual([expect.objectContaining({ type: 'DEAT', negation: true })]);
      expect(deathStatusOf(person)).toBe('alive');
      const { text70, text551 } = exportTexts(fixture.service);
      expect(text70).toMatch(/^1 NO DEAT$/m);
      expect(text551).toMatch(/^1 _NLIV$/m);
    });
  });

  it('keeps a dated NO DEAT as a scoped claim, not as current alive', () => {
    withImported(
      individual(['0 @I1@ INDI', '1 NAME Ivan /Petrov/', '1 NO DEAT', '2 DATE FROM 1900 TO 1990']),
      (fixture, person) => {
        expect(deathStatusOf(person)).toBeUndefined();
        const facts = deathFacts(person);
        expect(facts).toHaveLength(1);
        expect(facts[0]).toMatchObject({
          type: 'DEAT',
          negation: true,
          date: { kind: 'period', component: { year: 1900 }, end: { year: 1990 } },
        });
        const { text70, text551 } = exportTexts(fixture.service);
        expect(text70).toMatch(/^1 NO DEAT$/m);
        expect(text70).toMatch(/^2 DATE FROM 1900 TO 1990$/m);
        // The 5.5.1 NO rule keeps only a bare claim; a dated one is dropped.
        expect(text551).not.toMatch(/^1 (NO DEAT|_NLIV)$/m);
      },
    );
  });
});
