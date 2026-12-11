import { describe, expect, it } from 'vitest';
import type { PersonRecord } from '@doru/domain';
import { cleanupRepo, makeRepo, type RepoFixture } from './helpers';

const exact = (year: number) => ({ kind: 'exact' as const, component: { year } });

function dateCount(fixture: RepoFixture): number {
  return (fixture.store.db.prepare('SELECT COUNT(*) AS n FROM date').get() as { n: number }).n;
}

/**
 * Every date row must be referenced by exactly one owner column. This is a
 * test helper rather than a schema view: the invariant is enforced by the
 * repositories, not by SQLite.
 */
function expectNoOrphanDates(fixture: RepoFixture): void {
  const orphans = fixture.store.db
    .prepare(
      `SELECT id FROM date WHERE id NOT IN (
         SELECT date_id FROM fact WHERE date_id IS NOT NULL
         UNION ALL SELECT sort_date_id FROM fact WHERE sort_date_id IS NOT NULL
         UNION ALL SELECT publication_date_id FROM source WHERE publication_date_id IS NOT NULL
         UNION ALL SELECT date_id FROM media WHERE date_id IS NOT NULL
       )`,
    )
    .all() as unknown as Array<{ id: string }>;
  expect(orphans).toEqual([]);

  const shared = fixture.store.db
    .prepare(
      `SELECT date_id, COUNT(*) AS n FROM (
         SELECT date_id FROM fact WHERE date_id IS NOT NULL
         UNION ALL SELECT sort_date_id FROM fact WHERE sort_date_id IS NOT NULL
         UNION ALL SELECT publication_date_id FROM source WHERE publication_date_id IS NOT NULL
         UNION ALL SELECT date_id FROM media WHERE date_id IS NOT NULL
       ) GROUP BY date_id HAVING n > 1`,
    )
    .all() as unknown as Array<{ date_id: string; n: number }>;
  expect(shared).toEqual([]);
}

describe('date ownership', () => {
  it('stores one date row per slot and links it forward', () => {
    const fixture = makeRepo();
    try {
      const person: PersonRecord = {
        id: 'P1',
        names: [],
        sex: 'M',
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            tag: 'BIRT',
            date: { kind: 'range' as const, component: { year: 1901 }, end: { year: 1902 } },
            sortDate: exact(1903),
          },
        ],
      };
      fixture.repo.insertPerson(person);

      const fact = fixture.store.db.prepare('SELECT date_id, sort_date_id FROM fact WHERE id = ?').get('F1') as {
        date_id: string;
        sort_date_id: string;
      };
      const dates = fixture.store.db.prepare('SELECT year, end_year FROM date WHERE id = ?');

      expect(dates.get(fact.date_id)).toEqual({ year: 1901, end_year: 1902 });
      expect((dates.get(fact.sort_date_id) as { year: number }).year).toBe(1903);
      expect(dateCount(fixture)).toBe(2);
      expectNoOrphanDates(fixture);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('replaces and clears date slots of an owner', () => {
    const fixture = makeRepo();
    try {
      const fact = {
        id: 'F1',
        personId: 'P1',
        tag: 'BIRT',
        date: { kind: 'range' as const, component: { year: 1901 }, end: { year: 1902 } },
      };
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'M', facts: [fact] });
      expect(dateCount(fixture)).toBe(1);
      const original = fixture.store.db.prepare('SELECT date_id FROM fact WHERE id = ?').get('F1') as {
        date_id: string;
      };

      fixture.repo.updateFact({ ...fact, date: exact(1901) });
      const cleared = fixture.store.db.prepare('SELECT date_id FROM fact WHERE id = ?').get('F1') as {
        date_id: string | null;
      };
      expect(cleared.date_id).toBe(original.date_id);
      expect(fixture.store.db.prepare('SELECT kind, end_year FROM date WHERE id = ?').get(cleared.date_id)).toEqual({
        kind: 'exact',
        end_year: null,
      });
      expect(dateCount(fixture)).toBe(1);
      expectNoOrphanDates(fixture);

      fixture.repo.updateFact({ id: 'F1', personId: 'P1', tag: 'BIRT' });
      expect(dateCount(fixture)).toBe(0);
      expectNoOrphanDates(fixture);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cleans dates of every owner type on delete', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'M', facts: [] });
      fixture.repo.insertMedia({ id: 'M1', path: 'media/m1.jpg', date: exact(1909) });
      fixture.repo.insertSource({
        id: 'S1',
        publicationDate: exact(1910),
      });
      expect(dateCount(fixture)).toBe(2);
      expectNoOrphanDates(fixture);

      fixture.repo.deleteMedia('M1');
      fixture.repo.deleteSource('S1');
      expect(dateCount(fixture)).toBe(0);
      expectNoOrphanDates(fixture);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates and clears single-slot dates on every entity', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'M', facts: [] });
      fixture.repo.insertMedia({ id: 'M1', path: 'media/m1.jpg', date: exact(1903) });
      fixture.repo.insertSource({
        id: 'S1',
        publicationDate: exact(1904),
      });
      expect(dateCount(fixture)).toBe(2);

      const media = fixture.repo.getMedia('M1')!;
      delete media.date;
      fixture.repo.updateMedia(media);
      const source = fixture.repo.getSource('S1')!;
      delete source.publicationDate;
      fixture.repo.updateSource(source);
      expect(dateCount(fixture)).toBe(0);
      expectNoOrphanDates(fixture);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a cleared fact date id reserved when a later fact copies it', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'M',
        facts: [{ id: 'F1', personId: 'P1', tag: 'BIRT', date: exact(1901) }],
      });
      const originalDate = fixture.repo.getPerson('P1')!.facts[0]!.date!;

      fixture.repo.updatePerson({
        ...fixture.repo.getPerson('P1')!,
        facts: [
          { id: 'F1', personId: 'P1', tag: 'BIRT' },
          { id: 'F2', personId: 'P1', tag: 'DEAT', date: originalDate },
        ],
      });

      const facts = new Map(fixture.repo.getPerson('P1')!.facts.map((fact) => [fact.id, fact]));
      expect(facts.get('F1')?.date).toBeUndefined();
      expect(facts.get('F2')?.date?.id).not.toBe(originalDate.id);
      expectNoOrphanDates(fixture);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects deleting a date that is still referenced', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        names: [],
        sex: 'M',
        facts: [{ id: 'F1', personId: 'P1', tag: 'BIRT', date: exact(1901) }],
      });
      const fact = fixture.store.db.prepare('SELECT date_id FROM fact WHERE id = ?').get('F1') as {
        date_id: string;
      };
      expect(() => fixture.store.db.prepare('DELETE FROM date WHERE id = ?').run(fact.date_id)).toThrow(/FOREIGN KEY/);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
