import { describe, expect, it } from 'vitest';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { GenealogyService } from '../src';
import { OpQueue } from '@doru/store/internal';
import { cleanupRepo, makeRepo } from './helpers';

function person(id: string): NewRecord<PersonRecord> {
  return { id, sex: 'U', names: [], facts: [] };
}

function service(fixture: ReturnType<typeof makeRepo>): GenealogyService {
  return new GenealogyService(fixture.repo, new OpQueue());
}

describe('Phase 3: research layer', () => {
  it('round-trips tasks', () => {
    const fixture = makeRepo();
    try {
      const repo = fixture.repo;
      repo.insertPerson(person('P1'));

      repo.insertTask({
        id: 'T1',
        text: 'check the archive',
        targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
        priority: 'high',
        status: 'open',
        createdAt: new Date(2026, 0, 2).getTime(),
      });
      expect(repo.listTasksFor('person', 'P1')).toEqual([
        expect.objectContaining({ id: 'T1', text: 'check the archive', status: 'open' }),
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('detaches tasks from a deleted person and restores them on undo', () => {
    const fixture = makeRepo();
    try {
      const svc = service(fixture);
      const repo = fixture.repo;
      const p = person('P1');
      repo.insertPerson(p);

      svc.addTask({
        id: 'T1',
        text: 'task',
        targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
      });

      svc.deletePerson(p);
      expect(repo.listTasksFor('person', 'P1')).toEqual([]);
      expect(repo.getTask('T1')?.targets).toEqual([]);

      svc.undo();
      expect(repo.listTasksFor('person', 'P1').map((entry) => entry.id)).toEqual(['T1']);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
