import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyAttachments } from '@doru/domain';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { addPersonOp } from '../src/ops/addPerson';
import {
  addAddressOp,
  addContactOp,
  addNoteOp,
  addRepositoryOp,
  addSourceOp,
  deleteNoteOp,
} from '../src/ops/attachments';
import { addFamilyOp, deleteFamilyOp } from '../src/ops/family';
import { addMediaOp, deleteMediaOp } from '../src/ops/media';
import { OpQueue } from '../src/ops/op';
import { addPlaceOp } from '../src/ops/place';
import { addRelativeOp, deletePersonOp, updatePersonOp } from '../src/ops/person';
import { addTaskOp } from '../src/ops/research';
import { cleanupRepo, flatPerson, makeRepo } from './helpers';

const person: NewRecord<PersonRecord> = {
  id: 'P1',
  names: [
    {
      id: 'N1',
      givenName: 'Ivan',
      surname: 'Ivanov',
    },
  ],
  sex: 'M',
  facts: [],
};

const emptyPerson = (id: string, sex: NewRecord<PersonRecord>['sex'] = 'U'): NewRecord<PersonRecord> => ({
  id,
  names: [],
  sex,
  facts: [],
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OpQueue', () => {
  it('drops redo entries that depend on a blocked replay', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const base = { timestamp: '', kind: 'test' };
      const creates = {
        ...base,
        id: 'a',
        change: { targetType: 'family', targetId: 'F1', kind: 'created' as const },
        apply: () => {},
        inverse: () => {},
        redoSafe: () => false,
      };
      const dependent = {
        ...base,
        id: 'b',
        change: { targetType: 'fact', targetId: 'G1', kind: 'created' as const },
        dependsOn: ['F1'],
        apply: () => {},
        inverse: () => {},
      };
      queue.apply(creates, { repo: fixture.repo });
      queue.apply(dependent, { repo: fixture.repo });
      queue.undo({ repo: fixture.repo });
      queue.undo({ repo: fixture.repo });
      expect(queue.redo({ repo: fixture.repo })?.blocked?.id).toBe('a');
      expect(queue.canRedo()).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('applies ops and supports undo/redo', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };

      const op = addPersonOp(person);
      queue.apply(op, ctx);
      expect(flatPerson(fixture.repo.getPerson('P1')!)).toEqual(person);

      expect(queue.canUndo()).toBe(true);
      expect(queue.canRedo()).toBe(false);

      queue.undo(ctx);
      expect(fixture.repo.getPerson('P1')).toBeUndefined();
      expect(queue.canRedo()).toBe(true);

      queue.redo(ctx);
      expect(flatPerson(fixture.repo.getPerson('P1')!)).toEqual(person);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears the redo stack when a new op is applied', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };

      queue.apply(addPersonOp(person), ctx);
      queue.undo(ctx);
      expect(queue.canRedo()).toBe(true);

      queue.apply(addPersonOp(emptyPerson('P2')), ctx);
      expect(queue.canRedo()).toBe(false);
      expect(fixture.repo.countPersons()).toBe(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates a person and restores it on undo', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };

      queue.apply(addPersonOp(person), ctx);
      const renamed: NewRecord<PersonRecord> = {
        ...person,
        names: [
          {
            id: 'N1',
            givenName: 'John',
          },
        ],
      };
      queue.apply(updatePersonOp(person, renamed), ctx);
      expect(flatPerson(fixture.repo.getPerson('P1')!)).toEqual(renamed);

      queue.undo(ctx);
      expect(flatPerson(fixture.repo.getPerson('P1')!)).toEqual(person);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes a person with family links and restores both on undo', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };
      queue.apply(addPersonOp(person), ctx);
      fixture.repo.insertPerson(emptyPerson('P2', 'F'));
      const family = { id: 'F1', partners: ['P1', 'P2'], children: [] };
      fixture.repo.insertFamily(family);

      queue.apply(deletePersonOp(person, [{ before: family, after: { ...family, partners: ['P2'] } }]), ctx);
      expect(fixture.repo.getPerson('P1')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P2']);

      queue.undo(ctx);
      expect(flatPerson(fixture.repo.getPerson('P1')!)).toEqual(person);
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('addRelativeOp creates a person and links them as a child of an existing family', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson(person);
      const family = { id: 'F1', partners: ['P1'], children: [] };
      fixture.repo.insertFamily(family);

      const child = emptyPerson('K1');
      const after = { ...family, children: ['K1'] };
      queue.apply(addRelativeOp(child, [{ before: family, after }], undefined), ctx);

      expect(flatPerson(fixture.repo.getPerson('K1')!)).toEqual(child);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['K1']);

      queue.undo(ctx);
      expect(fixture.repo.getPerson('K1')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')?.children).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('replays unstamped creation ops with the first persisted timestamps', () => {
    const fixture = makeRepo();
    try {
      vi.useFakeTimers();
      vi.setSystemTime(1000);
      const ctx = { repo: fixture.repo };
      const queue = new OpQueue();
      const ops = [
        addPersonOp(person),
        addFamilyOp({ id: 'F1', partners: ['P1'], children: [] }),
        addPlaceOp({ id: 'PL1', place: 'Moscow' }),
        addMediaOp({
          id: 'M1',
          path: 'media/a.jpg',
          links: [{ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
        }),
        addSourceOp({ id: 'S1', title: 'Census' }, { id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1' }),
        addNoteOp({ id: 'N1', text: 'Note', targetType: 'person', targetId: 'P1' }),
        addContactOp({ id: 'CT1', targetType: 'person', targetId: 'P1', kind: 'email', value: 'a@example.org' }),
        addRepositoryOp({ id: 'R1', name: 'Archive' }),
        addAddressOp({ id: 'A1', address: '12 Archive Lane' }),
        addTaskOp({ id: 'T1', text: 'Task', targets: [] }),
      ];
      for (const op of ops) {
        queue.apply(op, ctx);
      }
      vi.setSystemTime(2000);
      for (let index = 0; index < ops.length; index += 1) {
        queue.undo(ctx);
      }
      for (let index = 0; index < ops.length; index += 1) {
        queue.redo(ctx);
      }

      expect(fixture.repo.getPerson('P1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getFamily('F1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getPlace('PL1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getMedia('M1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getMedia('M1')?.links?.[0]).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getSource('S1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getCitation('C1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getNote('N1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.listContactsFor('person', 'P1')[0]).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getRepository('R1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getAddress('A1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(fixture.repo.getTask('T1')).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('replays unstamped delete ops with stable restored timestamps', () => {
    const fixture = makeRepo();
    try {
      vi.useFakeTimers();
      vi.setSystemTime(3000);
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      const ctx = { repo: fixture.repo };
      const queue = new OpQueue();
      const ops = [
        deleteNoteOp({ id: 'N1', text: 'Note', targetType: 'person', targetId: 'P1' }),
        deleteMediaOp({
          id: 'M1',
          path: 'media/a.jpg',
          links: [{ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
        }),
        deleteFamilyOp({ id: 'F1', partners: [], children: [] }, emptyAttachments()),
      ];
      for (const op of ops) {
        queue.apply(op, ctx);
      }
      vi.setSystemTime(4000);
      for (let index = 0; index < ops.length; index += 1) {
        queue.undo(ctx);
      }
      vi.setSystemTime(5000);
      for (let index = 0; index < ops.length; index += 1) {
        queue.redo(ctx);
      }
      vi.setSystemTime(6000);
      for (let index = 0; index < ops.length; index += 1) {
        queue.undo(ctx);
      }

      expect(fixture.repo.getNote('N1')).toMatchObject({ createdAt: 3000, updatedAt: 3000 });
      expect(fixture.repo.getMedia('M1')).toMatchObject({ createdAt: 3000, updatedAt: 3000 });
      expect(fixture.repo.getMedia('M1')?.links?.[0]).toMatchObject({ createdAt: 3000, updatedAt: 3000 });
      expect(fixture.repo.getFamily('F1')).toMatchObject({ createdAt: 3000, updatedAt: 3000 });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('addRelativeOp creates the linking family when none exists', () => {
    const fixture = makeRepo();
    try {
      const queue = new OpQueue();
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson(person);

      const spouse = emptyPerson('S1', 'F');
      const created = { id: 'F2', partners: ['P1', 'S1'], children: [] };
      queue.apply(addRelativeOp(spouse, [], created), ctx);

      expect(flatPerson(fixture.repo.getPerson('S1')!)).toEqual(spouse);
      expect(fixture.repo.getFamily('F2')?.partners).toEqual(['P1', 'S1']);

      queue.undo(ctx);
      expect(fixture.repo.getPerson('S1')).toBeUndefined();
      expect(fixture.repo.getFamily('F2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
