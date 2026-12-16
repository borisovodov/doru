import { describe, expect, it } from 'vitest';
import type { PersonRecord } from '@doru/domain';
import { OpQueue } from '@doru/store';
import { ParentCycleError, TreeService } from '../src/service/tree';
import { cleanupRepo, makeRepo } from './helpers';

function makeService() {
  const fixture = makeRepo();
  const service = new TreeService(fixture.repo, new OpQueue());
  return { fixture, service };
}

const person = (id: string, overrides: Partial<PersonRecord> = {}): PersonRecord => ({
  id,
  names: [{ id: `N${id}`, givenName: id }],
  sex: 'U',
  facts: [],
  ...overrides,
});

describe('agent boundary invariants', () => {
  it('validates the facts of a person on add and update', () => {
    const { fixture, service } = makeService();
    try {
      const valid: PersonRecord = person('P1', {
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      });
      expect(() =>
        service.addPerson(
          person('BAD', {
            facts: [{ id: 'F1', personId: 'BAD', type: 'MARR' }],
          }),
        ),
      ).toThrow('fact type MARR is not valid for person facts');
      expect(() =>
        service.addPerson(
          person('BAD', {
            facts: [{ id: 'F1', personId: 'OTHER', type: 'BIRT' }],
          }),
        ),
      ).toThrow('must belong to person BAD');
      expect(fixture.repo.getPerson('BAD')).toBeUndefined();

      service.addPerson(valid);
      const stored = fixture.repo.getPerson('P1')!;
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F2', personId: 'P1', type: 'NOT_A_TAG' as never }],
        }),
      ).toThrow('fact type NOT_A_TAG is not valid for person facts');
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F1', personId: 'P1', type: 'DEAT' }],
        }),
      ).toThrow('Duplicate fact id F1');
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F2', personId: 'OTHER', type: 'DEAT' }],
        }),
      ).toThrow('must belong to person P1');
      expect(fixture.repo.getPerson('P1')?.facts).toEqual([expect.objectContaining({ id: 'F1', type: 'BIRT' })]);
      expect(service.undo().canUndo).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses attachments and citations whose target does not exist', () => {
    const { fixture, service } = makeService();
    try {
      expect(() => service.addNote({ id: 'N1', text: 'orphan', targetType: 'person', targetId: 'missing' })).toThrow(
        'Target person missing does not exist.',
      );
      expect(() => service.addSource({ id: 'S1', title: 'Book' }, 'person', 'missing')).toThrow(
        'Target person missing does not exist.',
      );
      expect(() => service.addSource({ id: 'S2', title: 'Book' }, 'person')).toThrow(
        'A citation needs both targetType and targetId.',
      );
      expect(() =>
        service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'missing' }),
      ).toThrow('Target person missing does not exist.');
      expect(() => service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'missing' })).toThrow(
        'Target person missing does not exist.',
      );
      expect(() =>
        service.addContact({ id: 'C1', targetType: 'person', targetId: 'missing', kind: 'email', value: 'a@b' }),
      ).toThrow('Target person missing does not exist.');
      expect(fixture.repo.listNotes()).toEqual([]);
      expect(fixture.repo.listSources()).toEqual([]);
      expect(fixture.repo.listMediaFor('person', 'missing')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('links existing people as relatives with validation and undo', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'B', 'C', 'D', 'E', 'X', 'Y']) {
        service.addPerson(person(id));
      }

      const spouse = service.linkRelative('spouse', 'A', 'B');
      expect(spouse.familyId).toBeDefined();
      expect(fixture.repo.getFamily(spouse.familyId)?.partners).toEqual(expect.arrayContaining(['A', 'B']));
      expect(() => service.linkRelative('spouse', 'A', 'B')).toThrow('already partners in family');
      const child = service.linkRelative('child', 'A', 'C');
      expect(child.familyId).toBe(spouse.familyId);
      expect(fixture.repo.getFamily(child.familyId)?.children).toContain('C');

      // Undo removes the membership change without deleting the person.
      service.undo();
      expect(fixture.repo.getFamily(child.familyId)?.children).not.toContain('C');
      expect(fixture.repo.getPerson('C')).toBeDefined();

      service.linkRelative('spouse', 'C', 'B');
      service.linkRelative('child', 'A', 'C');
      expect(() => service.linkRelative('child', 'A', 'C')).toThrow('already a child in family');
      expect(() => service.linkRelative('spouse', 'A', 'A')).toThrow('as their own spouse');

      // A parent cycle is rejected and leaves the families unchanged.
      service.linkRelative('child', 'X', 'Y');
      expect(() => service.linkRelative('child', 'Y', 'X')).toThrow(ParentCycleError);

      // Linking an existing sibling creates a parent family when none exists.
      const sibling = service.linkRelative('sibling', 'D', 'E');
      expect(fixture.repo.getFamily(sibling.familyId)?.children).toEqual(expect.arrayContaining(['D', 'E']));
      service.undo();
      expect(fixture.repo.getFamily(sibling.familyId)).toBeUndefined();
      expect(fixture.repo.getPerson('D')).toBeDefined();
      expect(fixture.repo.getPerson('E')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('searches persons by facts, values and date bounds', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('P1', {
          sex: 'M',
          facts: [
            {
              id: 'F1',
              personId: 'P1',
              type: 'BIRT',
              date: { kind: 'about', component: { year: 1840 } },
            },
            { id: 'F2', personId: 'P1', type: 'OCCU', value: 'School teacher' },
          ],
        }),
      );
      service.addPerson(
        person('P2', {
          sex: 'F',
          facts: [
            {
              id: 'F3',
              personId: 'P2',
              type: 'BIRT',
              date: { kind: 'exact', component: { year: 1850, month: 'JUN', day: 15 } },
            },
            {
              id: 'F4',
              personId: 'P2',
              type: 'DEAT',
              date: { kind: 'exact', component: { year: 1900 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('P3', {
          sex: 'M',
          facts: [
            {
              id: 'F5',
              personId: 'P3',
              type: 'BIRT',
              date: {
                kind: 'range',
                component: { year: 1830 },
                end: { year: 1845 },
              },
            },
            { id: 'F6', personId: 'P3', type: 'OCCU', value: 'Farmer' },
          ],
        }),
      );
      service.addPerson(
        person('P4', {
          sex: 'F',
          facts: [
            {
              id: 'F7',
              personId: 'P4',
              type: 'BIRT',
              date: { kind: 'exact', component: { year: 1870 } },
            },
            { id: 'F8', personId: 'P4', type: 'DEAT', negation: true },
          ],
        }),
      );

      const before1850 = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
      });
      expect(before1850.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);
      expect(before1850.matches.map((match) => match.facts.map((fact) => fact.id))).toEqual([['F5'], ['F1']]);
      expect(before1850.hasMore).toBe(false);

      const after1850 = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', component: { year: 1850 } },
      });
      expect(after1850.matches.map((match) => match.person.id)).toEqual(['P4']);

      const beforeFullDate = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850, month: 'JUN', day: 15 } },
      });
      expect(beforeFullDate.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);

      const teachers = service.searchPersons({ factType: 'OCCU', factValue: 'teacher' });
      expect(teachers.matches.map((match) => match.person.id)).toEqual(['P1']);

      const maleBirths = service.searchPersons({
        sex: 'M',
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
      });
      expect(maleBirths.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);

      const named = service.searchPersons({
        search: 'p3',
        factType: 'BIRT',
      });
      expect(named.matches.map((match) => match.person.id)).toEqual(['P3']);

      // Negated facts are not matched as positive evidence.
      const deaths = service.searchPersons({ factType: 'DEAT' });
      expect(deaths.matches.map((match) => match.person.id)).toEqual(['P2']);

      const page = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
        limit: 1,
      });
      expect(page.matches.map((match) => match.person.id)).toEqual(['P3']);
      expect(page.hasMore).toBe(true);

      const plain = service.searchPersons({ limit: 2 });
      expect(plain.matches.every((match) => match.facts.length === 0)).toBe(true);
      expect(plain.hasMore).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
