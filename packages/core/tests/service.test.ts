import { describe, expect, it } from 'vitest';
import { OpQueue } from '@doru/store';
import { FamilyPartnerLimitError, TreeService } from '../src/service/tree';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { cleanupRepo, makeRepo } from './helpers';

const person = (id: string, sex: NewRecord<PersonRecord>['sex'] = 'U'): NewRecord<PersonRecord> => ({
  id,
  names: [],
  sex,
  facts: [],
});

function makeService() {
  const fixture = makeRepo();
  const service = new TreeService(fixture.repo, new OpQueue());
  return { fixture, service };
}

describe('TreeService', () => {
  it('adds a relative as a child of the anchor’s existing family', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });

      const state = service.addRelative('child', 'P1', person('K1'));
      expect(state.canUndo).toBe(true);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['K1']);

      const undone = service.undo();
      expect(undone.canUndo).toBe(true);
      expect(fixture.repo.getPerson('K1')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')?.children).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds a spouse creating a new family when the anchor has none', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));

      service.addRelative('spouse', 'P1', person('S1', 'F'));
      const families = service.listFamilies();
      expect(families).toHaveLength(1);
      expect(families[0]?.partners).toEqual(['P1', 'S1']);

      service.undo();
      expect(service.listFamilies()).toEqual([]);
      expect(service.getPerson('S1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds a parent with the anchor as the child of a new family', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('K1'));

      service.addRelative('parent', 'K1', person('F1', 'M'));
      const families = service.listFamilies();
      expect(families).toHaveLength(1);
      expect(families[0]?.partners).toEqual(['F1']);
      expect(families[0]?.children).toEqual(['K1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a new parent family whose target child is not the anchor', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('K1'));
      service.addPerson(person('K2'));

      expect(() =>
        service.addRelative('parent', 'K1', person('P1'), { kind: 'new-parent-family', childId: 'K2' }),
      ).toThrow(/does not match the anchor/);
      expect(service.getPerson('P1')).toBeUndefined();
      expect(service.listFamilies()).toEqual([]);

      service.addRelative('parent', 'K1', person('P1'));
      const families = service.listFamilies();
      expect(families).toHaveLength(1);
      expect(families[0]?.partners).toEqual(['P1']);
      expect(families[0]?.children).toEqual(['K1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds a spouse as a new union instead of a third partner', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('P2', 'F'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });

      service.addRelative('spouse', 'P1', person('P3', 'F'));
      const families = service.listFamilies();
      expect(families).toHaveLength(2);
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
      const union = families.find((family) => family.id !== 'F1');
      expect(union?.partners).toEqual(['P1', 'P3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds a second parent to the existing single-parent family', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('K1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['K1'] });

      service.addRelative('parent', 'K1', person('P2', 'F'));
      expect(service.listFamilies()).toHaveLength(1);
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['K1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('prefers the single-parent family over a parentless one for a new parent', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('K1'));
      service.addPerson(person('P1', 'M'));
      service.addFamily({ id: 'F0', partners: [], children: ['K1'] });
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['K1'] });

      service.addRelative('parent', 'K1', person('P2', 'F'));
      expect(service.listFamilies()).toHaveLength(2);
      expect(fixture.repo.getFamily('F0')?.partners).toEqual([]);
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['K1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds a sibling to the parent family', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('P2', 'F'));
      service.addPerson(person('K1'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['K1'] });

      service.addRelative('sibling', 'K1', person('S1'));
      expect(service.listFamilies()).toHaveLength(1);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['K1', 'S1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('redoes an added relative when the family did not change', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: [], children: ['C'] });
      service.addRelative('sibling', 'C', person('S'));
      service.undo();

      const redone = service.redo();
      expect(redone.redoBlocked).toBeUndefined();
      expect(fixture.repo.getPerson('S')).toBeDefined();
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['C', 'S']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses to redo an added relative after another writer extended the family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('C'));
      service.addPerson(person('T'));
      service.addFamily({ id: 'F1', partners: [], children: ['C'] });
      service.addRelative('sibling', 'C', person('S'));
      service.undo();

      const family = repo.getFamily('F1')!;
      repo.updateFamily({
        ...family,
        children: [...family.children, 'T'],
        childLinks: [...(family.childLinks ?? []), { id: 'FC-T', childId: 'T' }],
      });

      const refused = service.redo();
      expect(refused.redoBlocked).toBe(true);
      expect(refused.canRedo).toBe(false);
      expect(repo.getPerson('S')).toBeUndefined();
      const current = repo.getFamily('F1')!;
      expect(current.children).toEqual(['C', 'T']);
      expect(current.childLinks?.map((link) => link.childId)).toEqual(['C', 'T']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('creates a parentless family for a sibling when the anchor has no parents', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('K1'));
      service.addRelative('sibling', 'K1', person('S1'));
      const families = service.listFamilies();
      expect(families).toHaveLength(1);
      expect(families[0]?.partners).toEqual([]);
      expect(families[0]?.children).toEqual(['K1', 'S1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses a third partner when a full family is explicitly selected', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('P2', 'F'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });

      expect(() => service.addRelative('spouse', 'P1', person('P3'), { kind: 'family', familyId: 'F1' })).toThrow(
        FamilyPartnerLimitError,
      );
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses to create a family with more than two partners', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      expect(() => service.addFamily({ id: 'F1', partners: ['P1', 'P2', 'P3'], children: [] })).toThrow(
        FamilyPartnerLimitError,
      );
      expect(service.listFamilies()).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows metadata edits and partner removal on a legacy over-limit family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      for (const id of ['P1', 'P2', 'P3', 'P4']) {
        service.addPerson(person(id));
      }
      repo.insertFamily({ id: 'F1', partners: ['P1', 'P2', 'P3'], children: [] });

      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partnerLinks: before.partners.map((personId, index) => ({
          id: `L${index}`,
          personId,
        })),
      });
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2', 'P3']);

      const overLimit = repo.getFamily('F1')!;
      expect(() => service.updateFamily(overLimit, { ...overLimit, partners: ['P1', 'P2', 'P3', 'P4'] })).toThrow(
        FamilyPartnerLimitError,
      );

      const current = repo.getFamily('F1')!;
      service.updateFamily(current, { ...current, partners: ['P1', 'P2'] });
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);

      const reduced = repo.getFamily('F1')!;
      expect(() => service.updateFamily(reduced, { ...reduced, partners: ['P1', 'P2', 'P4'] })).toThrow(
        FamilyPartnerLimitError,
      );
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects swapping in a new partner on a legacy over-limit family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      for (const id of ['P1', 'P2', 'P3', 'P4']) {
        service.addPerson(person(id));
      }
      repo.insertFamily({ id: 'F1', partners: ['P1', 'P2', 'P3'], children: [] });

      const before = repo.getFamily('F1')!;
      expect(() => service.updateFamily(before, { ...before, partners: ['P1', 'P4'] })).toThrow(
        FamilyPartnerLimitError,
      );
      const stored = repo.getFamily('F1')!;
      expect(stored.partners).toEqual(['P1', 'P2', 'P3']);
      expect(stored.partnerLinks?.map((link) => link.personId)).toEqual(['P1', 'P2', 'P3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps ordinary partner additions valid on a within-limit family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      for (const id of ['P1', 'P2']) {
        service.addPerson(person(id));
      }
      repo.insertFamily({ id: 'F1', partners: ['P1'], children: [] });

      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, partners: ['P1', 'P2'] });
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the explicitly selected family for a child', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('P2', 'F'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1', 'P2'], children: [] });

      service.addRelative('child', 'P1', person('K1'), { kind: 'family', familyId: 'F2' });
      expect(fixture.repo.getFamily('F1')?.children).toEqual([]);
      expect(fixture.repo.getFamily('F2')?.children).toEqual(['K1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes a person and a family left with one member, restorable in one undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', 'M'));
      service.addPerson(person('P2', 'F'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });

      service.deletePerson(person('P1', 'M'));
      expect(service.getPerson('P1')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')).toBeUndefined();

      service.undo();
      expect(service.getPerson('P1')).toBeDefined();
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
      service.redo();
      expect(service.getPerson('P1')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes the family when the last parent is removed and keeps it with two members', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('S'));
      service.addPerson(person('M', 'F'));
      service.addPerson(person('P', 'M'));
      service.addFamily({ id: 'F1', partners: ['M', 'P'], children: ['S'] });

      service.deletePerson(person('M', 'F'));
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P']);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['S']);

      service.deletePerson(person('P', 'M'));
      expect(fixture.repo.getFamily('F1')).toBeUndefined();

      service.undo();
      expect(service.getPerson('P')).toBeDefined();
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['P']);
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['S']);
      service.undo();
      expect(service.getPerson('M')).toBeDefined();
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(expect.arrayContaining(['M', 'P']));
      expect(fixture.repo.getFamily('F1')?.children).toEqual(['S']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('counts notes, citations and media per person', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addNote({ id: 'N1', text: 'note', targetType: 'person', targetId: 'P1' });
      service.addSource({ id: 'S1', title: 'Source' }, 'person', 'P1');
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/a.pdf', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M3', path: '../external/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M4', path: 'https://example.com/photo.jpg', targetType: 'person', targetId: 'P1' });

      expect(service.personCounts(['P1', 'P2'])).toEqual({
        P1: { notes: 1, sources: 1, media: 3 },
        P2: { notes: 0, sources: 0, media: 0 },
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('detachCitation of an unknown citation leaves the history alone', () => {
    const { fixture, service } = makeService();
    try {
      const state = service.detachCitation('missing');
      expect(state).toEqual({ canUndo: false, canRedo: false });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
