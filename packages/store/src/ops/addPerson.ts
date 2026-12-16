import type { PersonRecord, NewRecord } from '@doru/domain';
import { stampStoredRecord } from '@doru/domain';
import type { Op } from './op';

export function addPersonOp(person: NewRecord<PersonRecord>): Op {
  const stored = stampStoredRecord<PersonRecord>(person);
  return {
    id: crypto.randomUUID(),
    kind: 'person.add',
    timestamp: new Date().toISOString(),
    change: { targetType: 'person', targetId: stored.id, kind: 'created' },
    apply(ctx) {
      ctx.repo.insertPerson(stored);
    },
    inverse(ctx) {
      ctx.repo.deletePerson(stored.id);
    },
  };
}
