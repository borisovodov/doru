import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteRecordRepository } from '@doru/store/internal';
import { GenealogyStore } from '@doru/store';
import { createGenealogyService, type GenealogyService } from '@doru/core';
import type { PersonName } from '@doru/domain';

type NameFieldKind = 'NPFX' | 'GIVN' | 'NICK' | 'SPFX' | 'SURN' | 'NSFX';

const FIELD_OF: Record<NameFieldKind, keyof PersonName> = {
  NPFX: 'namePrefix',
  GIVN: 'givenName',
  NICK: 'nickname',
  SPFX: 'surnamePrefix',
  SURN: 'surname',
  NSFX: 'nameSuffix',
};

/** The first stored value for a GEDCOM kind, as the old piece helper did. */
export function nameField(name: PersonName, kind: NameFieldKind): string | undefined {
  return name[FIELD_OF[kind]];
}

/** Every stored value for a GEDCOM kind; GIVN carries given and middle. */
export function nameFieldValues(name: PersonName, kind: NameFieldKind): string[] {
  if (kind === 'GIVN') {
    return [name.givenName, name.middleName].filter((value): value is string => value !== undefined);
  }
  const value = name[FIELD_OF[kind]];
  return typeof value === 'string' ? [value] : [];
}

export interface RepoFixture {
  repo: SqliteRecordRepository;
  service: GenealogyService;
  store: GenealogyStore;
  dir: string;
}

export function makeRepo(): RepoFixture {
  const dir = mkdtempSync(join(tmpdir(), 'doru-db-'));
  const store = GenealogyStore.open(join(dir, 'tree.doru'));
  const repo = new SqliteRecordRepository(store.db);
  return { repo, service: createGenealogyService(store), store, dir };
}

export function cleanupRepo(fixture: RepoFixture): void {
  fixture.store.close();
  rmSync(fixture.dir, { recursive: true, force: true });
}
