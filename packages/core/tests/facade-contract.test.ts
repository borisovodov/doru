import { describe, expect, it, vi } from 'vitest';
import { GenealogyError, type NewRecord, type PersonRecord } from '@doru/domain';
import { createGenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function setup() {
  const fixture = makeRepo();
  const service = createGenealogyService(fixture.store);
  return { fixture, service };
}

function expectError(fn: () => unknown, code: GenealogyError['code'], field?: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(GenealogyError);
    const genealogyError = error as GenealogyError;
    expect(genealogyError.code).toBe(code);
    if (field !== undefined) {
      expect(genealogyError.field).toBe(field);
    }
    return;
  }
  throw new Error(`Expected GenealogyError ${code}`);
}

const ivan: NewRecord<PersonRecord> = {
  id: 'P1',
  sex: 'M',
  names: [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }],
  facts: [],
};

describe('genealogy facade contract: persons', () => {
  it('validates required sex, sex values, name types, ids and drops empty name rows', () => {
    const { fixture, service } = setup();
    try {
      expectError(() => service.addPerson({ ...ivan, id: 'P0', sex: undefined as never }), 'required', 'sex');
      expectError(() => service.addPerson({ ...ivan, id: 'P0', sex: 'male' as never }), 'invalid', 'sex');
      expectError(
        () =>
          service.addPerson({
            ...ivan,
            id: 'P0',
            names: [{ id: 'N1', type: 'custom', givenName: 'Ivan' }],
          }),
        'invalid',
      );
      expectError(() => service.addPerson({ ...ivan, id: 'P0', names: [{ id: '', givenName: 'Ivan' }] }), 'required');
      expectError(
        () =>
          service.addPerson({
            ...ivan,
            id: 'P0',
            names: [
              { id: 'N1', givenName: 'A' },
              { id: 'N1', givenName: 'B' },
            ],
          }),
        'duplicate',
      );

      service.addPerson({
        id: 'P2',
        sex: 'U',
        names: [
          { id: 'N2', givenName: '  Anna  ', surname: '   ', nickname: '  Anya ' },
          { id: 'N3', givenName: '   ', nickname: '' },
        ],
        facts: [],
      });
      expect(service.getPerson('P2')).toMatchObject({
        names: [{ id: 'N2', givenName: 'Anna', nickname: 'Anya' }],
      });
      // A person without names is valid in every path.
      service.addPerson({ id: 'P3', sex: 'U', names: [], facts: [] });
      expect(service.getPerson('P3')?.names).toEqual([]);
      expect(service.undo().canUndo).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('maps duplicate record ids to duplicate and validates full person updates', () => {
    const { fixture, service } = setup();
    try {
      service.addPerson(ivan);
      expectError(() => service.addPerson(ivan), 'duplicate');
      expectError(
        () =>
          service.updatePerson(ivan, {
            ...ivan,
            sex: 'F',
            facts: [
              {
                id: 'F1',
                personId: 'P1',
                type: 'BIRT',
                date: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } },
              },
            ],
          }),
        'invalid-date',
      );
      service.patchPerson('P1', { sex: 'F' });
      expect(service.getPerson('P1')?.sex).toBe('F');
      expectError(() => service.patchPerson('missing', { sex: 'F' }), 'not-found');
      expectError(() => service.patchPerson('P1', {}), 'invalid');
      service.patchPerson('P1', { removeNameIds: ['N1'] });
      expect(service.getPerson('P1')?.names).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: places and coordinates', () => {
  it('enforces text and coordinate rules on add and update', () => {
    const { fixture, service } = setup();
    try {
      expectError(() => service.addPlace({ id: 'PL0', place: '   ' }), 'required');
      expectError(() => service.addPlace({ id: 'PL0', place: 'Tula', latitude: 54, longitude: undefined }), 'invalid');
      expectError(
        () => service.addPlace({ id: 'PL0', place: 'Tula', latitude: 91, longitude: 0 }),
        'invalid',
        'latitude',
      );
      expectError(
        () => service.addPlace({ id: 'PL0', place: 'Tula', latitude: 0, longitude: 180.1 }),
        'invalid',
        'longitude',
      );
      expectError(() => service.addPlace({ id: 'PL0', place: 'Tula', latitude: Number.NaN, longitude: 0 }), 'invalid');
      service.addPlace({ id: 'PL1', place: '  Tula  ', municipality: ' ', country: ' Russia ' });
      expect(service.getPlace('PL1')).toMatchObject({ place: 'Tula', country: 'Russia' });
      service.addPlace({ id: 'PL2', place: '', country: 'Russia' });
      expect(service.getPlace('PL2')).toMatchObject({ place: '', country: 'Russia' });
      service.addPlace({ id: 'PL3', place: 'Moscow', latitude: 55.7558, longitude: 37.6173 });
      const stored = service.getPlace('PL3')!;
      service.updatePlace(stored, { ...stored, place: '  Moscow city  ' });
      expect(service.getPlace('PL3')).toMatchObject({
        place: 'Moscow city',
        latitude: 55.7558,
        longitude: 37.6173,
      });
      // Clearing both coordinates is valid; a partial pair is not.
      service.updatePlace(service.getPlace('PL3')!, { id: 'PL3', place: 'Moscow city' });
      expect(service.getPlace('PL3')).toMatchObject({ place: 'Moscow city' });
      expect(service.getPlace('PL3')).not.toHaveProperty('latitude');
      expectError(
        () => service.updatePlace(service.getPlace('PL3')!, { id: 'PL3', place: 'Moscow', latitude: 10 }),
        'invalid',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: families', () => {
  it('validates membership, partner limit, relations, cycles and stale links', () => {
    const { fixture, service } = setup();
    try {
      service.addPerson({ id: 'A', sex: 'M', names: [], facts: [] });
      service.addPerson({ id: 'B', sex: 'F', names: [], facts: [] });
      service.addPerson({ id: 'C', sex: 'U', names: [], facts: [] });
      service.addPerson({ id: 'D', sex: 'U', names: [], facts: [] });

      expectError(() => service.addFamily({ id: 'F0', partners: ['A', 'A'], children: [] }), 'duplicate');
      expectError(() => service.addFamily({ id: 'F0', partners: ['A', 'B', 'C'], children: [] }), 'partner-limit');
      expectError(() => service.addFamily({ id: 'F0', partners: ['missing'], children: [] }), 'not-found');
      expectError(
        () =>
          service.addFamily({
            id: 'F0',
            partners: ['A'],
            children: ['C'],
            childLinks: [{ id: 'CL', childId: 'C', parent1Relation: 'adoptive' }],
          }),
        'invalid',
      );

      service.addFamily({ id: 'F1', partners: ['A'], children: ['C'] });
      const before = service.getFamily('F1')!;
      expectError(() => service.updateFamily(before, { ...before, children: ['C', 'missing'] }), 'not-found');
      service.addFamily({ id: 'F2', partners: ['B'], children: ['D'] });
      expectError(() => service.updateFamily(before, { ...before, partners: ['C'], children: ['C'] }), 'cycle');
      const link = before.childLinks![0]!;
      expectError(
        () => service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'stale' }] }),
        'stale',
      );
      expectError(
        () =>
          service.updateFamilyMembers('F1', {
            removeChildren: [{ childId: 'C', linkId: link.id }],
            removePartners: [{ personId: 'A', linkId: before.partnerLinks![0]!.id }],
          }),
        'invalid',
      );
      service.updateFamilyMembers('F1', {
        childRelations: [{ childId: 'C', parentId: 'A', relation: null }],
      });
      expect(service.getFamily('F1')?.childLinks?.[0]?.parent1Relation).toBeUndefined();
      service.updateFamilyMembers('F1', {
        childRelations: [{ childId: 'C', parentId: 'A', relation: 'adopted' }],
      });
      expect(service.getFamily('F1')?.childLinks?.[0]?.parent1Relation).toBe('adopted');
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: facts, sources and attachments', () => {
  it('validates fact references, dates, adoption metadata and place links', () => {
    const { fixture, service } = setup();
    try {
      service.addPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      expectError(() => service.addFact({ id: 'F0', personId: 'missing', type: 'BIRT' }), 'not-found');
      expectError(() => service.addFact({ id: 'F0', personId: 'P1', type: 'BIRT', placeId: 'missing' }), 'not-found');
      expectError(
        () =>
          service.addFact({
            id: 'F0',
            personId: 'P1',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } },
          }),
        'invalid-date',
      );
      expectError(
        () => service.addFact({ id: 'F0', personId: 'P1', type: 'ADOP', eventFamilyId: 'missing' }),
        'not-found',
      );
      service.addFact({ id: 'F1', personId: 'P1', type: 'OCCU', value: '  teacher  ' });
      expect(service.getFact('F1')).toMatchObject({ value: 'teacher' });
      expectError(() => service.setFactPlace('F1', 'missing'), 'not-found');
      expectError(
        () =>
          service.patchFact('F1', {
            eventFamilyId: 'missing',
          }),
        'not-found',
      );
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1' });
      service.patchFact('ADOP', { adoptedByPersonIds: ['P1'] });
      expect(service.getFact('ADOP')?.adoptedBy).toBe('HUSB');
      const adoption = service.getFact('ADOP')!;
      expectError(
        () =>
          service.updateFact(
            adoption,
            { ...adoption, eventFamilyId: 'F2' },
            { eventFamilyId: 'F1', adopterIds: ['P1'] },
          ),
        'stale',
      );
      expectError(() => service.patchFact('missing', { value: 'x' }), 'not-found');
      expectError(() => service.deleteFactById('missing'), 'not-found');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('validates sources, repositories, addresses, citations, notes, contacts and tasks', () => {
    const { fixture, service } = setup();
    try {
      service.addPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      expectError(() => service.addRepository({ id: 'R0', name: '  ' }), 'required');
      expectError(() => service.addRepository({ id: 'R0', name: 'Archive', addressId: 'missing' }), 'not-found');
      service.addRepository({ id: 'R1', name: ' State Archive ' });
      expect(service.getRepository('R1')?.name).toBe('State Archive');

      expectError(() => service.addAddress({ id: 'A0', city: '  ' }), 'required');
      service.addAddress({ id: 'A1', address: ' 1 Main\r\nStreet ', city: ' Tula ' });
      expect(service.getAddress('A1')).toMatchObject({ address: '1 Main\nStreet', city: 'Tula' });

      expectError(() => service.addSource({ id: 'S0', title: 'Book', repositoryId: 'missing' }), 'not-found');
      expectError(
        () =>
          service.addSource({
            id: 'S0',
            title: 'Book',
            publicationDate: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } },
          }),
        'invalid-date',
      );
      service.addSource({ id: 'S1', title: '  Parish register  ', publication: ' A\r\nB ', repositoryId: 'R1' });
      expect(service.getSource('S1')).toMatchObject({ title: 'Parish register', publication: 'A\nB' });
      const source = service.getSource('S1')!;
      expectError(() => service.updateSource(source, { ...source, repositoryId: 'missing' }), 'not-found');

      expectError(() => service.addSource({ id: 'S2' }, 'person', 'missing'), 'not-found');
      expectError(() => service.addSource({ id: 'S2' }, 'task', 'missing'), 'target-not-allowed');
      expectError(() => service.addSource({ id: 'S2' }, 'person', 'P1', { quality: 4 as never }), 'invalid');
      service.addSource({ id: 'S2', title: ' Book ', repositoryId: 'R1' }, 'person', 'P1', {
        page: '  p. 5 ',
        text: '  extract  ',
        quality: 2,
      });
      const citation = service.listCitationRecordsFor('person', 'P1')[0]!;
      expect(citation).toMatchObject({ page: 'p. 5', text: 'extract', quality: 2 });
      expectError(() => service.updateCitation(citation, { ...citation, sourceId: 'missing' }), 'not-found');
      expectError(
        () => service.updateCitation(citation, { ...citation, targetType: 'task', targetId: 'missing' }),
        'target-not-allowed',
      );

      expectError(() => service.addNote({ id: 'N0', text: '  ', targetType: 'person', targetId: 'P1' }), 'required');
      expectError(
        () => service.addNote({ id: 'N0', text: 'x', targetType: 'name', targetId: 'N1' }),
        'target-not-allowed',
      );
      expectError(
        () => service.addNote({ id: 'N0', text: 'x', targetType: 'person', targetId: 'missing' }),
        'not-found',
      );
      service.addNote({ id: 'N1', text: '  line1\r\nline2  ', targetType: 'person', targetId: 'P1' });
      expect(service.listNotesFor('person', 'P1')[0]?.text).toBe('line1\nline2');

      expectError(
        () => service.addContact({ id: 'C0', targetType: 'person', targetId: 'P1', kind: ' ', value: 'x' }),
        'required',
      );
      expectError(
        () => service.addContact({ id: 'C0', targetType: 'address', targetId: 'A1', kind: 'email', value: 'x' }),
        'target-not-allowed',
      );
      service.addContact({ id: 'C1', targetType: 'person', targetId: 'P1', kind: ' email ', value: ' a@b.c ' });
      expect(service.listContactsFor('person', 'P1')[0]).toMatchObject({ kind: 'email', value: 'a@b.c' });

      expectError(() => service.addTask({ id: 'T0', text: '  ', targets: [] }), 'required');
      expectError(() => service.addTask({ id: 'T0', text: 'Task', targets: [], remindAt: 1.5 }), 'invalid');
      expectError(
        () =>
          service.addTask({
            id: 'T0',
            text: 'Task',
            targets: [{ id: 'L0', taskId: 'T0', targetType: 'task', targetId: 'T0' }],
          }),
        'target-not-allowed',
      );
      service.addTask({ id: 'T1', text: ' Task ', targets: [], status: 'weird', priority: 'weird' });
      expect(service.listTasks()[0]).toMatchObject({ text: 'Task', status: 'open', priority: 'medium' });

      // Addresses are exclusive to one fact or repository.
      service.addFact({ id: 'F1', personId: 'P1', type: 'RESI', addressId: 'A1' });
      expectError(() => service.addFact({ id: 'F2', personId: 'P1', type: 'RESI', addressId: 'A1' }), 'address-in-use');
      expectError(() => service.addRepository({ id: 'R2', name: 'Archive', addressId: 'A1' }), 'address-in-use');
      expectError(() => service.addFact({ id: 'F2', personId: 'P1', type: 'RESI', addressId: 'missing' }), 'not-found');
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: media', () => {
  it('validates paths, dates, crops, immutable path on update and targets', () => {
    const { fixture, service } = setup();
    try {
      service.addPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      expectError(() => service.addMedia({ id: 'M0', path: '  ' }), 'required');
      expectError(() => service.addMedia({ id: 'M0', path: '../outside.jpg' }), 'invalid');
      expectError(
        () =>
          service.addMedia({
            id: 'M0',
            path: 'media/a.avif',
            date: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } },
          }),
        'invalid-date',
      );
      expectError(
        () =>
          service.addMedia({
            id: 'M0',
            path: 'media/a.avif',
            links: [{ id: 'L0', mediaId: 'M0', targetType: 'person', targetId: 'P1', crop: { top: -1 } }],
          }),
        'invalid',
      );
      expectError(() => service.addMedia({ id: 'M0', path: 'media/a.avif', targetType: 'person' }), 'invalid');
      expectError(
        () => service.addMedia({ id: 'M0', path: 'media/a.avif', targetType: 'person', targetId: 'missing' }),
        'not-found',
      );
      service.addMedia({
        id: 'M1',
        path: ' media/a.avif ',
        title: '  Portrait  ',
        targetType: 'person',
        targetId: 'P1',
      });
      expect(service.getMedia('M1')).toMatchObject({ title: 'Portrait', path: 'media/a.avif', targetType: 'person' });

      const stored = service.getMedia('M1')!;
      service.updateMedia(stored, { ...stored, title: ' Renamed ', path: 'media/other.avif' });
      expect(service.getMedia('M1')).toMatchObject({ title: 'Renamed', path: 'media/a.avif' });
      service.updateMedia(service.getMedia('M1')!, { ...stored, path: 'https://example.com/x.avif', title: 'Other' });
      expect(service.getMedia('M1')).toMatchObject({ title: 'Other', path: 'media/a.avif' });
      service.updateMedia(service.getMedia('M1')!, { ...stored, path: '../outside.jpg', title: 'Final' });
      expect(service.getMedia('M1')).toMatchObject({ title: 'Final', path: 'media/a.avif' });
      expectError(
        () =>
          service.updateMediaLink(service.listMediaLinksFor('person', 'P1')[0]!.link, {
            ...service.listMediaLinksFor('person', 'P1')[0]!.link,
            crop: { top: -1 },
          }),
        'invalid',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps media links on update and treats an unchanged media update as a no-op', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    const { fixture, service } = setup();
    try {
      service.addPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.avif', targetType: 'person', targetId: 'P1' });
      const stored = service.getMedia('M1')!;
      expect(stored.links).toHaveLength(1);
      expect(stored.links![0]).toMatchObject({ createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000 });

      vi.setSystemTime(1_700_000_100_000);
      service.updateMedia(stored, { ...stored });
      expect(service.getMedia('M1')?.updatedAt).toBe(1_700_000_000_000);
      expect(service.listMediaLinksFor('person', 'P1')[0]?.link).toMatchObject({
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_000_000,
      });

      // A no-op did not add an undo step: undo removes the media creation.
      service.undo();
      expect(service.getMedia('M1')).toBeUndefined();
      service.redo();
      vi.setSystemTime(1_700_000_200_000);
      service.updateMedia(service.getMedia('M1')!, { ...stored, title: ' New title ' });
      expect(service.getMedia('M1')).toMatchObject({
        title: 'New title',
        updatedAt: 1_700_000_200_000,
      });
      expect(service.getMedia('M1')?.links).toHaveLength(1);
    } finally {
      vi.useRealTimers();
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: timestamps and bulk import', () => {
  it('ignores caller timestamps on create/update and keeps no-op writes free of undo steps', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    const { fixture, service } = setup();
    try {
      service.addPerson({ ...ivan, createdAt: 1, updatedAt: 2 });
      const stored = service.getPerson('P1')!;
      expect(stored.createdAt).toBe(1_700_000_000_000);
      expect(stored.updatedAt).toBe(1_700_000_000_000);

      vi.setSystemTime(1_700_000_100_000);
      service.updatePerson(stored, { ...stored, sex: 'F', createdAt: 5, updatedAt: 6 });
      expect(service.getPerson('P1')).toMatchObject({
        sex: 'F',
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_100_000,
      });

      vi.setSystemTime(1_700_000_200_000);
      const beforeUndo = service.undo();
      expect(beforeUndo).toEqual({ canUndo: true, canRedo: true });
      // Redo the edit, then verify a no-op update adds no undo step and does
      // not move updatedAt.
      service.redo();
      const current = service.getPerson('P1')!;
      service.updatePerson(current, { ...current });
      expect(service.getPerson('P1')?.updatedAt).toBe(1_700_000_100_000);
      service.undo();
      expect(service.getPerson('P1')?.sex).toBe('M');
    } finally {
      vi.useRealTimers();
      cleanupRepo(fixture);
    }
  });

  it('writes a valid imported tree in one transaction without undo and validates timestamps', () => {
    const { fixture, service } = setup();
    try {
      const times = { createdAt: 10, updatedAt: 20 };
      const result = service.importTree({
        persons: [
          {
            id: 'P1',
            sex: 'U',
            names: [{ id: 'N1', givenName: 'Ivan' }],
            facts: [],
            ...times,
          },
        ],
        families: [{ id: 'F1', partners: ['P1'], children: [], ...times }],
        places: [{ id: 'PL1', place: 'Tula', ...times }],
        media: [
          {
            id: 'M1',
            path: 'https://example.com/a.avif',
            ...times,
            links: [{ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1', ...times }],
          },
        ],
      });
      expect(result).toEqual({ persons: 1, families: 1 });
      expect(service.getPerson('P1')?.createdAt).toBe(10);
      expect(service.listMediaLinksFor('person', 'P1')).toHaveLength(1);
      expect(service.undo()).toEqual({ canUndo: false, canRedo: false });

      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P2', sex: 'U', names: [], facts: [], createdAt: 10, updatedAt: 5 }],
          }),
        'invalid',
      );
      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P2', sex: 'U', names: [], facts: [] }],
          }),
        'required',
      );
      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P2', sex: 'U', names: [], facts: [], ...times }],
            families: [{ id: 'F2', partners: ['missing'], children: [], ...times }],
          }),
        'not-found',
      );
      expect(service.getPerson('P2')).toBeUndefined();
      expect(service.getFamily('F2')).toBeUndefined();
      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P2', sex: 'U', names: [], facts: [], ...times }],
            families: [
              { id: 'F2', partners: ['P2'], children: [], ...times },
              { id: 'F2', partners: ['P2'], children: [], ...times },
            ],
          }),
        'duplicate',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: source updates', () => {
  it('clears every optional field omitted from the update', () => {
    const { fixture, service } = setup();
    try {
      service.addRepository({ id: 'R1', name: 'Archive' });
      service.addSource({
        id: 'S1',
        title: 'Book',
        author: 'Author',
        publication: 'Press',
        publicationDate: { kind: 'exact', component: { year: 1900 } },
        publicationPlace: 'Tula',
        agency: 'Agency',
        repositoryId: 'R1',
        text: 'Text',
      });
      const stored = service.getSource('S1')!;
      service.updateSource(stored, { id: 'S1' });
      const cleared = service.getSource('S1')!;
      expect(cleared.id).toBe('S1');
      for (const key of [
        'title',
        'abbreviation',
        'author',
        'publication',
        'publicationDate',
        'publicationPlace',
        'agency',
        'repositoryId',
        'text',
      ] as const) {
        expect(cleared[key]).toBeUndefined();
      }
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('genealogy facade contract: bulk import validation and write hook', () => {
  it('uses the same target policy and address rules as user commands and rejects cycles', () => {
    const fixture = makeRepo();
    try {
      const service = createGenealogyService(fixture.store);
      const times = { createdAt: 10, updatedAt: 10 };
      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P1', sex: 'U', names: [], facts: [], ...times }],
            notes: [{ id: 'N1', text: 'x', targetType: 'name', targetId: 'N1', ...times }],
          }),
        'target-not-allowed',
      );
      expectError(
        () =>
          service.importTree({
            persons: [{ id: 'P1', sex: 'U', names: [], facts: [], ...times }],
            media: [
              {
                id: 'M1',
                path: 'media/a.avif',
                targetType: 'person',
                targetId: 'P1',
                ...times,
              },
            ],
          }),
        'invalid',
      );
      expectError(
        () =>
          service.importTree({
            addresses: [{ id: 'A1', address: '12 Main', ...times }],
            persons: [
              {
                id: 'P1',
                sex: 'U',
                names: [],
                facts: [{ id: 'F1', personId: 'P1', type: 'RESI', addressId: 'A1' }],
                ...times,
              },
            ],
            repositories: [{ id: 'R1', name: 'Archive', addressId: 'A1', ...times }],
          }),
        'address-in-use',
      );
      expectError(
        () =>
          service.importTree({
            persons: [
              { id: 'A', sex: 'U', names: [], facts: [], ...times },
              { id: 'B', sex: 'U', names: [], facts: [], ...times },
            ],
            families: [
              { id: 'F1', partners: ['A'], children: ['B'], ...times },
              { id: 'F2', partners: ['B'], children: ['A'], ...times },
            ],
          }),
        'cycle',
      );
      expect(service.stats()).toEqual({ persons: 0, families: 0 });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('calls the onWrite hook for facade writes and import', () => {
    const fixture = makeRepo();
    try {
      let writes = 0;
      const service = createGenealogyService(fixture.store, { onWrite: () => (writes += 1) });
      service.addPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      expect(writes).toBe(1);
      service.importTree({
        persons: [{ id: 'P2', sex: 'U', names: [], facts: [], createdAt: 1, updatedAt: 1 }],
      });
      expect(writes).toBe(2);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
