import { describe, expect, it } from 'vitest';
import { foldCase } from '@doru/domain';
import { cleanupRepo, makeRepo } from './helpers';

describe('name pieces', () => {
  it('stores every GEDCOM piece kind in order and hydrates it back', () => {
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
            pieces: [
              { id: 'A', kind: 'NPFX', value: 'Dr.', position: 0 },
              { id: 'B', kind: 'GIVN', value: 'Maria', position: 1 },
              { id: 'C', kind: 'GIVN', value: 'Elisabeth', position: 2 },
              { id: 'D', kind: 'SPFX', value: 'von', position: 3 },
              { id: 'E', kind: 'SURN', value: 'Petrova', position: 4 },
              { id: 'F', kind: 'NSFX', value: 'Jr.', position: 5 },
              { id: 'G', kind: 'NICK', value: 'Masha', position: 6 },
            ],
          },
        ],
        facts: [],
      });

      const name = fixture.repo.getPerson('P1')!.names[0]!;
      expect(name.type).toBe('other');
      expect(name.typePhrase).toBe('Name at court');
      expect(name.pieces.map((piece) => [piece.kind, piece.value])).toEqual([
        ['NPFX', 'Dr.'],
        ['GIVN', 'Maria'],
        ['GIVN', 'Elisabeth'],
        ['SPFX', 'von'],
        ['SURN', 'Petrova'],
        ['NSFX', 'Jr.'],
        ['NICK', 'Masha'],
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('folds the Greek final sigma for caseless matching', () => {
    expect(foldCase('ΚΟΣ')).toBe('κοσ');
    expect(foldCase('ΚΟΣΜΑΣ')).toBe('κοσμασ');
  });
});
