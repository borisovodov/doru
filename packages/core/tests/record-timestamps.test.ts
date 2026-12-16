import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpQueue } from '@doru/store';
import { TreeService } from '../src/service/tree';
import type {
  AddressRecord,
  FactRecord,
  FamilyRecord,
  MediaRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  NewRecord,
} from '@doru/domain';
import { cleanupRepo, makeRepo } from './helpers';

const FIRST = new Date('2026-01-01T00:00:00Z').getTime();
const SECOND = new Date('2026-01-02T00:00:00Z').getTime();
const THIRD = new Date('2026-01-03T00:00:00Z').getTime();
const FOURTH = new Date('2026-01-04T00:00:00Z').getTime();

const person = (id: string, overrides: Partial<PersonRecord> = {}): NewRecord<PersonRecord> => ({
  id,
  sex: 'U',
  names: [],
  facts: [],
  ...overrides,
});

const family = (id: string, overrides: Partial<FamilyRecord> = {}): NewRecord<FamilyRecord> => ({
  id,
  partners: ['P1'],
  children: [],
  ...overrides,
});

const source = (id: string, overrides: Partial<SourceRecord> = {}): NewRecord<SourceRecord> => ({
  id,
  title: 'Source',
  ...overrides,
});

const media = (id: string, overrides: Partial<MediaRecord> = {}): NewRecord<MediaRecord> => ({
  id,
  path: 'media/photo.jpg',
  ...overrides,
});

const place = (id: string, overrides: Partial<PlaceRecord> = {}): NewRecord<PlaceRecord> => ({
  id,
  place: 'Moscow',
  ...overrides,
});

const repository = (id: string): NewRecord<RepositoryRecord> => ({ id, name: 'Archive' });

const address = (id: string): NewRecord<AddressRecord> => ({
  id,
  address: '12 Archive Lane',
});

function makeService() {
  const fixture = makeRepo();
  const service = new TreeService(fixture.repo, new OpQueue());
  return { fixture, service };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('record timestamps', () => {
  it('stamps every top-level record on create and preserves creation on edit', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addFamily(family('F1'));
      service.addSource(source('S1'));
      service.addMedia(media('M1'));
      service.addPlace(place('PL1'));
      service.addRepository(repository('R1'));
      service.addAddress(address('A1'));

      for (const record of [
        service.getPerson('P1'),
        fixture.repo.getFamily('F1'),
        fixture.repo.getSource('S1'),
        service.getMedia('M1'),
        service.getPlace('PL1'),
        fixture.repo.getRepository('R1'),
        service.getAddress('A1'),
      ]) {
        expect(record).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      }

      vi.setSystemTime(SECOND);
      service.updatePerson(service.getPerson('P1')!, { ...service.getPerson('P1')!, sex: 'M' });
      const currentFamily = fixture.repo.getFamily('F1')!;
      service.updateFamily(currentFamily, {
        ...currentFamily,
        partnerLinks: [{ id: 'L1', personId: 'P1' }],
      });
      service.updateSource(fixture.repo.getSource('S1')!, { ...fixture.repo.getSource('S1')!, title: 'Edited' });
      service.updateMedia(service.getMedia('M1')!, { ...service.getMedia('M1')!, title: 'Edited' });
      service.updatePlace(service.getPlace('PL1')!, {
        ...service.getPlace('PL1')!,
        place: 'Tver',
      });
      service.updateRepository(fixture.repo.getRepository('R1')!, {
        ...fixture.repo.getRepository('R1')!,
        name: 'Edited',
      });
      service.updateAddress(service.getAddress('A1')!, { ...service.getAddress('A1')!, city: 'Tver' });

      for (const record of [
        service.getPerson('P1'),
        fixture.repo.getFamily('F1'),
        fixture.repo.getSource('S1'),
        service.getMedia('M1'),
        service.getPlace('PL1'),
        fixture.repo.getRepository('R1'),
        service.getAddress('A1'),
      ]) {
        expect(record).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not stamp a source update that changes no content', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addSource(source('S1'));
      vi.setSystemTime(SECOND);
      const stored = fixture.repo.getSource('S1')!;
      service.updateSource(stored, { ...stored });
      expect(fixture.repo.getSource('S1')).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('moves the owner edit instant with add, update and delete of a fact, including undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      vi.setSystemTime(SECOND);
      const fact: FactRecord = { id: 'FACT1', personId: 'P1', type: 'BIRT', value: 'first' };
      service.addFact(fact);
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      service.undo();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      service.redo();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      vi.setSystemTime(THIRD);
      const stored = fixture.repo.getFact('FACT1')!;
      service.updateFact(stored, { ...stored, value: 'second' });
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: THIRD });
      service.undo();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      vi.setSystemTime(FOURTH);
      service.deleteFact(fixture.repo.getFact('FACT1')!);
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: FOURTH });
      expect(fixture.repo.getFact('FACT1')).toBeUndefined();
      service.undo();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });
      expect(fixture.repo.getFact('FACT1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not stamp a person when only the name array order differs', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('P1', {
          names: [
            { id: 'N1', givenName: 'Anna' },
            { id: 'N2', givenName: 'Maria' },
          ],
        }),
      );
      const stored = service.getPerson('P1')!;
      const updatedAt = stored.updatedAt;

      vi.setSystemTime(THIRD);
      service.updatePerson(stored, { ...stored, names: [...stored.names].reverse() });

      const after = service.getPerson('P1')!;
      expect(after.updatedAt).toBe(updatedAt);
      expect(after.names.map((name) => name.id)).toEqual(['N1', 'N2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not stamp an unchanged fact and keeps a newer owner stamp on undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      vi.setSystemTime(SECOND);
      service.addFact({ id: 'FACT1', personId: 'P1', type: 'BIRT', value: 'first' });

      vi.setSystemTime(THIRD);
      const stored = fixture.repo.getFact('FACT1')!;
      service.updateFact(stored, stored);
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      fixture.repo.setPersonUpdatedAt('P1', FOURTH);
      service.undo();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: FOURTH });
      expect(fixture.repo.getFact('FACT1')).toBeUndefined();

      const redo = service.redo();
      expect(redo.redoBlocked).toBe(true);
      expect(fixture.repo.getFact('FACT1')).toBeUndefined();
      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: FOURTH });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stamps the stored fact owner when the caller carries a stale before record', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('B'));
      service.addPerson(person('C'));
      vi.setSystemTime(SECOND);
      service.addFact({ id: 'FACT1', personId: 'B', type: 'BIRT', value: 'first' });

      vi.setSystemTime(THIRD);
      const stored = fixture.repo.getFact('FACT1')!;
      service.updateFact({ ...stored, personId: 'A' }, { ...stored, personId: 'C' });

      expect(fixture.repo.getPerson('A')?.updatedAt).toBe(FIRST);
      expect(fixture.repo.getPerson('B')?.updatedAt).toBe(THIRD);
      expect(fixture.repo.getPerson('C')?.updatedAt).toBe(THIRD);
      expect(fixture.repo.getFact('FACT1')?.personId).toBe('C');

      service.undo();
      expect(fixture.repo.getFact('FACT1')?.personId).toBe('B');
      expect(fixture.repo.getPerson('B')?.updatedAt).toBe(SECOND);
      expect(fixture.repo.getPerson('C')?.updatedAt).toBe(FIRST);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not move the host edit instant for notes, citations, media or task links', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addSource(source('S1'));
      service.addMedia(media('M1'));
      service.addTask({
        id: 'T1',
        text: 'Task',
        targets: [],
        priority: 'medium',
        status: 'open',
      });

      vi.setSystemTime(SECOND);
      service.addNote({
        id: 'N1',
        text: 'Note',
        targetType: 'person',
        targetId: 'P1',
      });
      service.attachSource('S1', 'person', 'P1');
      service.attachMedia({ id: 'ML1', mediaId: 'M1', targetType: 'person', targetId: 'P1' });
      service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' });

      expect(service.getPerson('P1')).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stamps family membership changes and restores the previous instant on undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addRelative('spouse', 'P1', person('P3'));
      const created = service.listFamilies()[0]!;
      expect(created).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });

      vi.setSystemTime(SECOND);
      service.addRelative('child', 'P1', person('P4'));
      expect(fixture.repo.getFamily(created.id)).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });
      service.undo();
      expect(fixture.repo.getFamily(created.id)).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      expect(service.getPerson('P4')).toBeUndefined();

      vi.setSystemTime(THIRD);
      service.deletePerson(service.getPerson('P3')!);
      expect(fixture.repo.getFamily(created.id)).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      service.undo();
      expect(fixture.repo.getFamily(created.id)).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      expect(service.getPerson('P3')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a later edit instant when family undo keeps an intervening member', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      for (const id of ['P1', 'P2', 'P3', 'P4']) {
        service.addPerson(person(id));
      }
      service.addFamily(
        family('F1', {
          partners: ['P1'],
          children: ['P2', 'P3'],
          partnerLinks: [{ id: 'PL1', personId: 'P1' }],
          childLinks: [
            { id: 'CL2', childId: 'P2', parent1Relation: 'birth', parent2Relation: 'birth' },
            { id: 'CL3', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'birth' },
          ],
        }),
      );
      vi.setSystemTime(SECOND);
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'P3', linkId: 'CL3' }] });
      vi.setSystemTime(THIRD);
      const other = new TreeService(fixture.repo, new OpQueue());
      other.linkRelative('child', 'P1', 'P4');
      expect(fixture.repo.getFamily('F1')?.updatedAt).toBe(THIRD);

      service.undo();
      const restored = fixture.repo.getFamily('F1')!;
      expect(restored.children).toEqual(expect.arrayContaining(['P2', 'P3', 'P4']));
      expect(restored.updatedAt).toBe(THIRD);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stamps citations on create and edit, and restores timestamps on undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addSource(source('S1'), 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');
      expect(citation).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });

      vi.setSystemTime(SECOND);
      service.updateCitation(citation!, { ...citation!, page: 'p. 2' });
      expect(fixture.repo.getCitation(citation!.id)).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      vi.setSystemTime(THIRD);
      const stored = fixture.repo.getCitation(citation!.id)!;
      service.updateCitation(stored, stored);
      expect(fixture.repo.getCitation(citation!.id)).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      service.undo();
      expect(fixture.repo.getCitation(citation!.id)).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
      service.redo();
      expect(fixture.repo.getCitation(citation!.id)).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stamps media links on create and edit, and preserves them through detach undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addMedia(media('M1', { targetType: 'person', targetId: 'P1' }));
      const [link] = fixture.repo.getMedia('M1')!.links!;
      expect(link).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });

      vi.setSystemTime(SECOND);
      service.updateMediaLink(link!, { ...link!, crop: { top: 1 } });
      expect(fixture.repo.getMedia('M1')!.links![0]).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      vi.setSystemTime(THIRD);
      const stored = fixture.repo.getMedia('M1')!.links![0]!;
      service.updateMediaLink(stored, stored);
      expect(fixture.repo.getMedia('M1')!.links![0]).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });

      service.detachMedia(stored);
      expect(fixture.repo.getMedia('M1')!.links).toEqual([]);
      service.undo();
      expect(fixture.repo.getMedia('M1')!.links![0]).toMatchObject({ createdAt: FIRST, updatedAt: SECOND });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not stamp a media link when primary false is already its state', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addMedia(media('M1', { targetType: 'person', targetId: 'P1' }));
      service.addMedia(media('M2', { targetType: 'person', targetId: 'P1' }));
      const second = fixture.repo.getMedia('M2')!.links![0]!;
      expect(second.primary).toBeUndefined();

      vi.setSystemTime(SECOND);
      service.updateMediaLink(second, { ...second, primary: false });
      expect(fixture.repo.getMedia('M2')!.links![0]).toMatchObject({ createdAt: FIRST, updatedAt: FIRST });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a newer media-link timestamp when undoing an earlier edit', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addMedia(media('M1', { targetType: 'person', targetId: 'P1' }));
      const link = fixture.repo.getMedia('M1')!.links![0]!;

      vi.setSystemTime(SECOND);
      service.updateMediaLink(link, { ...link, crop: { top: 1 } });
      const edited = fixture.repo.getMedia('M1')!.links![0]!;

      vi.setSystemTime(THIRD);
      fixture.repo.updateMediaLinkRow({ ...edited, updatedAt: THIRD });
      service.undo();
      expect(fixture.repo.getMedia('M1')!.links![0]).toMatchObject({ updatedAt: THIRD });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a newer citation timestamp when undoing an earlier edit', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addSource(source('S1'), 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');

      vi.setSystemTime(SECOND);
      service.updateCitation(citation!, { ...citation!, page: 'p. 2' });
      const edited = fixture.repo.getCitation(citation!.id)!;

      vi.setSystemTime(THIRD);
      fixture.repo.updateCitation({ ...edited, updatedAt: THIRD });
      service.undo();
      expect(fixture.repo.getCitation(citation!.id)).toMatchObject({ updatedAt: THIRD });
      expect(fixture.repo.getCitation(citation!.id)?.page).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a newer media-link timestamp when undoing a move', () => {
    vi.useFakeTimers();
    vi.setSystemTime(FIRST);
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addMedia(media('M1', { targetType: 'person', targetId: 'P1' }));
      const link = fixture.repo.getMedia('M1')!.links![0]!;

      vi.setSystemTime(SECOND);
      service.updateMediaLink(link, { ...link, targetType: 'person', targetId: 'P2' });
      const moved = fixture.repo.getMedia('M1')!.links![0]!;

      vi.setSystemTime(THIRD);
      fixture.repo.updateMediaLinkRow({ ...moved, updatedAt: THIRD });
      service.undo();
      expect(fixture.repo.getMedia('M1')!.links![0]).toMatchObject({
        targetType: 'person',
        targetId: 'P1',
        updatedAt: THIRD,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
