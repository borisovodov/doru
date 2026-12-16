import { describe, expect, it } from 'vitest';
import { addFactOp, deleteFactOp, updateFactOp } from '../src/ops/fact';
import { addMediaOp, deleteMediaOp } from '../src/ops/media';
import type { FactRecord } from '@doru/domain';
import { cleanupRepo, flatMedia, makeRepo } from './helpers';

describe('fact ops', () => {
  it('adds and deletes facts with dates and places and undo', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      fixture.repo.insertPlace({ id: 'PL1', place: 'Moscow' });
      const fact: FactRecord = {
        id: 'E1',
        personId: 'P1',
        type: 'BURI',
        date: { kind: 'exact' as const, component: { year: 1901 } },
        placeId: 'PL1',
        value: 'Vagankovo cemetery',
      };
      const add = addFactOp(fact);
      add.apply(ctx);

      const facts = fixture.repo.listFactsForPerson('P1');
      expect(facts).toHaveLength(1);
      expect(facts[0]?.placeId).toBe('PL1');
      expect(facts[0]?.date?.component?.year).toBe(1901);

      const del = deleteFactOp(fact);
      del.apply(ctx);
      expect(fixture.repo.listFactsForPerson('P1')).toEqual([]);
      del.inverse(ctx);
      expect(fixture.repo.listFactsForPerson('P1')).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stores the event family on the fact and clears it when the family is deleted', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      fixture.repo.insertFamily({ id: 'F1', partners: ['P1'], children: [] });
      fixture.repo.insertFamily({ id: 'F2', partners: ['P1'], children: [] });
      const fact: FactRecord = {
        id: 'E1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH' as const,
        adoptionPhrase: 'both parents',
      };
      addFactOp(fact).apply(ctx);

      expect(fixture.repo.getFact('E1')).toMatchObject({
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH',
        adoptionPhrase: 'both parents',
      });
      expect(fixture.repo.listFactsLinkedToFamily('F1').map((entry) => entry.id)).toEqual(['E1']);

      fixture.repo.setFactEventFamily('E1', { eventFamilyId: 'F2', adoptedBy: 'WIFE' });
      expect(fixture.repo.getFact('E1')).toMatchObject({
        eventFamilyId: 'F2',
        adoptedBy: 'WIFE',
        adoptionPhrase: undefined,
      });

      fixture.repo.deleteFamily('F2');
      expect(fixture.repo.getFact('E1')).toMatchObject({
        eventFamilyId: undefined,
        adoptedBy: undefined,
        adoptionPhrase: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the intended adopter when converting a birth fact reorders the family', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson({
        id: 'A',
        names: [],
        sex: 'U',
        facts: [{ id: 'FA', personId: 'A', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
      });
      fixture.repo.insertPerson({
        id: 'B',
        names: [],
        sex: 'U',
        facts: [{ id: 'FB', personId: 'B', type: 'BIRT', date: { kind: 'exact', component: { year: 1910 } } }],
      });
      fixture.repo.insertFamily({ id: 'F', partners: ['A', 'B'], children: [] });
      expect(fixture.repo.getFamily('F')?.partners).toEqual(['A', 'B']);
      const before = fixture.repo.getFact('FA')!;
      const after = { ...before, type: 'ADOP' as const, eventFamilyId: 'F', adoptedBy: 'WIFE' as const };
      updateFactOp(before, after).apply(ctx);
      expect(fixture.repo.getFamily('F')?.partners).toEqual(['B', 'A']);
      expect(fixture.repo.getFact('FA')).toMatchObject({ type: 'ADOP', eventFamilyId: 'F', adoptedBy: 'HUSB' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the intended adopter on redo after a concurrent partner-order change', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson({
        id: 'A',
        names: [],
        sex: 'U',
        facts: [{ id: 'FA', personId: 'A', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
      });
      fixture.repo.insertPerson({
        id: 'B',
        names: [],
        sex: 'U',
        facts: [{ id: 'FB', personId: 'B', type: 'BIRT', date: { kind: 'exact', component: { year: 1910 } } }],
      });
      fixture.repo.insertFamily({ id: 'F', partners: ['A', 'B'], children: [] });
      const before = fixture.repo.getFact('FA')!;
      const after = { ...before, type: 'ADOP' as const, eventFamilyId: 'F', adoptedBy: 'WIFE' as const };
      const op = updateFactOp(before, after);
      op.apply(ctx);
      expect(fixture.repo.getFact('FA')?.adoptedBy).toBe('HUSB');
      op.inverse(ctx);

      const bFact = fixture.repo.getFact('FB')!;
      fixture.repo.updateFact({ ...bFact, date: { kind: 'exact', component: { year: 1890 } } });
      op.apply(ctx);
      expect(fixture.repo.getFamily('F')?.partners).toEqual(['B', 'A']);
      expect(fixture.repo.getFact('FA')).toMatchObject({ type: 'ADOP', eventFamilyId: 'F', adoptedBy: 'HUSB' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('moves a fact from a person to a family and back on undo', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      fixture.repo.insertFamily({ id: 'F1', partners: ['P1'], children: [] });
      const fact: FactRecord = { id: 'E1', personId: 'P1', type: 'MARR' };
      addFactOp(fact).apply(ctx);

      const moved = { ...fact, personId: undefined, familyId: 'F1' };
      const op = updateFactOp(fact, moved);
      op.apply(ctx);
      expect(fixture.repo.listFactsForPerson('P1')).toEqual([]);
      expect(fixture.repo.listFactsForFamily('F1')).toHaveLength(1);

      op.inverse(ctx);
      expect(fixture.repo.listFactsForPerson('P1')).toHaveLength(1);
      expect(fixture.repo.listFactsForFamily('F1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('media ops', () => {
  it('attaches media to a person and undoes it', () => {
    const fixture = makeRepo();
    try {
      const ctx = { repo: fixture.repo };
      const media = { id: 'M1', path: 'media/photo.jpg', title: 'Portrait', targetType: 'person', targetId: 'P1' };
      const add = addMediaOp(media);
      add.apply(ctx);
      expect(fixture.repo.listMediaFor('person', 'P1').map(flatMedia)).toEqual([media]);

      const del = deleteMediaOp(media);
      del.apply(ctx);
      expect(fixture.repo.listMediaFor('person', 'P1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
