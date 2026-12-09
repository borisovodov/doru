import { describe, expect, it } from 'vitest';
import { foldCase } from '@doru/domain';
import { cleanupRepo, makeRepo } from './helpers';

describe('person names', () => {
  it('stores every structured name field and hydrates it back', () => {
    const fixture = makeRepo();
    try {
      fixture.repo.insertPerson({
        id: 'P1',
        sex: 'U',
        names: [
          {
            id: 'N1',
            type: 'other',
            typePhrase: 'Name at court',
            namePrefix: 'Dr.',
            givenName: 'Maria',
            middleName: 'Elisabeth',
            surnamePrefix: 'von',
            surname: 'Petrova',
            nameSuffix: 'Jr.',
            nickname: 'Masha',
          },
        ],
        facts: [],
      });

      const name = fixture.repo.getPerson('P1')!.names[0]!;
      expect(name.type).toBe('other');
      expect(name.typePhrase).toBe('Name at court');
      expect(name).toMatchObject({
        namePrefix: 'Dr.',
        givenName: 'Maria',
        middleName: 'Elisabeth',
        surnamePrefix: 'von',
        surname: 'Petrova',
        nameSuffix: 'Jr.',
        nickname: 'Masha',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('folds the Greek final sigma for caseless matching', () => {
    expect(foldCase('ΚΟΣ')).toBe('κοσ');
    expect(foldCase('ΚΟΣΜΑΣ')).toBe('κοσμασ');
  });
});
