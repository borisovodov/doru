import { describe, expect, it } from 'vitest';
import { OpQueue } from '@doru/store';
import { TreeService } from '../src/service/tree';
import { cleanupRepo, makeRepo } from './helpers';

const invalidDate = { kind: 'exact' as const, component: { year: 1900, month: 'FEB', day: 30 } };

function makeService() {
  const fixture = makeRepo();
  return { fixture, service: new TreeService(fixture.repo, new OpQueue()) };
}

describe('TreeService date validation', () => {
  it('rejects invalid dates on fact writes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      expect(() => service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT', date: invalidDate })).toThrow(
        'Invalid date',
      );
      expect(repo.getFact('F1')).toBeUndefined();
      expect(() =>
        service.addPerson({
          id: 'BAD',
          names: [],
          sex: 'U',
          facts: [{ id: 'F1', personId: 'BAD', type: 'BIRT', date: invalidDate }],
        }),
      ).toThrow('Invalid date');
      expect(repo.getPerson('BAD')).toBeUndefined();

      service.addFact({ id: 'F2', personId: 'P1', type: 'BIRT', date: { kind: 'exact', component: { year: 1900 } } });
      const before = repo.getFact('F2')!;
      expect(() => service.updateFact(before, { ...before, date: invalidDate })).toThrow('Invalid date');
      expect(repo.getFact('F2')?.date).toMatchObject({ component: { year: 1900 } });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('validates facts on person aggregate and relative paths', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      const invalidFactDate = { id: 'BAD', personId: 'BAD', type: 'BIRT' as const, date: invalidDate };
      expect(() => service.addPerson({ id: 'BAD', names: [], sex: 'U', facts: [invalidFactDate] })).toThrow(
        'Invalid date',
      );
      expect(repo.getPerson('BAD')).toBeUndefined();

      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      expect(() =>
        service.addRelative('spouse', 'P1', {
          id: 'REL',
          names: [],
          sex: 'U',
          facts: [{ id: 'F1', personId: 'REL', type: 'BIRT', date: invalidDate }],
        }),
      ).toThrow('Invalid date');
      expect(repo.getPerson('REL')).toBeUndefined();

      expect(() =>
        service.addPerson({
          id: 'BAD2',
          names: [],
          sex: 'U',
          facts: [{ id: 'A1', personId: 'BAD2', type: 'ADOP', adoptedBy: 'HUSB' }],
        }),
      ).toThrow('adoptedBy is only valid for a person ADOP fact with an eventFamilyId');
      expect(repo.getPerson('BAD2')).toBeUndefined();

      expect(() =>
        service.updatePerson(repo.getPerson('P1')!, {
          ...repo.getPerson('P1')!,
          facts: [{ id: 'A1', personId: 'P1', type: 'ADOP', adoptedBy: 'HUSB' }],
        }),
      ).toThrow('adoptedBy is only valid for a person ADOP fact with an eventFamilyId');
      expect(repo.getPerson('P1')?.facts).toEqual([]);

      service.addFamily({ id: 'FAM', partners: ['P1'], children: [] });
      service.addFact({
        id: 'A2',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'FAM',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'raised by',
      });
      const before = repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        facts: before.facts.map((fact) => ({ ...fact, type: 'OCCU' as const })),
      });
      expect(repo.getPerson('P1')?.facts[0]).toMatchObject({ type: 'OCCU' });
      expect(repo.getPerson('P1')?.facts[0]?.eventFamilyId).toBeUndefined();
      expect(repo.getPerson('P1')?.facts[0]?.adoptedBy).toBeUndefined();
      expect(repo.getPerson('P1')?.facts[0]?.adoptionPhrase).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('lets unrelated edits retain legacy invalid dates without accepting new ones', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      repo.insertPerson({
        id: 'P1',
        names: [{ id: 'N1', givenName: 'Ivan' }],
        sex: 'U',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT', date: invalidDate }],
      });
      const personBefore = repo.getPerson('P1')!;
      service.updatePerson(personBefore, { ...personBefore, sex: 'M' });
      expect(repo.getPerson('P1')?.sex).toBe('M');
      expect(repo.getPerson('P1')?.facts[0]?.date).toMatchObject({ component: { year: 1900, month: 'FEB', day: 30 } });

      const factBefore = repo.getFact('F1')!;
      service.updateFact(factBefore, { ...factBefore, value: 'edited' });
      expect(repo.getFact('F1')).toMatchObject({ value: 'edited' });
      expect(repo.getFact('F1')?.date).toMatchObject({ component: { year: 1900, month: 'FEB', day: 30 } });
      expect(() =>
        service.updateFact(factBefore, {
          ...factBefore,
          date: { kind: 'exact', component: { year: 1901, month: 'FEB', day: 30 } },
        }),
      ).toThrow('Invalid date');
      service.updateFact(factBefore, {
        ...factBefore,
        date: { kind: 'exact', component: { year: 1900, month: 'FEB', day: 28 } },
      });
      expect(repo.getFact('F1')?.date).toMatchObject({ component: { year: 1900, month: 'FEB', day: 28 } });

      repo.insertSource({ id: 'S1', title: 'Book', publicationDate: invalidDate });
      const source = repo.getSource('S1')!;
      service.updateSource(source, { ...source, title: 'Edited book' });
      expect(repo.getSource('S1')).toMatchObject({ title: 'Edited book' });
      expect(repo.getSource('S1')?.publicationDate).toMatchObject({ component: { day: 30 } });

      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', date: invalidDate });
      const media = repo.getMedia('M1')!;
      service.updateMedia(media, { ...media, title: 'Photo' });
      expect(repo.getMedia('M1')).toMatchObject({ title: 'Photo' });
      expect(repo.getMedia('M1')?.date).toMatchObject({ component: { day: 30 } });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects invalid dates on source and media writes', () => {
    const { fixture, service } = makeService();
    const { repo } = fixture;
    try {
      expect(() => service.addSource({ id: 'S1', title: 'Book', publicationDate: invalidDate })).toThrow(
        'Invalid date',
      );
      expect(repo.getSource('S1')).toBeUndefined();
      service.addSource({ id: 'S2', title: 'Book', publicationDate: { kind: 'exact', component: { year: 1900 } } });
      const source = repo.getSource('S2')!;
      expect(() => service.updateSource(source, { ...source, publicationDate: invalidDate })).toThrow('Invalid date');

      expect(() => service.addMedia({ id: 'M1', path: 'media/a.jpg', date: invalidDate })).toThrow('Invalid date');
      expect(repo.getMedia('M1')).toBeUndefined();
      service.addMedia({ id: 'M2', path: 'media/a.jpg', date: { kind: 'exact', component: { year: 1900 } } });
      const media = repo.getMedia('M2')!;
      expect(() => service.updateMedia(media, { ...media, date: invalidDate })).toThrow('Invalid date');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
