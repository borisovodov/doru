import { describe, expect, it } from 'vitest';
import type { FactRecord, PlaceRecord, NewRecord } from '@doru/domain';
import { addPlaceOp, deletePlaceOp, OpQueue, updatePlaceOp } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

const moscow: NewRecord<PlaceRecord> = {
  id: 'PL1',
  place: 'Moscow',
};

function makeService() {
  const fixture = makeRepo();
  const service = new GenealogyService(fixture.repo, new OpQueue());
  return { fixture, service };
}

describe('place ops', () => {
  it('creates a place and links a fact in one undo step', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT' });
      const before = repo.getFact('F1')!;
      const place: NewRecord<PlaceRecord> = {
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

  it('adds a fact with a new place and patches its place in one undo step', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFactWithPlace({ id: 'F1', personId: 'P1', type: 'BIRT' }, { id: 'PL1', place: 'Samara' });
      expect(repo.getFact('F1')?.placeId).toBe('PL1');
      expect(repo.getPlace('PL1')?.place).toBe('Samara');

      service.undo();
      expect(repo.getFact('F1')).toBeUndefined();
      expect(repo.getPlace('PL1')).toBeUndefined();

      service.redo();
      expect(repo.getFact('F1')?.placeId).toBe('PL1');
      expect(repo.getPlace('PL1')?.place).toBe('Samara');

      service.patchFactWithPlace('F1', { value: 'keep' }, { id: 'PL2', place: 'Tula' });
      expect(repo.getFact('F1')).toMatchObject({ value: 'keep', placeId: 'PL2' });
      expect(repo.getPlace('PL2')?.place).toBe('Tula');

      service.undo();
      expect(repo.getFact('F1')).toMatchObject({ placeId: 'PL1' });
      expect(repo.getFact('F1')?.value).toBeUndefined();
      expect(repo.getPlace('PL2')).toBeUndefined();

      service.patchFact('F1', { placeId: null });
      expect(repo.getFact('F1')?.placeId).toBeUndefined();
      service.undo();
      expect(repo.getFact('F1')?.placeId).toBe('PL1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('resolves place text by reuse or creation for facts and patches', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace(moscow);

      service.addFactWithPlaceText({ id: 'F1', personId: 'P1', type: 'BIRT' }, 'moscow');
      expect(repo.getFact('F1')?.placeId).toBe('PL1');
      expect(service.listPlaces()).toHaveLength(1);

      service.addFactWithPlaceText({ id: 'F2', personId: 'P1', type: 'RESI' }, 'Tula');
      const tula = service.listPlaces().find((place) => place.place === 'Tula');
      expect(tula).toBeDefined();
      expect(repo.getFact('F2')?.placeId).toBe(tula?.id);
      expect(service.listPlaces()).toHaveLength(2);

      service.patchFactWithPlaceText('F1', { value: 'changed' }, 'Tula');
      expect(repo.getFact('F1')).toMatchObject({ value: 'changed', placeId: tula?.id });
      expect(service.listPlaces()).toHaveLength(2);

      service.patchFactWithPlaceText('F1', {}, null);
      expect(repo.getFact('F1')?.placeId).toBeUndefined();
      service.undo();
      expect(repo.getFact('F1')).toMatchObject({ value: 'changed', placeId: tula?.id });

      expect(() => service.addFactWithPlaceText({ id: 'F3', personId: 'missing', type: 'BIRT' }, 'New City')).toThrow(
        /Person not found/,
      );
      expect(service.listPlaces().some((place) => place.place === 'New City')).toBe(false);

      expect(
        service
          .getPlaces(['PL1', tula?.id ?? '', 'missing'])
          .map((place) => place.id)
          .sort(),
      ).toEqual(['PL1', tula?.id].sort());
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('prefers a complete display match before a raw place-field match', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPlace({ id: 'PLA', place: 'Tula', country: 'Russia' });
      service.addPlace({ id: 'PLB', place: 'Tula' });
      service.addFactWithPlaceText({ id: 'F1', personId: 'P1', type: 'BIRT' }, 'Tula');
      expect(repo.getFact('F1')?.placeId).toBe('PLB');
      expect(service.listPlaces()).toHaveLength(2);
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
      expect(fixture.repo.getPlace('PL1')).toMatchObject(moscow);

      const renamed: NewRecord<PlaceRecord> = {
        ...moscow,
        place: 'Москва',
      };
      updatePlaceOp(moscow, renamed).apply(ctx);
      expect(fixture.repo.getPlace('PL1')?.place).toBe('Москва');

      updatePlaceOp(moscow, renamed).inverse(ctx);
      expect(fixture.repo.getPlace('PL1')?.place).toBe('Moscow');

      const del = deletePlaceOp(moscow, []);
      del.apply(ctx);
      expect(fixture.repo.getPlace('PL1')).toBeUndefined();
      del.inverse(ctx);
      expect(fixture.repo.getPlace('PL1')).toMatchObject(moscow);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deleting a place restores the facts it was attached to on undo', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      const fact: FactRecord = {
        id: 'F1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact' as const, component: { year: 1923 } },
        placeId: 'PL1',
      };
      fixture.repo.insertPlace(moscow);
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [fact] });

      const detach = deletePlaceOp(moscow, [{ before: fact, after: { ...fact, placeId: undefined } }]);
      detach.apply(ctx);
      expect(fixture.repo.listFactsForPlace('PL1')).toEqual([]);

      detach.inverse(ctx);
      expect(fixture.repo.getPlace('PL1')).toMatchObject(moscow);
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
        type: 'BIRT',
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' });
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', value: 'keep me', placeId: 'PL1' });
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' });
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' });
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' });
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL2' });

      expect(service.setFactPlace('F1', undefined, 'PL1')).toBe('PL2');
      expect(fixture.repo.getFact('F1')?.placeId).toBe('PL2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates a place through the service with undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPlace(moscow);
      const renamed: NewRecord<PlaceRecord> = { ...moscow, latitude: 55.7, longitude: 37.6 };
      service.updatePlace(moscow, renamed);
      expect(fixture.repo.getPlace('PL1')?.latitude).toBe(55.7);

      service.undo();
      expect(fixture.repo.getPlace('PL1')?.latitude).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
