import { describe, expect, it } from 'vitest';
import { OpQueue } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function setup() {
  const fixture = makeRepo();
  const service = new GenealogyService(fixture.repo, new OpQueue());
  service.addPerson({ id: 'C', names: [{ id: 'NC', givenName: 'Child' }], sex: 'U', facts: [] });
  service.addPerson({ id: 'A', names: [{ id: 'NA', givenName: 'Anna' }], sex: 'U', facts: [] });
  service.addPerson({ id: 'B', names: [{ id: 'NB', givenName: 'Boris' }], sex: 'U', facts: [] });
  service.addFamily({ id: 'F1', partners: ['A', 'B'], children: [] });
  service.addFamily({ id: 'F2', partners: ['A', 'B'], children: [] });
  service.addFact({
    id: 'ADOP',
    personId: 'C',
    type: 'ADOP',
    eventFamilyId: 'F1',
    adoptedBy: 'HUSB',
  });
  return { fixture, service };
}

describe('fact adoption binding', () => {
  it('rejects a binding whose requested family was concurrently retargeted', () => {
    const { fixture, service } = setup();
    try {
      const before = fixture.repo.getFact('ADOP')!;
      fixture.repo.updateFact({ ...before, eventFamilyId: 'F2' });
      expect(() => service.updateFact(before, before, { eventFamilyId: 'F1', adopterIds: ['A'] })).toThrow(
        'Event family changed from F1 to F2',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps an intentional same-slot retarget from the record editor', () => {
    const { fixture, service } = setup();
    try {
      const before = fixture.repo.getFact('ADOP')!;
      service.updateFact(before, { ...before, eventFamilyId: 'F2' });
      expect(fixture.repo.getFact('ADOP')).toMatchObject({ eventFamilyId: 'F2', adoptedBy: 'HUSB' });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
