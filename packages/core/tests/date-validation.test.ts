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
