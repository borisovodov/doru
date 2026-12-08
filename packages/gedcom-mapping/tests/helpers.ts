import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteTreeRepository, TreeStore } from '@doru/store';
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
  return name[FIELD_OF[kind]] as string | undefined;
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
