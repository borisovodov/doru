import { describe, expect, it } from 'vitest';
import type { AddressRecord, NoteRecord, PersonRecord, PlaceRecord, SourceRecord, NewRecord } from '@doru/domain';
import { OpQueue } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function makeService() {
  const fixture = makeRepo();
  const service = new GenealogyService(fixture.repo, new OpQueue());
  return { fixture, service };
}

const person = (id: string, overrides: Partial<PersonRecord> = {}): NewRecord<PersonRecord> => ({
  id,
  names: [],
  sex: 'U',
  facts: [],
  ...overrides,
});

const note = (id: string, targetType: string, targetId: string): NewRecord<NoteRecord> => ({
  id,
  text: `note on ${targetId}`,
  targetType,
  targetId,
});

describe('GenealogyService CRUD integrity', () => {
  it('restores every place reference and attachment on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      const parent: NewRecord<PlaceRecord> = { id: 'PL1', place: 'Parent' };
      const child: NewRecord<PlaceRecord> = { id: 'PL2', place: 'Child' };
      const other: NewRecord<PlaceRecord> = { id: 'PL3', place: 'Other' };
      const source: NewRecord<SourceRecord> = {
        id: 'S1',
        title: 'Register',
      };
      service.addPlace(parent);
      service.addPlace(child);
      service.addPlace(other);
      service.addPerson(
        person('P1', {
          facts: [{ id: 'FACT1', personId: 'P1', type: 'BIRT', placeId: 'PL1' }],
        }),
      );
      service.addSource(source);
      service.addNote(note('N1', 'place', 'PL1'));

      service.deletePlace(repo.getPlace('PL1')!);

      expect(repo.getPlace('PL1')).toBeUndefined();
      expect(repo.listFactsForPerson('P1').find((fact) => fact.id === 'FACT1')?.placeId).toBeUndefined();
      expect(repo.getSource('S1')).toBeDefined();
      expect(repo.listNotesFor('place', 'PL1')).toEqual([]);

      service.undo();

      expect(repo.getPlace('PL1')).toMatchObject(parent);
      expect(repo.listFactsForPerson('P1').find((fact) => fact.id === 'FACT1')?.placeId).toBe('PL1');
      expect(repo.listNotesFor('place', 'PL1').map((entry) => entry.id)).toEqual(['N1']);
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
      const address: NewRecord<AddressRecord> = {
        id: 'AD1',
        address: '12 Archive Lane\nBuilding 3',
        city: 'Moscow',
      };
      service.addAddress(address);
      service.addPerson(person('P1', { facts: [{ id: 'F1', personId: 'P1', type: 'RESI', addressId: 'AD1' }] }));
      repo.insertNote(note('N1', 'address', 'AD1'));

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

  it('leaves a concurrent event-family retarget alone when the family delete is undone', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      const personBefore = repo.getPerson('P1')!;
      service.updatePerson(personBefore, {
        ...personBefore,
        facts: [{ id: 'ADOP1', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1' }],
      });

      service.deleteFamily(repo.getFamily('F1')!);
      const surviving = repo.getPerson('P1')!.facts[0]!;
      expect(surviving.eventFamilyId).toBeUndefined();
      repo.updateFact({ ...surviving, value: 'edited elsewhere', eventFamilyId: 'F2' });

      service.undo();

      const restored = repo.getPerson('P1')!.facts[0]!;
      expect(restored.value).toBe('edited elsewhere');
      expect(restored.eventFamilyId).toBe('F2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('removes and restores a name on update', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              givenName: 'Ivan',
              surname: 'Petrov',
            },
          ],
        }),
      );
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, { ...before, names: [] });

      expect(repo.getPerson('P1')?.names).toEqual([]);

      service.undo();

      expect(repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a name when its text changes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              givenName: 'Alice',
              middleName: 'Beth',
            },
          ],
        }),
      );
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        names: [
          {
            id: 'N1',
            namePrefix: 'Dr',
            givenName: 'Alicia',
            middleName: 'Beth',
          },
        ],
      });

      const name = repo.getPerson('P1')?.names[0];
      expect(name).toMatchObject({ id: 'N1', namePrefix: 'Dr', givenName: 'Alicia', middleName: 'Beth' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a name on undo after deleting the person', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          names: [
            {
              id: 'N1',
              givenName: 'Ivan',
              surname: 'Petrov',
            },
          ],
        }),
      );
      service.deletePerson(repo.getPerson('P1')!);

      expect(repo.getPerson('P1')).toBeUndefined();

      service.undo();

      expect(repo.getPerson('P1')?.names[0]).toMatchObject({ givenName: 'Ivan', surname: 'Petrov' });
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
      repo.updatePerson({ ...p1, facts: [{ id: 'F1', personId: 'P1', type: 'BIRT', placeId: 'PL1' }] });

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
        facts: [{ id: 'RES1', personId: 'P1', type: 'RESI', value: 'Moscow' }],
      });

      service.updatePerson(stale, { ...stale, sex: 'F' });

      expect(repo.getPerson('P1')?.sex).toBe('F');
      expect(repo.getPerson('P1')?.facts.map((fact) => fact.id)).toContain('RES1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges a stale person edit without dropping an externally added name', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { names: [{ id: 'N1', givenName: 'Anna' }] }));
      const stale = repo.getPerson('P1')!;
      repo.updatePerson({
        ...stale,
        names: [...stale.names, { id: 'N2', givenName: 'Maria' }],
      });

      service.updatePerson(stale, { ...stale, sex: 'F' });

      expect(repo.getPerson('P1')?.sex).toBe('F');
      expect(repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N1', 'N2']);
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
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1900 } },
            value: 'old draft',
          },
          { id: 'RES1', personId: 'P1', type: 'RESI', value: 'Moscow' },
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
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1901 } },
            value: 'old draft',
          },
          { id: 'RES1', personId: 'P1', type: 'RESI', value: 'Moscow' },
        ],
      });

      const birth = repo.getPerson('P1')?.facts.find((fact) => fact.type === 'BIRT');
      expect(birth?.date).toMatchObject({ component: { year: 1901 } });
      expect(birth?.value).toBe('new concurrent');
      expect(repo.getPerson('P1')?.facts.some((fact) => fact.id === 'RES1')).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects sharing one address between facts and repositories', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addAddress({ id: 'AD1', city: 'Tula' });
      service.addAddress({ id: 'AD2', city: 'Moscow' });
      service.addAddress({ id: 'AD3', city: 'Kiev' });
      service.addAddress({ id: 'AD4', city: 'Rome' });
      service.addFact({ id: 'F1', personId: 'P1', type: 'RESI', addressId: 'AD1' });

      expect(() => service.addFact({ id: 'F2', personId: 'P1', type: 'RESI', addressId: 'AD1' })).toThrow(
        'address AD1 is already used by fact F1',
      );
      expect(() =>
        service.addPerson(
          person('P3', {
            facts: [{ id: 'F3', personId: 'P3', type: 'RESI', addressId: 'AD1' }],
          }),
        ),
      ).toThrow('address AD1 is already used by fact F1');
      expect(() => service.addRepository({ id: 'R1', name: 'Archive', addressId: 'AD1' })).toThrow(
        'address AD1 is already used by fact F1',
      );

      service.addRepository({ id: 'R1', name: 'Archive', addressId: 'AD2' });
      expect(() => service.addFact({ id: 'F2', personId: 'P1', type: 'RESI', addressId: 'AD2' })).toThrow(
        'address AD2 is already used by repository R1',
      );
      expect(() => service.addRepository({ id: 'R2', name: 'Library', addressId: 'AD2' })).toThrow(
        'address AD2 is already used by repository R1',
      );

      service.addFact({ id: 'F3', personId: 'P1', type: 'RESI', addressId: 'AD3' });
      const before = fixture.repo.getFact('F3')!;
      expect(() => service.updateFact(before, { ...before, addressId: 'AD1' })).toThrow(
        'address AD1 is already used by fact F1',
      );
      expect(() => service.updateFact(before, { ...before, addressId: 'AD2' })).toThrow(
        'address AD2 is already used by repository R1',
      );
      expect(() =>
        service.addPerson(
          person('P4', {
            facts: [
              { id: 'F4', personId: 'P4', type: 'RESI', addressId: 'AD4' },
              { id: 'F5', personId: 'P4', type: 'RESI', addressId: 'AD4' },
            ],
          }),
        ),
      ).toThrow('address AD4 is already used by another fact');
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
      service.addFact({ id: 'F1', personId: 'P1', type: 'RESI', addressId: 'AD1' });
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
      const stale = repo.getPerson('P1')!;
      const current = repo.getPerson('P1')!;
      repo.updatePerson({
        ...current,
        names: [
          {
            id: 'N2',
            givenName: 'Augusta',
          },
        ],
        facts: [{ id: 'ADOP1', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1' }],
      });

      service.deletePerson(stale);
      service.undo();

      expect(repo.getPerson('P1')?.names[0]?.id).toBe('N2');
      expect(repo.getPerson('P1')?.facts[0]?.eventFamilyId).toBe('F1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a concurrent event-family retarget when the draft did not edit it', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP1', personId: 'P1', type: 'ADOP' });
      const before = repo.getPerson('P1')!;
      repo.updateFact({ ...before.facts[0]!, eventFamilyId: 'F1' });

      service.updatePerson(before, {
        ...before,
        facts: [{ ...before.facts[0]!, value: 'edited' }],
      });

      expect(repo.getPerson('P1')?.facts[0]).toMatchObject({ value: 'edited', eventFamilyId: 'F1' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears the event family and its adoption marker together', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH',
        adoptionPhrase: 'both parents',
      });
      const before = repo.getPerson('P1')!;

      service.updatePerson(before, {
        ...before,
        facts: [
          {
            ...before.facts[0]!,
            eventFamilyId: undefined,
            adoptedBy: undefined,
            adoptionPhrase: undefined,
          },
        ],
      });

      expect(repo.getPerson('P1')?.facts[0]).toMatchObject({
        eventFamilyId: undefined,
        adoptedBy: undefined,
        adoptionPhrase: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears adoption fields when a stale draft clears the event family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP1', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1' });
      const before = repo.getPerson('P1')!;
      // A concurrent writer adds an adoption marker after the draft snapshot.
      repo.updateFact({ ...before.facts[0]!, adoptedBy: 'BOTH', adoptionPhrase: 'both parents' });

      service.updatePerson(before, {
        ...before,
        facts: [
          {
            ...before.facts[0]!,
            eventFamilyId: undefined,
            adoptedBy: undefined,
            adoptionPhrase: undefined,
          },
        ],
      });

      expect(repo.getPerson('P1')?.facts[0]).toMatchObject({
        eventFamilyId: undefined,
        adoptedBy: undefined,
        adoptionPhrase: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears a deleted event family on fact save', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH',
        adoptionPhrase: 'both parents',
      });
      const stale = repo.getFact('ADOP1')!;
      service.deleteFamily(repo.getFamily('F1')!);

      service.updateFact(repo.getFact('ADOP1')!, { ...stale, value: 'edited' });

      expect(repo.getFact('ADOP1')).toMatchObject({
        value: 'edited',
        eventFamilyId: undefined,
        adoptedBy: undefined,
        adoptionPhrase: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps an event family restored by undo on fact save', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP1', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1', adoptedBy: 'BOTH' });
      service.deleteFamily(repo.getFamily('F1')!);
      service.undo();

      const before = repo.getFact('ADOP1')!;
      service.updateFact(before, { ...before, value: 'edited' });

      expect(repo.getFact('ADOP1')).toMatchObject({
        value: 'edited',
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears event-family links when the family is deleted and restores them on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F2',
      });

      service.deleteFamily(repo.getFamily('F2')!);
      expect(repo.getFact('ADOP1')?.eventFamilyId).toBeUndefined();

      service.undo();
      expect(repo.getFact('ADOP1')?.eventFamilyId).toBe('F2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops an event-family link whose family disappeared before the undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F2', partners: [], children: [] });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F2',
      });

      service.deletePerson(repo.getPerson('P1')!);
      // Another writer removes the linked family while P1 is deleted.
      repo.deleteFamily('F2');

      service.undo();
      expect(repo.getPerson('P1')).toBeDefined();
      expect(repo.getFact('ADOP1')?.eventFamilyId).toBeUndefined();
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

  it('rejects redoing a note delete after the note changed', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      repo.insertPerson(person('P1'));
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

  it('checks fact attachments before family redo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({ id: 'FM1', familyId: 'F2', type: 'MARR' });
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
        facts: [{ id: 'RES1', personId: 'P1', type: 'RESI', value: 'Moscow' }],
      });
      const refused = service.redo();
      expect(refused.redoBlocked).toBe(true);
      expect(repo.getPerson('P1')?.sex).toBe('U');
      expect(repo.getPerson('P1')?.facts.map((fact) => fact.id)).toEqual(['RES1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves child-link relations when the flat child list changes', () => {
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
        childLinks: [{ id: 'FC1', childId: 'P2', parent1Relation: 'step', parent2Relation: 'birth' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, children: ['P2', 'P3'] });

      const links = repo.getFamily('F1')?.childLinks ?? [];
      expect(links.find((link) => link.childId === 'P2')).toMatchObject({
        id: 'FC1',
        parent1Relation: 'step',
        parent2Relation: 'birth',
      });
      expect(links.find((link) => link.childId === 'P3')).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps an adoption slot when a new partner shifts the derived order', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, partners: ['P1', 'P2'] });
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('returns names in canonical order', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            givenName: 'Anna',
          },
          {
            id: 'N2',
            givenName: 'Maria',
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
            givenName: 'New',
          },
          ...before.names,
        ],
      });
      // Names are an unordered set: every untyped name sorts lexicographically
      // by its payload, so the insertion position does not matter.
      expect(repo.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N1', 'N2', 'N3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a new child birth defaults when a partner is replaced in the same update', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addPerson(person('X', { sex: 'F' }));
      service.addPerson(person('D'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'X'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L3', personId: 'X' },
        ],
        children: ['C', 'D'],
        childLinks: [
          { id: 'C1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'D1', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      });

      const links = repo.getFamily('F1')?.childLinks ?? [];
      expect(links.find((link) => link.childId === 'D')).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps a mixed empty/birth pair when the partner order changes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('X', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['X', 'B'],
        children: ['C'],
        childLinks: [{ id: 'CL1', childId: 'C', parent2Relation: 'birth' }],
      });
      expect(repo.getFamily('F1')?.partners).toEqual(['X', 'B']);

      const b = repo.getPerson('B')!;
      service.updatePerson(b, { ...b, sex: 'M' });

      expect(repo.getFamily('F1')?.partners).toEqual(['B', 'X']);
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a relation edited while a partner is replaced', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addPerson(person('X', { sex: 'M' }));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'X'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L3', personId: 'X' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'birth' }],
      });

      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves an explicit edit to a parent slot removed in the same save', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'adopted' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A'],
        partnerLinks: [{ id: 'L1', personId: 'A' }],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'foster' }],
      });

      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'foster',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves an equal relation from an absent slot when a partner is added', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'adopted' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'B'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L2', personId: 'B' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'adopted' }],
      });

      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'adopted',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a previously absent parent relation when a partner is added', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'B'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L2', personId: 'B' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });

      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'step',
        parent2Relation: 'foster',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears an empty slot after its parent moved to the other slot', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('X', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['B'],
        partnerLinks: [{ id: 'L2', personId: 'B' }],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'foster',
        parent2Relation: undefined,
      });

      const afterRemoval = repo.getFamily('F1')!;
      service.updateFamily(afterRemoval, {
        ...afterRemoval,
        partners: ['B', 'X'],
        partnerLinks: [
          { id: 'L2', personId: 'B' },
          { id: 'L3', personId: 'X' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'foster' }],
      });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'foster',
        parent2Relation: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('reads an unedited relation from the before snapshot during partner replacement', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addPerson(person('X', { sex: 'F' }));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'birth' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['B', 'X'],
        partnerLinks: [
          { id: 'L2', personId: 'B' },
          { id: 'L3', personId: 'X' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'adopted' }],
      });

      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'adopted',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rekeys an edited existing child relation on redo after a sex change', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['C'],
        childLinks: [{ id: 'CL1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        childLinks: [{ ...before.childLinks![0]!, parent1Relation: 'adopted' }],
      });
      service.undo();
      const second = new GenealogyService(repo, new OpQueue());
      second.updatePerson(repo.getPerson('P1')!, { ...repo.getPerson('P1')!, sex: 'M' });
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');

      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'adopted',
      });
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not copy an edited relation to another parent on redo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: [],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'B'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L2', personId: 'B' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent2Relation: 'adopted' }],
      });
      service.undo();
      const second = new GenealogyService(repo, new OpQueue());
      second.updatePerson(repo.getPerson('A')!, { ...repo.getPerson('A')!, sex: 'X' });

      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('binds inherited relations from unassigned slots to their new parents on redo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: [],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        partners: ['A', 'B'],
        partnerLinks: [
          { id: 'L1', personId: 'A' },
          { id: 'L2', personId: 'B' },
        ],
        children: ['C'],
        childLinks: [{ id: 'C1', childId: 'C', parent1Relation: 'step', parent2Relation: 'foster' }],
      });
      service.undo();
      const second = new GenealogyService(repo, new OpQueue());
      second.updatePerson(repo.getPerson('A')!, { ...repo.getPerson('A')!, sex: 'X' });

      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'foster',
        parent2Relation: 'step',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('creates a default birth link for a newly selected child', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        childLinks: [],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, children: ['P2'] });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        childId: 'P2',
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows a metadata edit on a family with a child link', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: [],
        childLinks: [{ id: 'FC1', childId: 'P2', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        childLinks: [{ ...before.childLinks![0]!, parent1Relation: 'step' }],
      });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        id: 'FC1',
        parent1Relation: 'step',
        parent2Relation: 'birth',
      });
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
      repo.insertPerson(person('P1'));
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
      const source: NewRecord<SourceRecord> = { id: 'S1', title: 'Old title' };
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
  it('remaps an adoption slot when a person edit changes partner order', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');

      const before = repo.getPerson('P2')!;
      service.updatePerson(before, { ...before, sex: 'F' });
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps an adoption slot when a relative op adds a partner', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });

      service.addRelative('parent', 'C', person('P2', { sex: 'M' }));
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
      expect(repo.getPerson('P2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('does not block family redo when only the derived partner order changed', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('P3'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        children: ['P3'],
        childLinks: [{ id: 'FC1', childId: 'P3', parent1Relation: 'step', parent2Relation: 'birth' }],
      });
      service.undo();
      repo.updatePerson({ ...repo.getPerson('P1')!, sex: 'M' });

      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        childId: 'P3',
        parent1Relation: 'birth',
        parent2Relation: 'step',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('replays an adoption marker against the live partner order', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, partners: ['P1', 'P2'] });
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');

      repo.updatePerson({ ...repo.getPerson('P2')!, sex: 'U' });
      const state = service.redo();
      expect(state.redoBlocked).toBeUndefined();
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('normalizes a single-parent adoption marker when a partner is removed', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'WIFE',
      });

      service.deletePerson(repo.getPerson('P1')!);
      expect(repo.getFamily('F1')?.partners).toEqual(['P2']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps an adoption slot on a standalone birth-fact edit', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          sex: 'M',
          facts: [{ id: 'B1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
        }),
      );
      service.addPerson(
        person('P2', {
          sex: 'M',
          facts: [{ id: 'B2', personId: 'P2', type: 'BIRT', date: { kind: 'exact', component: { year: 1950 } } }],
        }),
      );
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });

      const birth = repo.getPerson('P1')!.facts[0]!;
      service.updateFact(birth, {
        ...birth,
        date: { kind: 'exact', component: { year: 1960 } },
      });
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
      service.undo();
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('translates an adoption marker into the restored family order on undo', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'M' }));
      service.addPerson(person('P2', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.deleteFamily(repo.getFamily('F1')!);
      repo.updatePerson({ ...repo.getPerson('P1')!, sex: 'U' });

      service.undo();
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('discovers a partner family created after a person edit was recorded', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'U' }));
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, { ...before, sex: 'M' });

      repo.insertPerson(person('P2', { sex: 'F' }));
      repo.insertPerson(person('C'));
      repo.insertFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      repo.insertFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });

      service.undo();
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('restores an adoption fact against the live order after an external partner edit', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'M' }));
      service.addPerson(person('P2', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.deleteFact(repo.getFact('ADOP1')!);
      repo.updatePerson({ ...repo.getPerson('P1')!, sex: 'U' });

      service.undo();
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('keeps father and mother relations attached to the same parents', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(
        person('P1', {
          sex: 'M',
          facts: [{ id: 'B1', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } }],
        }),
      );
      service.addPerson(
        person('P2', {
          sex: 'F',
          facts: [{ id: 'B2', personId: 'P2', type: 'BIRT', date: { kind: 'exact', component: { year: 1800 } } }],
        }),
      );
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['C'],
        childLinks: [
          {
            id: 'CL1',
            childId: 'C',
            parent1Relation: 'adopted',
            parent2Relation: 'birth',
          },
        ],
      });
      expect(repo.getFamily('F1')?.partners).toEqual(['P1', 'P2']);

      const before = repo.getPerson('P1')!;
      service.updatePerson(before, { ...before, sex: 'F' });
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'adopted',
      });
      service.undo();
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('replays an added adoption fact against the live partner order', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'M' }));
      service.addPerson(person('P2', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: ['C'] });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.undo();
      repo.updatePerson({ ...repo.getPerson('P1')!, sex: 'U' });

      service.redo();
      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getPerson('C')?.facts[0]?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });
  it('rekeys child relations when adding a partner to the family', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson(person('P1', { sex: 'F' }));
      service.addPerson(person('P2', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['P1'],
        children: ['C'],
        childLinks: [{ id: 'CL1', childId: 'C', parent1Relation: 'adopted' }],
      });
      const before = repo.getFamily('F1')!;
      service.updateFamily(before, { ...before, partners: ['P1', 'P2'] });

      expect(repo.getFamily('F1')?.partners).toEqual(['P2', 'P1']);
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        parent1Relation: undefined,
        parent2Relation: 'adopted',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
