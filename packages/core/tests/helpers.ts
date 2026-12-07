import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteTreeRepository, TreeStore } from '@doru/store';
import type { PersonRecord } from '@doru/domain';

export interface RepoFixture {
  repo: SqliteTreeRepository;
  store: TreeStore;
  dir: string;
}

export function makeRepo(): RepoFixture {
  const dir = mkdtempSync(join(tmpdir(), 'doru-db-'));
  const store = TreeStore.open(join(dir, 'tree.doru'));
  return { repo: new SqliteTreeRepository(store.db), store, dir };
}

export function cleanupRepo(fixture: RepoFixture): void {
  fixture.store.close();
  rmSync(fixture.dir, { recursive: true, force: true });
}

/**
 * The flat contract of a hydrated person: the piece fields and the facts
 * without their generated detail rows (date ids, name parts, link rows).
 * Tests compare against this to keep the renderer-facing shape stable while
 * the storage underneath is normalized.
 */
export function flatPerson(person: PersonRecord): PersonRecord {
  return {
    ...person,
    names: person.names.map((name) => ({
      id: name.id,
      full: name.full,
      given: name.given,
      surname: name.surname,
      surnamePrefix: name.surnamePrefix,
      nickname: name.nickname,
      prefix: name.prefix,
      suffix: name.suffix,
      type: name.type,
    })),
    facts: person.facts.map((fact) => ({
      id: fact.id,
      personId: fact.personId,
      familyId: fact.familyId,
      tag: fact.tag,
      type: fact.type,
      value: fact.value,
      date: fact.date ? { ...fact.date, id: undefined } : undefined,
      placeId: fact.placeId,
    })),
  };
}
