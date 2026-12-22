import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteRecordRepository } from '@doru/store/internal';
import { GenealogyStore } from '@doru/store';
import type { PersonRecord, NewRecord } from '@doru/domain';

export interface RepoFixture {
  repo: SqliteRecordRepository;
  store: GenealogyStore;
  dir: string;
}

export function makeRepo(): RepoFixture {
  const dir = mkdtempSync(join(tmpdir(), 'doru-db-'));
  const store = GenealogyStore.open(join(dir, 'tree.doru'));
  return { repo: new SqliteRecordRepository(store.db), store, dir };
}

export function cleanupRepo(fixture: RepoFixture): void {
  fixture.store.close();
  rmSync(fixture.dir, { recursive: true, force: true });
}

/**
 * The flat contract of a hydrated person: the names and the facts without
 * their generated detail rows (date ids, link rows). Tests compare against
 * this to keep the renderer-facing shape stable while the storage underneath
 * is normalized.
 */
export function flatPerson(person: NewRecord<PersonRecord>): NewRecord<PersonRecord> {
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = person;
  return {
    ...rest,
    names: person.names.map((name) => ({ ...name })),
    facts: person.facts.map((fact) => ({
      id: fact.id,
      personId: fact.personId,
      familyId: fact.familyId,
      type: fact.type,
      value: fact.value,
      date: fact.date ? { ...fact.date, id: undefined } : undefined,
      placeId: fact.placeId,
    })),
  };
}
