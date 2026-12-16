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

  it('adds a fact with a new place atomically', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addFactWithPlace(
        { id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' },
        { id: 'PL1', place: 'Tula' },
      );
      expect(fixture.repo.getFact('F1')?.placeId).toBe('PL1');
      expect(fixture.repo.getPlace('PL1')).toMatchObject({ place: 'Tula' });

      service.undo();
      expect(fixture.repo.getFact('F1')).toBeUndefined();
      expect(fixture.repo.getPlace('PL1')).toBeUndefined();

      expect(() =>
        service.addFactWithPlace(
          { id: 'F2', personId: 'P1', type: 'NOT_A_TAG' as never },
          { id: 'PL2', place: 'Nowhere' },
        ),
      ).toThrow('fact type NOT_A_TAG is not valid for person facts');
      expect(fixture.repo.getPlace('PL2')).toBeUndefined();
      expect(fixture.repo.getFact('F2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
