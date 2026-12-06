import { describe, expect, it } from 'vitest';
import type { PlaceRecord } from '../src/model/types';
import { addPlaceOp, deletePlaceOp, updatePlaceOp } from '../src/ops/place';
import { OpQueue } from '../src/ops/op';
import { TreeService } from '../src/service/tree';
import { cleanupRepo, makeRepo } from './helpers';

const moscow: PlaceRecord = {
  id: 'PL1',
  place: 'Moscow',
};

function makeService() {
  const fixture = makeRepo();
  const service = new TreeService(fixture.repo, new OpQueue());
  return { fixture, service };
}

describe('place ops', () => {
  it('creates a place and links a fact in one undo step', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT' });
      const before = repo.getFact('F1')!;
      const place: PlaceRecord = {
        id: 'PL2',
        place: 'Tula',
      };

      service.updateFactWithPlace(before, { ...before, placeId: 'PL2' }, place);
      expect(repo.getPlace('PL2')).toMatchObject(place);
      expect(repo.getFact('F1')?.placeId).toBe('PL2');

      service.undo();
      expect(repo.getPlace('PL2')).toBeUndefined();
      expect(repo.getFact('F1')?.placeId).toBeUndefined();

      service.redo();
      expect(repo.getPlace('PL2')).toMatchObject(place);
      expect(repo.getFact('F1')?.placeId).toBe('PL2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds, updates and removes a place with direct ops', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      const add = addPlaceOp(moscow);
      add.apply(ctx);
      expect(fixture.repo.getPlace('PL1')).toEqual(moscow);

      const renamed: PlaceRecord = {
        ...moscow,
        verified: true,
        place: 'Москва',
      };
      updatePlaceOp(moscow, renamed).apply(ctx);
      expect(fixture.repo.getPlace('PL1')?.verified).toBe(true);
      expect(fixture.repo.getPlace('PL1')?.place).toBe('Москва');

      updatePlaceOp(moscow, renamed).inverse(ctx);
      expect(fixture.repo.getPlace('PL1')?.place).toBe('Moscow');

      const del = deletePlaceOp(moscow, []);
      del.apply(ctx);
      expect(fixture.repo.getPlace('PL1')).toBeUndefined();
      del.inverse(ctx);
      expect(fixture.repo.getPlace('PL1')).toEqual(moscow);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deleting a place restores the facts it was attached to on undo', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      const fact = {
        id: 'F1',
        personId: 'P1',
        tag: 'BIRT',
        date: { kind: 'exact' as const, component: { year: 1923 } },
        placeId: 'PL1',
      };
      fixture.repo.insertPlace(moscow);
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [fact] });

      const detach = deletePlaceOp(moscow, [{ before: fact, after: { ...fact, placeId: undefined } }]);
      detach.apply(ctx);
      expect(fixture.repo.listFactsForPlace('PL1')).toEqual([]);

      detach.inverse(ctx);
      expect(fixture.repo.getPlace('PL1')).toEqual(moscow);
      expect(fixture.repo.listFactsForPerson('P1')[0]?.placeId).toBe('PL1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deleting a place through the service detaches its facts in one undo step', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [],
      });
      service.addPlace(moscow);
      service.addFact({
        id: 'F1',
        personId: 'P1',
        tag: 'BIRT',
        date: { kind: 'exact', component: { year: 1923 } },
        placeId: 'PL1',
      });

      service.deletePlace(moscow);
      expect(service.getPlace('PL1')).toBeUndefined();
      expect(fixture.repo.listFactsForPerson('P1')[0]?.placeId).toBeUndefined();

      service.undo();
      expect(service.getPlace('PL1')).toMatchObject(moscow);
      expect(fixture.repo.listFactsForPerson('P1')[0]?.placeId).toBe('PL1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('redo deletes and restores the place when nothing changed', () => {
    const { fixture, service } = makeService();
    try {
      service.addPlace(moscow);
      service.deletePlace(moscow);
      const undone = service.undo();
      expect(fixture.repo.getPlace('PL1')).toBeDefined();
      expect(undone.canRedo).toBe(true);
      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(fixture.repo.getPlace('PL1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects place redo when new attachments appeared', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPlace(moscow);
      service.deletePlace(moscow);
      service.undo();
      repo.insertNote({ id: 'N1', text: 'new note', targetType: 'place', targetId: 'PL1' });

      const state = service.redo();
      expect(state.redoBlocked).toBe(true);
      expect(repo.getPlace('PL1')).toBeDefined();
      expect(repo.listNotesFor('place', 'PL1').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects place redo when a fact reference changed', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace(moscow);
      service.addPlace({ id: 'PL2', place: 'Tula' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' });
      service.deletePlace(moscow);
      service.undo();

      repo.updateFact({ ...repo.getFact('F1')!, placeId: 'PL2' });
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.getPlace('PL1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('changes only a fact place link and restores it on undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', value: 'keep me', placeId: 'PL1' });
      fixture.repo.setPersonUpdatedAt('P1', 1);

      expect(service.setFactPlace('F1', 'PL2')).toBe('PL2');
      expect(fixture.repo.getFact('F1')).toMatchObject({ value: 'keep me', placeId: 'PL2' });
      const linkedAt = fixture.repo.getPerson('P1')?.updatedAt;
      expect(linkedAt).toBeGreaterThan(1);

      // A direct repository edit after the link change must survive undo/redo.
      const linked = fixture.repo.getFact('F1')!;
      fixture.repo.updateFact({ ...linked, value: 'newer value' });

      service.undo();
      expect(fixture.repo.getFact('F1')).toMatchObject({ value: 'newer value', placeId: 'PL1' });
      expect(fixture.repo.getPerson('P1')?.updatedAt).toBe(1);

      const redone = service.redo();
      expect(redone.redoBlocked).toBeUndefined();
      expect(fixture.repo.getFact('F1')).toMatchObject({ value: 'newer value', placeId: 'PL2' });
      expect(fixture.repo.getPerson('P1')?.updatedAt).toBe(linkedAt);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('leaves the owner timestamp alone when a fact place link is unchanged', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' });
      service.setFactPlace('F1', 'PL2');
      fixture.repo.setPersonUpdatedAt('P1', 42);

      expect(service.setFactPlace('F1', 'PL2')).toBe('PL2');
      expect(fixture.repo.getPerson('P1')?.updatedAt).toBe(42);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks redo when the destination place was deleted', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' });
      service.setFactPlace('F1', 'PL2');
      service.undo();
      fixture.repo.deletePlace('PL2');

      const state = service.redo();
      expect(state.redoBlocked).toBe(true);
      expect(fixture.repo.getFact('F1')?.placeId).toBe('PL1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('reports a blocked undo when the previous place was deleted', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' });
      service.setFactPlace('F1', 'PL2');
      fixture.repo.deletePlace('PL1');

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(fixture.repo.getFact('F1')?.placeId).toBe('PL2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not clear a fact moved to another place', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'BIRT', placeId: 'PL2' });

      expect(service.setFactPlace('F1', undefined, 'PL1')).toBe('PL2');
      expect(fixture.repo.getFact('F1')?.placeId).toBe('PL2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('changes only a marriage status place link and restores it on undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFamily({
        id: 'FAM1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
      });
      fixture.repo.setFamilyUpdatedAt('FAM1', 1);

      expect(service.setFamilyMarriageStatusPlace('MS1', 'PL2')).toBe('PL2');
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]).toMatchObject({
        status: 'married',
        placeId: 'PL2',
      });
      const linkedAt = fixture.repo.getFamily('FAM1')?.updatedAt;
      expect(linkedAt).toBeGreaterThan(1);

      // A direct repository edit after the link change must survive undo/redo.
      const linked = fixture.repo.getFamily('FAM1')!;
      fixture.repo.updateFamily({
        ...linked,
        marriageStatuses: (linked.marriageStatuses ?? []).map((status) =>
          status.id === 'MS1' ? { ...status, status: 'divorced' } : status,
        ),
      });

      service.undo();
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]).toMatchObject({
        status: 'divorced',
        placeId: 'PL1',
      });
      expect(fixture.repo.getFamily('FAM1')?.updatedAt).toBe(1);

      const redone = service.redo();
      expect(redone.redoBlocked).toBeUndefined();
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]).toMatchObject({
        status: 'divorced',
        placeId: 'PL2',
      });
      expect(fixture.repo.getFamily('FAM1')?.updatedAt).toBe(linkedAt);

      expect(service.setFamilyMarriageStatusPlace('MS1', undefined)).toBeUndefined();
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]?.status).toBe('divorced');
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]?.placeId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('leaves the family timestamp alone when a status place link is unchanged', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFamily({
        id: 'FAM1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
      });
      service.setFamilyMarriageStatusPlace('MS1', 'PL2');
      fixture.repo.setFamilyUpdatedAt('FAM1', 42);

      expect(service.setFamilyMarriageStatusPlace('MS1', 'PL2')).toBe('PL2');
      expect(fixture.repo.getFamily('FAM1')?.updatedAt).toBe(42);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks status redo when the destination place was deleted', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFamily({
        id: 'FAM1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
      });
      service.setFamilyMarriageStatusPlace('MS1', 'PL2');
      service.undo();
      fixture.repo.deletePlace('PL2');

      const state = service.redo();
      expect(state.redoBlocked).toBe(true);
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]?.placeId).toBe('PL1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('reports a blocked status undo when the previous place was deleted', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PL1', place: 'A' });
      service.addPlace({ id: 'PL2', place: 'B' });
      service.addFamily({
        id: 'FAM1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
      });
      service.setFamilyMarriageStatusPlace('MS1', 'PL2');
      fixture.repo.deletePlace('PL1');

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(fixture.repo.getFamily('FAM1')?.marriageStatuses?.[0]?.placeId).toBe('PL2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates a place through the service with undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPlace(moscow);
      const renamed: PlaceRecord = { ...moscow, latitude: 55.7, longitude: 37.6 };
      service.updatePlace(moscow, renamed);
      expect(fixture.repo.getPlace('PL1')?.latitude).toBe(55.7);

      service.undo();
      expect(fixture.repo.getPlace('PL1')?.latitude).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
