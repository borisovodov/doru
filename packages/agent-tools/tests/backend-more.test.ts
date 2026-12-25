import { describe, expect, it } from 'vitest';
import type { GenealogyService } from '@doru/core';
import { AgentToolBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

describe('AgentToolBackend update_family race', () => {
  it('throws a structured not-found domain error if the family disappears after the edit', async () => {
    const service = {
      updateFamilyMembers: () => undefined,
      getFamily: () => undefined,
    } as unknown as GenealogyService;
    const backend = new AgentToolBackend(service);
    const error: unknown = await backend
      .invoke('update_family', { familyId: 'SECRET_FAMILY_ID' })
      .catch((err: unknown) => err);
    expect(error).toMatchObject({ name: 'GenealogyError', code: 'not-found', field: 'familyId' });
    expect((error as Error).message).toContain('SECRET_FAMILY_ID');
  });
});

describe('AgentToolBackend facts', () => {
  it('add_fact and update_fact manage places as reusable place records', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [{ id: 'N1', givenName: 'Ivan' }], sex: 'M', facts: [] });
      const backend = new AgentToolBackend(service);

      const first = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        date: '15 AUG 1988',
        place: 'Самара',
      })) as { fact: { id: string; date?: string; place?: string; value?: string } };
      expect(first.fact).toMatchObject({ date: '15 AUG 1988', place: 'Самара' });
      expect(first.fact.value).toBeUndefined();
      const places = service.listPlaces();
      expect(places).toHaveLength(1);
      expect(places[0]).toMatchObject({ place: 'Самара' });
      const samaraId = places[0]!.id;
      expect(repo.getFact(first.fact.id)?.placeId).toBe(samaraId);
      expect(first.fact).not.toHaveProperty('placeId');

      // The same place text (case-insensitive) reuses the existing place.
      const second = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'RESI',
        place: 'самара',
      })) as { fact: { id: string; place?: string } };
      expect(second.fact.place).toBe('Самара');
      expect(service.listPlaces()).toHaveLength(1);
      expect(repo.getFact(second.fact.id)?.placeId).toBe(samaraId);

      // Changing to a new place creates one new place; clearing keeps it.
      const updated = (await backend.invoke('update_fact', {
        factId: first.fact.id,
        place: 'Тольятти',
        value: 'city',
      })) as { fact: { place?: string; value?: string } };
      expect(updated.fact).toMatchObject({ place: 'Тольятти', value: 'city' });
      expect(service.listPlaces()).toHaveLength(2);
      expect(repo.getFact(first.fact.id)?.placeId).not.toBe(samaraId);
      const tolyattiId = repo.getFact(first.fact.id)?.placeId;

      const cleared = (await backend.invoke('update_fact', {
        factId: first.fact.id,
        place: null,
      })) as { fact: { value?: string } };
      expect(cleared.fact).not.toHaveProperty('place');
      expect(repo.getFact(first.fact.id)?.placeId).toBeUndefined();
      expect(repo.getFact(first.fact.id)?.value).toBe('city');
      expect(service.getPlace(tolyattiId!)).toBeDefined();

      const person = (await backend.invoke('get_person', { personId: 'P1' })) as {
        person: { facts: Array<{ id: string; place?: string }> };
      };
      expect(person.person.facts.find((fact) => fact.id === second.fact.id)?.place).toBe('Самара');

      // Adding a fact with a new place is one undo step.
      const added = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'OCCU',
        place: 'Москва',
      })) as { fact: { id: string } };
      expect(service.listPlaces()).toHaveLength(3);
      service.undo();
      expect(repo.getFact(added.fact.id)).toBeUndefined();
      expect(service.listPlaces()).toHaveLength(2);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('add_fact captures dates, values and metadata for persons and families', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [{ id: 'N1', givenName: 'Ivan' }], sex: 'M', facts: [] });
      const backend = new AgentToolBackend(service);

      const first = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        date: 'ABT 1923',
        value: 'village',
        agency: 'Parish',
        cause: 'birth',
        religiousAffiliation: 'orthodox',
        negation: false,
      })) as { ok: boolean; fact: { id: string; type: string; date?: string; value?: string; agency?: string } };
      expect(first.ok).toBe(true);
      expect(first.fact).toMatchObject({
        type: 'BIRT',
        date: 'ABT 1923',
        value: 'village',
        agency: 'Parish',
      });
      expect(first.fact).not.toHaveProperty('place');
      const stored = repo.getFact(first.fact.id)!;
      expect(stored).toMatchObject({
        personId: 'P1',
        type: 'BIRT',
        value: 'village',
        agency: 'Parish',
        cause: 'birth',
        religiousAffiliation: 'orthodox',
      });
      expect(stored.date).toMatchObject({
        kind: 'about',
        component: { year: 1923 },
      });

      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      const marriage = (await backend.invoke('add_fact', {
        ownerType: 'family',
        ownerId: 'F1',
        type: 'MARR',
        date: '12 MAR 1890',
      })) as { fact: { id: string; date?: string } };
      expect(marriage.fact.date).toBe('12 MAR 1890');
      expect(repo.getFact(marriage.fact.id)).toMatchObject({ familyId: 'F1', type: 'MARR' });

      const negated = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'DEAT',
        negation: true,
      })) as { fact: { id: string; type: string; negation?: boolean } };
      expect(negated.fact).toMatchObject({ type: 'DEAT', negation: true });
      expect(repo.getFact(negated.fact.id)).toMatchObject({ negation: true });

      await expect(
        backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'BIRT',
          date: 'sometime in spring',
        }),
      ).rejects.toThrow('Invalid date');
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'NOT_A_TAG' }),
      ).rejects.toThrow('fact type NOT_A_TAG is not valid for person facts');
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'missing', type: 'BIRT' }),
      ).rejects.toThrow('Person not found: missing');
      await expect(
        backend.invoke('add_fact', { ownerType: 'family', ownerId: 'missing', type: 'MARR' }),
      ).rejects.toThrow('Family not found: missing');
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'OCCU', negation: true }),
      ).rejects.toThrow('fact type OCCU cannot carry a negation');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('add_fact parses the accepted date text forms', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      const backend = new AgentToolBackend(service);
      const cases: Array<[string, string]> = [
        ['1890', '1890'],
        ['1890-05-06', '6 MAY 1890'],
        ['12.03.1890', '12 MAR 1890'],
        ['MAR 1890', 'MAR 1890'],
        ['12 MAR 1890', '12 MAR 1890'],
        ['около 1923', 'ABT 1923'],
        ['до 1850', 'BEF 1850'],
        ['после 1850', 'AFT 1850'],
        ['~1900', 'ABT 1900'],
        ['EST 1890', 'EST 1890'],
        ['CAL 1890', 'CAL 1890'],
        ['BET 1890 AND 1900', 'BET 1890 AND 1900'],
        ['FROM 1890 TO 1900', 'FROM 1890 TO 1900'],
        ['TO 1900', 'TO 1900'],
        ['12 марта 1890', '12 MAR 1890'],
      ];
      for (const [input, expected] of cases) {
        const result = (await backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'CENS',
          date: input,
        })) as { fact: { id: string; date?: string } };
        expect(result.fact.date).toBe(expected);
      }
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'CENS', date: '1890-13' }),
      ).rejects.toThrow('invalid month 13');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('update_fact patches fields and clears nullable values', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFact({
        id: 'FACT1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact', component: { year: 1900 } },
        value: 'old',
      });
      const backend = new AgentToolBackend(service);

      const updated = (await backend.invoke('update_fact', {
        factId: 'FACT1',
        date: '1899-05-06',
        value: 'new',
        agency: 'Archive',
      })) as { ok: boolean; fact: { id: string; date?: string; value?: string; agency?: string } };
      expect(updated.fact).toMatchObject({
        id: 'FACT1',
        date: '6 MAY 1899',
        value: 'new',
        agency: 'Archive',
      });
      const stored = repo.getFact('FACT1')!;
      expect(stored.date).toMatchObject({ kind: 'exact', component: { year: 1899, month: 'MAY', day: 6 } });

      await backend.invoke('update_fact', { factId: 'FACT1', date: null, value: '' });
      const cleared = repo.getFact('FACT1')!;
      expect(cleared.date).toBeUndefined();
      expect(cleared.value).toBeUndefined();
      expect(cleared.agency).toBe('Archive');

      await backend.invoke('update_fact', { factId: 'FACT1', type: 'DEAT', negation: true });
      expect(repo.getFact('FACT1')).toMatchObject({ type: 'DEAT', negation: true });
      await backend.invoke('update_fact', { factId: 'FACT1', negation: false });
      expect(repo.getFact('FACT1')?.negation).toBeUndefined();
      await expect(backend.invoke('update_fact', { factId: 'FACT1', type: 'MARR' })).rejects.toThrow(
        'fact type MARR is not valid for person facts',
      );
      expect(repo.getFact('FACT1')).toMatchObject({ type: 'DEAT' });
      expect(repo.getFact('FACT1')?.negation).toBeUndefined();

      await expect(backend.invoke('update_fact', { factId: 'missing', value: 'x' })).rejects.toThrow(
        'Fact not found: missing',
      );
      await expect(backend.invoke('update_fact', { factId: 'FACT1', date: 'not a date' })).rejects.toThrow(
        'Invalid date',
      );
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('round-trips calendars and clears adoption metadata when the fact type changes', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({
        id: 'JUL1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact', calendar: 'julian', component: { year: 1890, month: 'MAR', day: 12 } },
      });
      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'custom',
      });
      const backend = new AgentToolBackend(service);

      const person = (await backend.invoke('get_person', { personId: 'P1' })) as {
        person: { facts: Array<{ id: string; date?: string }> };
      };
      expect(person.person.facts.find((fact) => fact.id === 'JUL1')?.date).toBe('[julian] 12 MAR 1890');
      await backend.invoke('update_fact', { factId: 'JUL1', date: '[julian] 12 MAR 1890' });
      expect(repo.getFact('JUL1')?.date).toMatchObject({
        calendar: 'julian',
        component: { year: 1890, month: 'MAR', day: 12 },
      });

      await backend.invoke('update_fact', { factId: 'ADOP1', type: 'OCCU', value: 'farmer' });
      const changed = repo.getFact('ADOP1')!;
      expect(changed).toMatchObject({ type: 'OCCU', value: 'farmer' });
      expect(changed.adoptedBy).toBeUndefined();
      expect(changed.adoptionPhrase).toBeUndefined();
      expect(changed.eventFamilyId).toBeUndefined();

      const extension = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        date: '[_FOO] 32 _BAR 1234',
      })) as { fact: { id: string; date?: string } };
      expect(extension.fact.date).toBe('[_FOO] 32 _BAR 1234');
      expect(repo.getFact(extension.fact.id)?.date).toMatchObject({
        kind: 'exact',
        calendar: '_FOO',
        component: { year: 1234, month: '_BAR', day: 32 },
      });
      const extensionRead = (await backend.invoke('get_person', { personId: 'P1' })) as {
        person: { facts: Array<{ id: string; date?: string }> };
      };
      expect(extensionRead.person.facts.find((fact) => fact.id === extension.fact.id)?.date).toBe(
        '[_FOO] 32 _BAR 1234',
      );
      await backend.invoke('update_fact', {
        factId: extension.fact.id,
        date: '[_FOO] 32 _BAR 1234',
        value: 'kept',
      });
      expect(repo.getFact(extension.fact.id)).toMatchObject({
        value: 'kept',
        date: { calendar: '_FOO', component: { year: 1234, month: '_BAR', day: 32 } },
      });

      const hebrew = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        date: '[hebrew] 5783-07-01',
      })) as { fact: { id: string; date?: string } };
      expect(hebrew.fact.date).toBe('[hebrew] 1 NSN 5783');
      expect(repo.getFact(hebrew.fact.id)?.date).toMatchObject({
        kind: 'exact',
        calendar: 'hebrew',
        component: { year: 5783, month: 'NSN', day: 1 },
      });
    } finally {
      cleanupAiFixture(fixture);
    }
  });
  it('delete_fact removes a fact and leaves undo to the service', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFact({ id: 'FACT1', personId: 'P1', type: 'BIRT' });
      service.addNote({ id: 'NOTE1', text: 'evidence', targetType: 'fact', targetId: 'FACT1' });
      const backend = new AgentToolBackend(service);

      expect(await backend.invoke('delete_fact', { factId: 'FACT1' })).toEqual({ ok: true, id: 'FACT1' });
      expect(repo.getFact('FACT1')).toBeUndefined();
      expect(repo.listNotesFor('fact', 'FACT1')).toEqual([]);

      service.undo();
      expect(repo.getFact('FACT1')).toBeDefined();
      expect(repo.listNotesFor('fact', 'FACT1').map((note) => note.id)).toEqual(['NOTE1']);

      await expect(backend.invoke('delete_fact', { factId: 'missing' })).rejects.toThrow('Fact not found: missing');
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});

describe('AgentToolBackend adoption metadata', () => {
  it('sets, reads and clears adoption/event-family fields on fact tools', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'P1', names: [{ id: 'N1', givenName: 'Ivan' }], sex: 'M', facts: [] });
      repo.insertPerson({ id: 'P2', names: [{ id: 'N2', givenName: 'Maria' }], sex: 'F', facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1', 'P2'], children: [] });
      const family = service.getFamily('F1')!;
      const [first, second] = family.partners;
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      const firstLink = family.partnerLinks!.find((link) => link.personId === first)!.id;
      const backend = new AgentToolBackend(service);

      const added = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedByPersonIds: [first],
        adoptionPhrase: 'raised by',
      })) as { fact: { id: string; eventFamilyId?: string; adoptedBy?: string; adoptionPhrase?: string } };
      expect(added.fact).toMatchObject({
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'raised by',
      });
      expect(repo.getFact(added.fact.id)).toMatchObject({
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'raised by',
      });
      const read = (await backend.invoke('get_person', { personId: 'P1' })) as {
        person: { facts: Array<{ id: string; eventFamilyId?: string; adoptedBy?: string; adoptionPhrase?: string }> };
      };
      expect(read.person.facts.find((fact) => fact.id === added.fact.id)).toMatchObject({
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'raised by',
      });

      const birth = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'P1',
        type: 'BIRT',
        eventFamilyId: 'F1',
      })) as { fact: { id: string; eventFamilyId?: string } };
      expect(repo.getFact(birth.fact.id)).toMatchObject({ type: 'BIRT', eventFamilyId: 'F1' });

      const wife = (await backend.invoke('update_fact', {
        factId: added.fact.id,
        adoptedByPersonIds: [second],
      })) as { fact: { adoptedBy?: string } };
      expect(wife.fact.adoptedBy).toBe('WIFE');

      const updated = (await backend.invoke('update_fact', {
        factId: added.fact.id,
        adoptedByPersonIds: [first, second],
        adoptionPhrase: 'both parents',
      })) as { fact: { adoptedBy?: string; adoptionPhrase?: string } };
      expect(updated.fact).toMatchObject({ adoptedBy: 'BOTH', adoptionPhrase: 'both parents' });

      await backend.invoke('update_fact', { factId: added.fact.id, adoptedByPersonIds: null, adoptionPhrase: '' });
      expect(repo.getFact(added.fact.id)).toMatchObject({ eventFamilyId: 'F1' });
      expect(repo.getFact(added.fact.id)?.adoptedBy).toBeUndefined();
      expect(repo.getFact(added.fact.id)?.adoptionPhrase).toBeUndefined();

      await expect(
        backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'ADOP',
          adoptedByPersonIds: [first],
        }),
      ).rejects.toThrow('adoptedByPersonIds requires an eventFamilyId');
      await expect(
        backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'ADOP',
          eventFamilyId: 'F1',
          adoptedByPersonIds: ['missing-person'],
        }),
      ).rejects.toThrow('Adopter is not a current partner of family F1');
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'OCCU', eventFamilyId: 'F1' }),
      ).rejects.toThrow('eventFamilyId is only valid for a person ADOP, BIRT or CHR fact');
      await expect(
        backend.invoke('add_fact', { ownerType: 'family', ownerId: 'F1', type: 'MARR', eventFamilyId: 'F1' }),
      ).rejects.toThrow('eventFamilyId is only valid for a person ADOP, BIRT or CHR fact');
      await expect(
        backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'BIRT', eventFamilyId: 'missing' }),
      ).rejects.toThrow('Family not found: missing');
      await expect(
        backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P1',
          type: 'BIRT',
          eventFamilyId: 'F1',
          adoptedByPersonIds: [first],
        }),
      ).rejects.toThrow('adoptedByPersonIds is only valid for a person ADOP fact');
      await expect(backend.invoke('update_fact', { factId: birth.fact.id, eventFamilyId: 'missing' })).rejects.toThrow(
        'Family not found: missing',
      );
      await expect(
        backend.invoke('update_fact', { factId: birth.fact.id, adoptedByPersonIds: [first] }),
      ).rejects.toThrow('adoptedByPersonIds is only valid for a person ADOP fact');

      await backend.invoke('update_fact', { factId: added.fact.id, eventFamilyId: null });
      expect(repo.getFact(added.fact.id)?.eventFamilyId).toBeUndefined();

      await backend.invoke('update_fact', {
        factId: birth.fact.id,
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedByPersonIds: [first],
      });
      expect(repo.getFact(birth.fact.id)).toMatchObject({ adoptedBy: 'HUSB' });

      service.updateFamilyMembers('F1', {
        removePartners: [{ personId: first!, linkId: firstLink }],
      });
      await expect(
        backend.invoke('add_fact', {
          ownerType: 'person',
          ownerId: 'P2',
          type: 'ADOP',
          eventFamilyId: 'F1',
          adoptedByPersonIds: [first],
        }),
      ).rejects.toThrow('Adopter is not a current partner of family F1');
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('clears a family-scoped adoption phrase when retargeting and explicitly clearing the adopter', async () => {
    const fixture = makeAiFixture();
    try {
      const { repo, service } = fixture;
      repo.insertPerson({ id: 'C', names: [{ id: 'NC', givenName: 'Child' }], sex: 'U', facts: [] });
      repo.insertPerson({ id: 'A', names: [{ id: 'NA', givenName: 'Anna' }], sex: 'U', facts: [] });
      repo.insertPerson({ id: 'B', names: [{ id: 'NB', givenName: 'Boris' }], sex: 'U', facts: [] });
      service.addFamily({ id: 'F1', partners: ['A', 'B'], children: [] });
      service.addFamily({ id: 'F2', partners: ['A', 'B'], children: [] });
      const backend = new AgentToolBackend(service);
      const added = (await backend.invoke('add_fact', {
        ownerType: 'person',
        ownerId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedByPersonIds: ['A'],
        adoptionPhrase: 'old phrase',
      })) as { fact: { id: string } };
      expect(repo.getFact(added.fact.id)).toMatchObject({ adoptedBy: 'HUSB', adoptionPhrase: 'old phrase' });

      await backend.invoke('update_fact', {
        factId: added.fact.id,
        eventFamilyId: 'F2',
        adoptedByPersonIds: null,
      });
      expect(repo.getFact(added.fact.id)).toMatchObject({ eventFamilyId: 'F2' });
      expect(repo.getFact(added.fact.id)?.adoptedBy).toBeUndefined();
      expect(repo.getFact(added.fact.id)?.adoptionPhrase).toBeUndefined();
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
