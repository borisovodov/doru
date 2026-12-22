import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GenealogyService } from '@doru/core';
import { OpQueue, SqliteRecordRepository } from '@doru/store/internal';
import { GenealogyStore } from '@doru/store';

export interface AiFixture {
  repo: SqliteRecordRepository;
  queue: OpQueue;
  service: GenealogyService;
  store: GenealogyStore;
  dir: string;
}

export function makeAiFixture(): AiFixture {
  const dir = mkdtempSync(join(tmpdir(), 'doru-ai-'));
  const store = GenealogyStore.open(join(dir, 'tree.doru'));
  const repo = new SqliteRecordRepository(store.db);
  const queue = new OpQueue();
  return { repo, queue, service: new GenealogyService(repo, queue), store, dir };
}

export function cleanupAiFixture(fixture: AiFixture): void {
  fixture.store.close();
  rmSync(fixture.dir, { recursive: true, force: true });
}
