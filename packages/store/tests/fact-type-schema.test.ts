import { describe, expect, it } from 'vitest';
import { cleanupRepo, makeRepo } from './helpers';

describe('fact type schema', () => {
  it('stores exactly one fact type column and no subtype column', () => {
    const fixture = makeRepo();
    try {
      const columns = fixture.store.db.prepare('PRAGMA table_info(fact)').all() as Array<{ name: string }>;
      const names = columns.map((column) => column.name);
      expect(names).toContain('type');
      expect(names).not.toContain('tag');
      expect(names.filter((name) => name === 'type')).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
