import { describe, expect, it } from 'vitest';
import { cleanupRepo, makeRepo } from './helpers';

describe('schema v3 extra structures', () => {
  it('round-trips person vendor fields and family link details', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({
        id: 'P1',
        sex: 'F',
        names: [
          {
            id: 'N1',
            patronymic: 'Ivanovna',
            givenName: 'Anna',
            surname: 'Petrova',
          },
        ],
        facts: [],
      });
      repo.insertPerson({
        id: 'P2',
        sex: 'U',
        names: [],
        facts: [],
      });
      repo.insertFamily({
        id: 'F1',
        partners: ['P1'],
        children: ['P2'],
        partnerLinks: [
          {
            id: 'PL1',
            personId: 'P1',
          },
        ],
        childLinks: [{ id: 'CL1', childId: 'P2', parent1Relation: 'step', parent2Relation: 'birth' }],
      });

      expect(repo.getPerson('P1')?.names[0]).toMatchObject({
        patronymic: 'Ivanovna',
      });
      expect(repo.getFamily('F1')?.partnerLinks?.[0]).toMatchObject({
        personId: 'P1',
      });
      expect(repo.getFamily('F1')?.childLinks?.[0]).toMatchObject({
        childId: 'P2',
        parent1Relation: 'step',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips place details, fact periods and source citations', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPlace({ id: 'PL2', place: 'Russia' });
      repo.insertPlace({
        id: 'PL1',
        place: 'Tula',
        municipality: 'Tula Oblast',
        country: 'Russia',
      });

      repo.insertPerson({ id: 'P1', sex: 'U', names: [], facts: [] });
      repo.insertFact({
        id: 'E1',
        personId: 'P1',
        type: 'RESI',
        date: { kind: 'range', component: { year: 1910 }, end: { year: 1920 } },
        placeId: 'PL2',
        agency: 'registry',
        religiousAffiliation: 'orthodox',
        cause: 'none',
      });
      repo.insertSource({
        id: 'S1',
        title: 'Register',
        publicationPlace: 'Tula',
      });
      repo.insertCitation({
        id: 'C1',
        sourceId: 'S1',
        targetType: 'person',
        targetId: 'P1',
        page: 'p. 1',
        quality: 3,
        text: 'extract',
      });

      expect(repo.getPlace('PL1')).toMatchObject({
        place: 'Tula',
        municipality: 'Tula Oblast',
        country: 'Russia',
      });
      expect(repo.getPerson('P1')?.facts[0]).toMatchObject({
        date: expect.objectContaining({ kind: 'range', end: { year: 1920 } }),
        placeId: 'PL2',
        agency: 'registry',
        religiousAffiliation: 'orthodox',
        cause: 'none',
      });
      expect(repo.getSource('S1')).toMatchObject({
        publicationPlace: 'Tula',
      });
      expect(repo.getCitation('C1')).toMatchObject({
        page: 'p. 1',
        quality: 3,
        text: 'extract',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
