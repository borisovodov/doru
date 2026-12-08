import { describe, expect, it } from 'vitest';
import type { PlaceRecord } from '@doru/domain';
import { placeName } from '@doru/domain';
import { cleanupRepo, makeRepo } from './helpers';

const moscow: PlaceRecord = {
  id: 'PL1',
  place: 'Moscow',
  country: 'Russia',
  latitude: 55.7558,
  longitude: 37.6173,
};

describe('placeName', () => {
  it('joins the non-empty fields in fixed order', () => {
    expect(placeName(undefined)).toBe('');
    expect(placeName({ id: 'P1', place: '' })).toBe('');
    expect(placeName(moscow)).toBe('Moscow, Russia');
    expect(placeName({ id: 'P2', place: 'Tula', municipality: 'Tula', county: 'Tula Oblast' })).toBe(
      'Tula, Tula, Tula Oblast',
    );
  });
});

describe('PlaceRepo', () => {
  it('round-trips the flat place fields', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPlace(moscow);

      const read = repo.getPlace('PL1');
      expect(read).toEqual({
        id: 'PL1',
        place: 'Moscow',
        country: 'Russia',
        latitude: 55.7558,
        longitude: 37.6173,
      });

      repo.updatePlace({
        ...moscow,
        country: 'Россия',
      });
      const updated = repo.getPlace('PL1')!;
      expect(updated.country).toBe('Россия');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('detaches facts when the place is deleted', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPlace(moscow);
      repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
            ],
          },
        ],
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            tag: 'BIRT',
            date: { kind: 'exact', component: { year: 1923 } },
            placeId: 'PL1',
          },
        ],
      });

      expect(repo.deletePlace('PL1')).toBe(true);
      const facts = repo.listFactsForPerson('P1');
      expect(facts[0]?.placeId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });
});
