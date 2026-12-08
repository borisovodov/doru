import { describe, expect, it } from 'vitest';
import type { AddressRecord, FamilyRecord, NoteRecord, PersonRecord, PlaceRecord, SourceRecord } from '@doru/domain';
import { OpQueue } from '@doru/store';
import { TreeService } from '../src/service/tree';
import { cleanupRepo, makeRepo } from './helpers';
import type { RepoFixture } from './helpers';

function makeService() {
  const fixture = makeRepo();
  const service = new TreeService(fixture.repo, new OpQueue());
  return { fixture, service };
}

const person = (id: string, overrides: Partial<PersonRecord> = {}): PersonRecord => ({
  id,
  names: [],
  sex: 'U',
  facts: [],
  ...overrides,
});

const note = (id: string, targetType: string, targetId: string): NoteRecord => ({
  id,
  text: `note on ${targetId}`,
  targetType,
  targetId,
});

function dateRow(fixture: RepoFixture, id: string | undefined): unknown {
  return id === undefined ? undefined : fixture.store.db.prepare('SELECT id FROM date WHERE id = ?').get(id);
}

describe('TreeService CRUD integrity', () => {
  it('restores every place reference and attachment on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      const parent: PlaceRecord = { id: 'PL1', place: 'Parent' };
      const child: PlaceRecord = { id: 'PL2', place: 'Child' };
      const other: PlaceRecord = { id: 'PL3', place: 'Other' };
      const source: SourceRecord = {
        id: 'S1',
        title: 'Register',
      };
      const family: FamilyRecord = {
        id: 'F1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
      };

      service.addPlace(parent);
      service.addPlace(child);
      service.addPlace(other);
      service.addPerson(
        person('P1', {
          facts: [{ id: 'FACT1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' }],
        }),
      );
      service.addFamily(family);
      service.addSource(source);
      service.addNote(note('N1', 'place', 'PL1'));
      service.addNote(note('N2', 'family_marriage_status', 'MS1'));

      service.deletePlace(repo.getPlace('PL1')!);

      expect(repo.getPlace('PL1')).toBeUndefined();
      expect(repo.listFactsForPerson('P1').find((fact) => fact.id === 'FACT1')?.placeId).toBeUndefined();
      expect(repo.getFamily('F1')?.marriageStatuses?.[0]?.placeId).toBeUndefined();
      expect(repo.getSource('S1')).toBeDefined();
      expect(repo.listNotesFor('place', 'PL1')).toEqual([]);
      expect(repo.listNotesFor('family_marriage_status', 'MS1')).toHaveLength(1);

      service.undo();

      expect(repo.getPlace('PL1')).toMatchObject(parent);
      expect(repo.listFactsForPerson('P1').find((fact) => fact.id === 'FACT1')?.placeId).toBe('PL1');
      expect(repo.getFamily('F1')?.marriageStatuses?.[0]?.placeId).toBe('PL1');
      expect(repo.listNotesFor('place', 'PL1').map((entry) => entry.id)).toEqual(['N1']);
      expect(repo.listNotesFor('family_marriage_status', 'MS1').map((entry) => entry.id)).toEqual(['N2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores media owned by a deleted place, including media attachments', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPlace({ id: 'PL1', place: 'Tula' });
      service.addMedia({
        id: 'M1',
        path: 'media/photo.jpg',
        targetType: 'place',
        targetId: 'PL1',
      });
      service.addNote({ id: 'NM1', text: 'media note', targetType: 'media', targetId: 'M1' });

      service.deletePlace(repo.getPlace('PL1')!);
      expect(repo.getMedia('M1')?.links).toEqual([]);

      service.undo();
      expect(repo.getMedia('M1')?.id).toBe('M1');
      expect(repo.listAttachmentsFor('place', 'PL1').mediaLinks.some((entry) => entry.media.id === 'M1')).toBe(true);
      expect(repo.listNotesFor('media', 'M1').map((entry) => entry.id)).toEqual(['NM1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a fact address attachment on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      const address: AddressRecord = {
        id: 'AD1',
        address: '12 Archive Lane\nBuilding 3',
        city: 'Moscow',
      };
      service.addAddress(address);
      service.addPerson(person('P1', { facts: [{ id: 'F1', personId: 'P1', tag: 'RESI', addressId: 'AD1' }] }));
      service.addNote(note('N1', 'address', 'AD1'));

      service.deleteAddress(repo.getAddress('AD1')!);

      expect(repo.getAddress('AD1')).toBeUndefined();
      expect(repo.getPerson('P1')).toBeDefined();
      expect(repo.getFact('F1')?.addressId).toBeUndefined();
      expect(repo.listNotesFor('address', 'AD1')).toEqual([]);

      service.undo();

      expect(repo.getAddress('AD1')?.address).toBe('12 Archive Lane\nBuilding 3');
      expect(repo.getFact('F1')?.addressId).toBe('AD1');
      expect(repo.listNotesFor('address', 'AD1').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores family marriage-status attachments and dates on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [
          {
            id: 'MS1',
            status: 'married',
            date: { kind: 'exact', component: { year: 1920 } },
          },
        ],
      });
      service.addNote(note('N2', 'family_marriage_status', 'MS1'));
      const personBefore = repo.getPerson('P1')!;
      service.updatePerson(personBefore, {
        ...personBefore,
        facts: [
          {
            id: 'ADOP1',
            personId: 'P1',
            tag: 'ADOP',
            familyLinks: [{ id: 'FF1', familyId: 'F1', adoptedBy: 'BOTH', position: 0 }],
          },
        ],
      });

      const statusDateId = repo.getFamily('F1')?.marriageStatuses?.[0]?.date?.id;
      expect(statusDateId).toBeDefined();
      expect(dateRow(fixture, statusDateId)).toBeDefined();
      service.deleteFamily(repo.getFamily('F1')!);

      expect(repo.listNotesFor('family_marriage_status', 'MS1')).toEqual([]);
      expect(repo.getPerson('P1')?.facts[0]?.familyLinks).toBeUndefined();
      expect(dateRow(fixture, statusDateId)).toBeUndefined();

      service.undo();

      expect(repo.getFamily('F1')?.marriageStatuses?.[0]?.id).toBe('MS1');
      expect(repo.getPerson('P1')?.facts[0]?.familyLinks?.[0]).toMatchObject({
        id: 'FF1',
        familyId: 'F1',
        adoptedBy: 'BOTH',
      });
      expect(repo.listNotesFor('family_marriage_status', 'MS1').map((entry) => entry.id)).toEqual(['N2']);
      expect(repo.getFamily('F1')?.marriageStatuses?.[0]?.date?.component?.year).toBe(1920);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores only the deleted family link on surviving facts', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      const personBefore = repo.getPerson('P1')!;
      service.updatePerson(personBefore, {
        ...personBefore,
        facts: [
          {
            id: 'ADOP1',
            personId: 'P1',
            tag: 'ADOP',
            familyLinks: [
              { id: 'FF1', familyId: 'F1', position: 0 },
              { id: 'FF2', familyId: 'F2', position: 1 },
            ],
          },
        ],
      });

      service.deleteFamily(repo.getFamily('F1')!);
      const surviving = repo.getPerson('P1')!.facts[0]!;
      repo.updateFact({ ...surviving, value: 'edited elsewhere' });

      service.undo();

      const restored = repo.getPerson('P1')!.facts[0]!;
      expect(restored.value).toBe('edited elsewhere');
      expect(restored.familyLinks?.map((link) => [link.id, link.familyId])).toEqual([
        ['FF1', 'F1'],
        ['FF2', 'F2'],
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cleans and restores family marriage-status attachments on update', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        marriageStatuses: [
          { id: 'MS1', status: 'married' },
          { id: 'MS2', status: 'divorced' },
        ],
      });
      service.addNote(note('N1', 'family_marriage_status', 'MS2'));

      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, marriageStatuses: [before.marriageStatuses![0]!] });

      expect(repo.getFamily('F1')?.marriageStatuses?.map((status) => status.id)).toEqual(['MS1']);
      expect(repo.listNotesFor('family_marriage_status', 'MS2')).toEqual([]);

      service.undo();

      expect(repo.getFamily('F1')?.marriageStatuses?.map((status) => status.id)).toEqual(['MS1', 'MS2']);
      expect(repo.listNotesFor('family_marriage_status', 'MS2').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cleans and restores name-piece attachments on update', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
                { id: 'NP2', kind: 'SURN' as const, value: 'Petrov', position: 1 },
              ],
            },
          ],
        }),
      );
      service.addNote(note('N1', 'name_piece', 'NP2'));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [{ ...before.names[0]!, pieces: [before.names[0]!.pieces[0]!] }],
      });

      expect(repo.getPerson('P1')?.names[0]?.pieces.map((piece) => piece.id)).toEqual(['NP1']);
      expect(repo.listNotesFor('name_piece', 'NP2')).toEqual([]);

      service.undo();

      expect(repo.getPerson('P1')?.names[0]?.pieces.map((piece) => piece.id)).toEqual(['NP1', 'NP2']);
      expect(repo.listNotesFor('name_piece', 'NP2').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps name-piece attachments when the name is saved unchanged', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
                { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Petrov', position: 1 },
              ],
            },
          ],
        }),
      );
      const given = repo.getPerson('P1')!.names[0]!.pieces.find((piece) => piece.kind === 'GIVN')!;
      service.addNote(note('NT1', 'name_piece', given.id));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Petrov', position: 1 },
            ],
          },
        ],
      });

      expect(repo.getPerson('P1')?.names[0]?.pieces.find((piece) => piece.kind === 'GIVN')?.id).toBe(given.id);
      expect(repo.listNotesFor('name_piece', given.id).map((entry) => entry.id)).toEqual(['NT1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps name-piece attachments when a prefix shifts their positions', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ada', position: 0 },
                { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Lovelace', position: 1 },
              ],
            },
          ],
        }),
      );
      const given = repo.getPerson('P1')!.names[0]!.pieces.find((piece) => piece.kind === 'GIVN')!;
      service.addNote(note('NT1', 'name_piece', given.id));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-NPFX0', kind: 'NPFX' as const, value: 'Dr', position: 0 },
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ada', position: 1 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Lovelace', position: 2 },
            ],
          },
        ],
      });

      expect(repo.getPerson('P1')?.names[0]?.pieces.find((piece) => piece.kind === 'GIVN')?.id).toBe(given.id);
      expect(repo.listNotesFor('name_piece', given.id).map((entry) => entry.id)).toEqual(['NT1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops attachments of pieces removed from a saved name', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Ada', position: 0 },
                { id: 'NP2', kind: 'GIVN' as const, value: 'Maria', position: 1 },
              ],
            },
          ],
        }),
      );
      service.addNote(note('NT1', 'name_piece', 'NP1'));
      service.addNote(note('NT2', 'name_piece', 'NP2'));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'NP3', kind: 'NPFX' as const, value: 'Dr', position: 0 },
              { id: 'NP1', kind: 'GIVN' as const, value: 'Maria', position: 1 },
            ],
          },
        ],
      });

      const given = repo.getPerson('P1')?.names[0]?.pieces.find((piece) => piece.kind === 'GIVN');
      expect(given).toMatchObject({ id: 'NP1', value: 'Maria' });
      expect(repo.listNotesFor('name_piece', 'NP1').map((entry) => entry.id)).toEqual(['NT1']);
      expect(repo.listNotesFor('name_piece', 'NP2')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('moves attachments from collapsed middle-name pieces to the surviving piece', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Ada', position: 0 },
                { id: 'NP2', kind: 'GIVN' as const, value: 'Maria', position: 1 },
                { id: 'NP3', kind: 'GIVN' as const, value: 'Elisabeth', position: 2 },
              ],
            },
          ],
        }),
      );
      service.addNote(note('NT2', 'name_piece', 'NP2'));
      service.addNote(note('NT3', 'name_piece', 'NP3'));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            ...before.names[0]!,
            pieces: [before.names[0]!.pieces[0]!, { ...before.names[0]!.pieces[1]!, value: 'Maria Anna' }],
          },
        ],
      });

      expect(repo.getPerson('P1')?.names[0]?.pieces.map((piece) => piece.id)).toEqual(['NP1', 'NP2']);
      expect(repo.listNotesFor('name_piece', 'NP2').map((entry) => entry.id)).toEqual(['NT2', 'NT3']);
      expect(repo.listNotesFor('name_piece', 'NP3')).toEqual([]);

      service.undo();

      expect(repo.getPerson('P1')?.names[0]?.pieces.map((piece) => piece.id)).toEqual(['NP1', 'NP2', 'NP3']);
      expect(repo.listNotesFor('name_piece', 'NP2').map((entry) => entry.id)).toEqual(['NT2']);
      expect(repo.listNotesFor('name_piece', 'NP3').map((entry) => entry.id)).toEqual(['NT3']);

      // New evidence on a transfer source blocks redo instead of being moved
      // with the captured rows and lost.
      repo.insertNote(note('NT4', 'name_piece', 'NP3'));
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.listNotesFor('name_piece', 'NP3').map((entry) => entry.id)).toEqual(['NT3', 'NT4']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a task link skipped by middle-name consolidation on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Ada', position: 0 },
                { id: 'NP2', kind: 'GIVN' as const, value: 'Maria', position: 1 },
                { id: 'NP3', kind: 'GIVN' as const, value: 'Elisabeth', position: 2 },
              ],
            },
          ],
        }),
      );
      service.addTask({ id: 'T1', text: 'Check names', targets: [] });
      service.addTaskLink({ id: 'TL2', taskId: 'T1', targetType: 'name_piece', targetId: 'NP2' });
      service.addTaskLink({ id: 'TL3', taskId: 'T1', targetType: 'name_piece', targetId: 'NP3' });

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            ...before.names[0]!,
            pieces: [before.names[0]!.pieces[0]!, { ...before.names[0]!.pieces[1]!, value: 'Maria Anna' }],
          },
        ],
      });

      expect(repo.listTaskLinksFor('name_piece', 'NP2').map((link) => link.id)).toEqual(['TL2']);
      expect(repo.listTaskLinksFor('name_piece', 'NP3')).toEqual([]);

      service.undo();

      expect(repo.listTaskLinksFor('name_piece', 'NP2').map((link) => link.id)).toEqual(['TL2']);
      expect(repo.listTaskLinksFor('name_piece', 'NP3').map((link) => link.id)).toEqual(['TL3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the piece id when only its spelling changes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Alice', position: 0 },
                { id: 'NP2', kind: 'GIVN' as const, value: 'Beth', position: 1 },
              ],
            },
          ],
        }),
      );
      service.addNote(note('NT1', 'name_piece', 'NP1'));

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'NP3', kind: 'NPFX' as const, value: 'Dr', position: 0 },
              { id: 'NP1', kind: 'GIVN' as const, value: 'Alicia', position: 1 },
              { id: 'NP2', kind: 'GIVN' as const, value: 'Beth', position: 2 },
            ],
          },
        ],
      });

      const given = repo.getPerson('P1')?.names[0]?.pieces.find((piece) => piece.kind === 'GIVN');
      expect(given).toMatchObject({ id: 'NP1', value: 'Alicia' });
      expect(repo.listNotesFor('name_piece', 'NP1').map((entry) => entry.id)).toEqual(['NT1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a participant in another fact and a name-piece attachment on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              pieces: [
                { id: 'NP1', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
                { id: 'NP2', kind: 'SURN' as const, value: 'Petrov', position: 1 },
              ],
            },
          ],
          facts: [
            {
              id: 'FACT1',
              personId: 'P1',
              tag: 'BIRT',
              participants: [{ id: 'PTOWN', personId: 'P1', role: 'subject', position: 0 }],
            },
          ],
        }),
      );
      service.addPerson(
        person('P2', {
          facts: [
            {
              id: 'FACT2',
              personId: 'P2',
              tag: 'MARR',
              participants: [{ id: 'PT1', personId: 'P1', role: 'witness', position: 0 }],
            },
          ],
        }),
      );
      service.addNote(note('N1', 'name_piece', 'NP2'));

      service.deletePerson(repo.getPerson('P1')!);

      expect(repo.getPerson('P1')).toBeUndefined();
      expect(repo.listFactsForPerson('P2')[0]?.participants).toBeUndefined();
      expect(repo.listNotesFor('name_piece', 'NP2')).toEqual([]);

      service.undo();

      expect(repo.getPerson('P1')?.names[0]?.pieces.map((piece) => piece.value)).toEqual(['Ivan', 'Petrov']);
      expect(repo.listFactsForPerson('P1')[0]?.participants?.[0]?.id).toBe('PTOWN');
      expect(repo.listFactsForPerson('P2')[0]?.participants?.[0]).toMatchObject({
        id: 'PT1',
        personId: 'P1',
        role: 'witness',
      });
      expect(repo.listNotesFor('name_piece', 'NP2').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores participants without reusing an occupied position', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      const owner = repo.getPerson('P2')!;
      service.updatePerson(owner, {
        ...owner,
        facts: [
          {
            id: 'F2',
            personId: 'P2',
            tag: 'EVEN',
            participants: [
              { id: 'PTA', personId: 'P1', position: 0 },
              { id: 'PTB', personId: 'P3', position: 1 },
            ],
          },
        ],
      });

      service.deletePerson(repo.getPerson('P1')!);
      const afterDelete = repo.getFact('F2')!;
      const survivor = afterDelete.participants![0]!;
      repo.updateFact({ ...afterDelete, participants: [{ ...survivor, position: 0 }] });

      service.undo();
      expect(repo.getFact('F2')?.participants?.map((participant) => participant.id)).toEqual(['PTA', 'PTB']);
      expect(repo.getFact('F2')?.participants?.map((participant) => participant.position)).toEqual([0, 1]);

      service.redo();
      expect(repo.getFact('F2')?.participants?.map((participant) => participant.id)).toEqual(['PTB']);
      service.undo();
      expect(repo.getFact('F2')?.participants?.map((participant) => participant.id)).toEqual(['PTA', 'PTB']);
      expect(repo.getFact('F2')?.participants?.map((participant) => participant.position)).toEqual([0, 1]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves later fact edits when redoing a place deletion', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPlace({ id: 'PL1', place: 'Tula' });
      service.addPerson(person('P1'));
      const p1 = repo.getPerson('P1')!;
      repo.updatePerson({ ...p1, facts: [{ id: 'F1', personId: 'P1', tag: 'EVEN', placeId: 'PL1' }] });

      service.deletePlace(repo.getPlace('PL1')!);
      repo.updateFact({ ...repo.getFact('F1')!, value: 'edited later' });
      service.undo();
      expect(repo.getFact('F1')).toMatchObject({ value: 'edited later', placeId: 'PL1' });

      service.redo();
      expect(repo.getFact('F1')).toMatchObject({ value: 'edited later', placeId: undefined });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges a stale person edit without dropping externally added facts', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      const stale = repo.getPerson('P1')!;
      repo.updatePerson({
        ...stale,
        facts: [{ id: 'RES1', personId: 'P1', tag: 'RESI', value: 'Moscow' }],
      });

      service.updatePerson(stale, { ...stale, sex: 'F' });

      expect(repo.getPerson('P1')?.sex).toBe('F');
      expect(repo.getPerson('P1')?.facts.map((fact) => fact.id)).toContain('RES1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges changed fact fields onto concurrent edits and omits deleted rows', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      const base = repo.getPerson('P1')!;
      repo.updatePerson({
        ...base,
        facts: [
          {
            id: 'B1',
            personId: 'P1',
            tag: 'BIRT',
            date: { kind: 'exact', component: { year: 1900 } },
            value: 'old draft',
          },
          { id: 'RES1', personId: 'P1', tag: 'RESI', value: 'Moscow' },
        ],
      });
      const before = repo.getPerson('P1')!;
      const current = repo.getPerson('P1')!;
      repo.updatePerson({
        ...current,
        facts: [
          {
            ...current.facts[0]!,
            value: 'new concurrent',
          },
        ],
      });

      service.updatePerson(before, {
        ...before,
        facts: [
          {
            id: 'B1',
            personId: 'P1',
            tag: 'BIRT',
            date: { kind: 'exact', component: { year: 1901 } },
            value: 'old draft',
          },
          { id: 'RES1', personId: 'P1', tag: 'RESI', value: 'Moscow' },
        ],
      });

      const birth = repo.getPerson('P1')?.facts.find((fact) => fact.tag === 'BIRT');
      expect(birth?.date).toMatchObject({ component: { year: 1901 } });
      expect(birth?.value).toBe('new concurrent');
      expect(repo.getPerson('P1')?.facts.some((fact) => fact.id === 'RES1')).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores externally added family statuses and their notes on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addFamily({ id: 'F1', partners: [], children: [] });
      const stale = repo.getFamily('F1')!;
      repo.updateFamily({
        ...stale,
        marriageStatuses: [{ id: 'MS2', status: 'married' }],
      });
      repo.insertNote({
        id: 'N2',
        text: 'late status note',
        targetType: 'family_marriage_status',
        targetId: 'MS2',
      });

      service.updateFamily(stale, { ...stale, marriageStatuses: [] });
      expect(repo.listNotesFor('family_marriage_status', 'MS2')).toEqual([]);

      service.undo();
      expect(repo.getFamily('F1')?.marriageStatuses?.map((status) => status.id)).toEqual(['MS2']);
      expect(repo.listNotesFor('family_marriage_status', 'MS2').map((entry) => entry.id)).toEqual(['N2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('skips a participant whose fact disappeared before undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      const p2 = repo.getPerson('P2')!;
      service.updatePerson(p2, {
        ...p2,
        facts: [
          {
            id: 'F2',
            personId: 'P2',
            tag: 'EVEN',
            participants: [{ id: 'PT1', personId: 'P1', position: 0 }],
          },
        ],
      });

      service.deletePerson(repo.getPerson('P1')!);
      repo.deleteFact('F2');
      service.undo();

      expect(repo.getPerson('P1')).toBeDefined();
      expect(repo.getFact('F2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not overwrite a later assignment when undoing an address deletion', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addAddress({ id: 'AD1', city: 'Tula' });
      service.addFact({ id: 'F1', personId: 'P1', tag: 'RESI', addressId: 'AD1' });
      service.deleteAddress(repo.getAddress('AD1')!);
      repo.insertAddress({ id: 'A2', city: 'Moscow' });
      repo.setFactAddressId('F1', 'A2');
      service.undo();
      expect(repo.getFact('F1')?.addressId).toBe('A2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not overwrite a later repository assignment when undoing a repository deletion', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addRepository({ id: 'R1', name: 'Archive' });
      service.addRepository({ id: 'R2', name: 'Library' });
      service.addSource({ id: 'S1', title: 'Book', repositoryId: 'R1' });
      service.deleteRepository(repo.getRepository('R1')!);
      repo.setSourceRepository('S1', 'R2');
      service.undo();
      expect(repo.getSource('S1')?.repositoryId).toBe('R2');
      expect(repo.getRepository('R1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the persisted person for the delete and undo snapshot', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      const stale = repo.getPerson('P1')!;
      const current = repo.getPerson('P1')!;
      repo.updatePerson({
        ...current,
        names: [
          {
            id: 'N2',
            pieces: [{ id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Augusta', position: 0 }],
          },
        ],
        facts: [
          {
            id: 'ADOP1',
            personId: 'P1',
            tag: 'ADOP',
            familyLinks: [
              { id: 'FF1', familyId: 'F1', position: 0 },
              { id: 'FF2', familyId: 'F2', position: 1 },
            ],
          },
        ],
      });

      service.deletePerson(stale);
      service.undo();

      expect(repo.getPerson('P1')?.names[0]?.id).toBe('N2');
      expect(repo.getPerson('P1')?.facts[0]?.familyLinks?.map((link) => link.id)).toEqual(['FF1', 'FF2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps concurrent ids when an optional link collection was absent', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP1', personId: 'P1', tag: 'ADOP' });
      const before = repo.getPerson('P1')!;
      expect(before.facts[0]?.familyLinks).toBeUndefined();

      repo.updateFact({
        ...before.facts[0]!,
        familyLinks: [{ id: 'FL1', familyId: 'F1', position: 0 }],
      });
      service.updatePerson(before, {
        ...before,
        facts: [{ ...before.facts[0]!, familyLinks: [{ id: 'FL2', familyId: 'F2', position: 0 }] }],
      });

      const links = repo.getPerson('P1')?.facts[0]?.familyLinks ?? [];
      expect(links.map((link) => link.id).sort()).toEqual(['FL1', 'FL2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears only baseline links when a draft removes its last family link', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        tag: 'ADOP',
        familyLinks: [{ id: 'FL1', familyId: 'F1', position: 0 }],
      });
      const before = repo.getPerson('P1')!;
      repo.updateFact({
        ...before.facts[0]!,
        familyLinks: [
          { id: 'FL1', familyId: 'F1', position: 0 },
          { id: 'FL2', familyId: 'F2', position: 1 },
        ],
      });

      // The draft removes FL1 and omits the field entirely.
      service.updatePerson(before, {
        ...before,
        facts: [{ ...before.facts[0]!, familyLinks: undefined }],
      });

      expect(repo.getPerson('P1')?.facts[0]?.familyLinks?.map((link) => link.id)).toEqual(['FL2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops ownership links whose family disappeared before the undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({
        id: 'ADOP1',
        familyId: 'F1',
        tag: 'ADOP',
        familyLinks: [{ id: 'FF1', familyId: 'F2', position: 0 }],
      });

      service.deleteFamily(repo.getFamily('F1')!);
      // Another writer removes the linked family while F1 is deleted.
      repo.deleteFamily('F2');

      service.undo();
      expect(repo.getFamily('F1')).toBeDefined();
      const restored = repo.listFactsForFamily('F1')[0]!;
      expect(restored.id).toBe('ADOP1');
      expect(restored.familyLinks).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects redo when a dependency appeared after the undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.deletePerson(repo.getPerson('P1')!);
      service.undo();

      // A concurrent writer adds a family membership the captured inverse
      // could not restore if the redo deleted it.
      repo.insertFamily({ id: 'F2', partners: ['P1'], children: [] });
      const refused = service.redo();
      expect(refused.redoBlocked).toBe(true);
      expect(refused.canRedo).toBe(false);
      expect(repo.getPerson('P1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a fact without a participant whose person vanished', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFact({
        id: 'F1',
        personId: 'P1',
        tag: 'BIRT',
        participants: [{ id: 'PT1', personId: 'P2', position: 0 }],
      });
      service.deleteFact(repo.getFact('F1')!);
      repo.deletePerson('P2');

      service.undo();
      const restored = repo.getFact('F1')!;
      expect(restored.id).toBe('F1');
      expect(restored.participants?.[0]?.id).toBe('PT1');
      expect(restored.participants?.[0]?.personId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects redoing a note delete after the note changed', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addNote(note('N1', 'person', 'P1'));
      service.deleteNote(repo.getNote('N1')!);
      service.undo();

      repo.updateNote({ ...repo.getNote('N1')!, text: 'changed elsewhere' });
      const refused = service.redo();
      expect(refused.redoBlocked).toBe(true);
      expect(refused.canRedo).toBe(false);
      expect(repo.getNote('N1')?.text).toBe('changed elsewhere');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects family, person, media and repository redo when attachments appeared', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.deleteFamily(repo.getFamily('F1')!);
      service.undo();
      repo.insertNote({ id: 'NF', text: 'family note', targetType: 'family', targetId: 'F1' });
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.getFamily('F1')).toBeDefined();

      service.deletePerson(repo.getPerson('P1')!);
      service.undo();
      repo.insertNote({ id: 'NP', text: 'person note', targetType: 'person', targetId: 'P1' });
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.getPerson('P1')).toBeDefined();

      service.addMedia({ id: 'M1', path: 'media/photo.jpg', title: 'Photo', targetType: 'person', targetId: 'P1' });
      service.deleteMedia(repo.getMedia('M1')!);
      service.undo();
      repo.insertNote({ id: 'NM', text: 'media note', targetType: 'media', targetId: 'M1' });
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.getMedia('M1')).toBeDefined();

      service.addRepository({ id: 'R1', name: 'Archive' });
      service.deleteRepository(repo.getRepository('R1')!);
      service.undo();
      repo.insertNote({ id: 'NR', text: 'repository note', targetType: 'repository', targetId: 'R1' });
      expect(service.redo().redoBlocked).toBe(true);
      expect(repo.getRepository('R1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('checks family link and fact attachments before redo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.deleteFamily(repo.getFamily('F1')!);
      service.undo();
      const partnerId = repo.getFamily('F1')!.partnerLinks![0]!.id;
      repo.insertNote({ id: 'NL', text: 'link note', targetType: 'family_partner', targetId: partnerId });
      expect(service.redo().redoBlocked).toBe(true);

      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({ id: 'FM1', familyId: 'F2', tag: 'MARR' });
      service.deleteFamily(repo.getFamily('F2')!);
      service.undo();
      repo.insertNote({ id: 'NF', text: 'fact note', targetType: 'fact', targetId: 'FM1' });
      expect(service.redo().redoBlocked).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects person redo after another writer changed the aggregate', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'U' }));
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, { ...before, sex: 'F' });
      service.undo();

      repo.updatePerson({
        ...repo.getPerson('P1')!,
        facts: [{ id: 'RES1', personId: 'P1', tag: 'RESI', value: 'Moscow' }],
      });
      const refused = service.redo();
      expect(refused.redoBlocked).toBe(true);
      expect(repo.getPerson('P1')?.sex).toBe('U');
      expect(repo.getPerson('P1')?.facts.map((fact) => fact.id)).toEqual(['RES1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves child-link evidence when the flat child list changes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: ['P2'],
        childLinks: [{ id: 'FC1', childId: 'P2', status: 'challenged', statusPhrase: 'maybe' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, children: ['P2', 'P3'] });

      const links = repo.getFamily('F1')?.childLinks ?? [];
      expect(links.find((link) => link.childId === 'P2')).toMatchObject({
        id: 'FC1',
        status: 'challenged',
        statusPhrase: 'maybe',
      });
      expect(links.some((link) => link.childId === 'P3')).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps an adoption slot when family partners are reordered', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        tag: 'ADOP',
        familyLinks: [{ id: 'FF1', familyId: 'F1', adoptedBy: 'HUSB', position: 0 }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, partners: ['P2', 'P1'] });
      expect(repo.getPerson('C')?.facts[0]?.familyLinks?.[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.familyLinks?.[0]?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a concurrent name reorder when the draft order is unchanged', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            pieces: [{ id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Anna', position: 0 }],
          },
          {
            id: 'N2',
            pieces: [{ id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Maria', position: 0 }],
          },
        ],
        facts: [],
      });
      const before = repo.getPerson('P1')!;
      repo.updatePerson({ ...before, names: [before.names[1]!, before.names[0]!] });
      service.updatePerson(before, { ...before, sex: 'F' });
      expect(repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N2', 'N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps inserted names at their requested position', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            pieces: [{ id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Anna', position: 0 }],
          },
          {
            id: 'N2',
            pieces: [{ id: 'N2-GIVN0', kind: 'GIVN' as const, value: 'Maria', position: 0 }],
          },
        ],
        facts: [],
      });
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N3',
            pieces: [{ id: 'N3-GIVN0', kind: 'GIVN' as const, value: 'New', position: 0 }],
          },
          ...before.names,
        ],
      });
      expect(repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N3', 'N1', 'N2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('reactivates a newly selected disproven child link', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        childLinks: [{ id: 'FC1', childId: 'P2', status: 'disproven', statusPhrase: 'no' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, children: ['P2'] });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({ id: 'FC1' });
      expect(repo.getFamily('F1')?.childLinks?.[0]?.status).toBeUndefined();
      expect(repo.getFamily('F1')?.childLinks?.[0]?.statusPhrase).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows a metadata edit on a family with a disproven child link', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        childLinks: [{ id: 'FC1', childId: 'P2', status: 'disproven', statusPhrase: 'no' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, preferred: true });
      expect(repo.getFamily('F1')?.preferred).toBe(true);
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({ id: 'FC1', status: 'disproven' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves concurrent family members when the draft changes the flat list', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      const before = repo.getFamily('F1')!;
      const current = repo.getFamily('F1')!;
      repo.updateFamily({
        ...current,
        children: ['P2'],
        childLinks: [...(current.childLinks ?? []), { id: 'FC2', childId: 'P2' }],
      });
      service.updateFamily(before, { ...before, children: ['P3'] });

      const children = repo.getFamily('F1')!.childLinks?.map((link) => link.childId) ?? [];
      expect(children).toEqual(expect.arrayContaining(['P2', 'P3']));
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a concurrent partner when the draft replaces another partner', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      const before = repo.getFamily('F1')!;
      const current = repo.getFamily('F1')!;
      repo.updateFamily({
        ...current,
        partners: ['P1', 'P2'],
        partnerLinks: [...(current.partnerLinks ?? []), { id: 'FP2', personId: 'P2' }],
      });
      service.updateFamily(before, { ...before, partners: ['P3'] });

      const saved = repo.getFamily('F1')!;
      expect(saved.partners).toHaveLength(2);
      // The draft's new link is emitted before the preserved concurrent one;
      // compare membership rather than display order.
      expect([...saved.partners].sort()).toEqual(['P2', 'P3']);
      expect(saved.partnerLinks?.map((link) => link.personId).sort()).toEqual(['P2', 'P3']);
      expect(saved.partners).not.toContain('P1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops a stale undo entry but keeps older history reachable', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addNote(note('N1', 'person', 'P1'));
      service.addPerson(person('P2'));
      service.updateNote(repo.getNote('N1')!, { ...repo.getNote('N1')!, text: 'edited' });
      repo.deleteNote('N1');

      const blocked = service.undo();
      expect(blocked.undoBlocked).toBe(true);
      expect(service.undo().canUndo).toBe(true);
      expect(repo.getPerson('P2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges only the source fields changed by an update', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addRepository({ id: 'R1', name: 'Archive' });
      service.addSource({ id: 'S1', title: 'Old title' });
      const stale = repo.getSource('S1')!;
      repo.updateSource({ ...stale, title: 'External title' });

      service.updateSource(stale, { ...stale, repositoryId: 'R1' });
      expect(repo.getSource('S1')).toMatchObject({ title: 'External title', repositoryId: 'R1' });

      service.undo();
      expect(repo.getSource('S1')).toMatchObject({ title: 'External title', repositoryId: undefined });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the persisted source for the delete and undo snapshot', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      const source: SourceRecord = { id: 'S1', title: 'Old title' };
      service.addSource(source);
      const stale = repo.getSource('S1')!;
      repo.updateSource({ ...stale, title: 'New title' });

      service.deleteSource(stale);
      service.undo();

      expect(repo.getSource('S1')?.title).toBe('New title');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
