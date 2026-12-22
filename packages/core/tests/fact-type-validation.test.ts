import { describe, expect, it } from 'vitest';
import type { FactRecord, PersonRecord, NewRecord } from '@doru/domain';
import { OpQueue } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

const person: NewRecord<PersonRecord> = { id: 'P1', names: [], sex: 'U', facts: [] };

function makeService() {
  const fixture = makeRepo();
  const service = new GenealogyService(fixture.repo, new OpQueue());
  service.addPerson(person);
  return { fixture, service };
}

describe('GenealogyService fact type validation', () => {
  it('rejects a fact without exactly one owner', () => {
    const { fixture, service } = makeService();
    try {
      expect(() => service.addFact({ id: 'F1', type: 'BIRT' })).toThrow(/exactly one owner/);
      expect(() => service.addFact({ id: 'F2', personId: 'P1', familyId: 'F1', type: 'BIRT' })).toThrow(
        /exactly one owner/,
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a type outside the person list', () => {
    const { fixture, service } = makeService();
    try {
      const invalid = { id: 'F1', personId: 'P1', type: 'MARR' } as unknown as FactRecord;
      expect(() => service.addFact(invalid)).toThrow(/not valid for person/);
      expect(fixture.repo.getFact('F1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a type outside the family list', () => {
    const { fixture, service } = makeService();
    try {
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      const invalid = { id: 'F1', familyId: 'F1', type: 'BIRT' } as unknown as FactRecord;
      expect(() => service.addFact(invalid)).toThrow(/not valid for family/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('accepts a negated global event outside the positive owner list', () => {
    const { fixture, service } = makeService();
    try {
      service.addFact({ id: 'F1', personId: 'P1', type: 'MARR', negation: true, value: 'never' });
      expect(fixture.repo.getFact('F1')).toMatchObject({ type: 'MARR', negation: true });

      const fact = fixture.repo.getFact('F1')!;
      service.updateFact(fact, { ...fact, value: 'never married' });
      expect(fixture.repo.getFact('F1')?.value).toBe('never married');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects negation on an attribute', () => {
    const { fixture, service } = makeService();
    try {
      const invalid = { id: 'F1', personId: 'P1', type: 'OCCU', negation: true } as FactRecord;
      expect(() => service.addFact(invalid)).toThrow(/cannot carry a negation/);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects invalid updates and place saves without changing the fact', () => {
    const { fixture, service } = makeService();
    try {
      service.addFact({ id: 'F1', personId: 'P1', type: 'BIRT' });
      const before = fixture.repo.getFact('F1')!;
      const invalid = { ...before, type: 'MARR' } as unknown as FactRecord;
      expect(() => service.updateFact(before, invalid)).toThrow(/not valid for person/);
      expect(fixture.repo.getFact('F1')?.type).toBe('BIRT');

      fixture.repo.insertPlace({ id: 'PL1', place: 'Moscow' });
      expect(() => service.updateFactWithPlace(before, invalid, fixture.repo.getPlace('PL1')!)).toThrow(
        /not valid for person/,
      );
      expect(fixture.repo.getFact('F1')?.type).toBe('BIRT');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
