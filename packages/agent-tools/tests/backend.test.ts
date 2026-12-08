import { describe, expect, it } from 'vitest';
import type { PersonRecord } from '@doru/domain';
import { TreeMcpBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

const ivan: PersonRecord = {
  id: '@I1@',
  names: [
    {
      id: 'N1',
      pieces: [
        { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
        { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
      ],
    },
  ],
  sex: 'M',
  facts: [],
};

describe('TreeMcpBackend', () => {
  it('queries, reports stats, and edits through ops with the agent actor', async () => {
    const fixture = makeAiFixture();
    try {
      const queue = fixture.queue;
      const backend = new TreeMcpBackend(fixture.service);

      fixture.repo.insertPerson(ivan);

      const results = (await backend.invoke('tree_query', { query: 'ivan' })) as PersonRecord[];
      expect(results).toEqual([expect.objectContaining({ id: '@I1@', sex: 'M' })]);
      expect(results[0]?.names[0]?.pieces).toEqual([
        expect.objectContaining({ kind: 'GIVN', value: 'Ivan' }),
        expect.objectContaining({ kind: 'SURN', value: 'Ivanov' }),
      ]);
      expect(await backend.invoke('tree_stats', {})).toEqual({ persons: 1, families: 0 });

      await backend.invoke('tree_edit', {
        op: {
          kind: 'person.add',
          person: { id: '@I2@', names: [], sex: 'U' },
        },
      });
      expect(fixture.repo.countPersons()).toBe(2);
      expect(queue.canUndo()).toBe(true);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('lists everyone when the query is empty or wildcard-only', async () => {
    const fixture = makeAiFixture();
    try {
      fixture.repo.insertPerson(ivan);
      fixture.repo.insertPerson({ id: '@P2@', names: [], sex: 'F', facts: [] });
      const backend = new TreeMcpBackend(fixture.service);

      expect(await backend.invoke('tree_query', {})).toHaveLength(2);
      expect(await backend.invoke('tree_query', { query: '*' })).toHaveLength(2);
      expect(await backend.invoke('tree_query', { query: '  ' })).toHaveLength(2);
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('rejects unknown tools and invalid edits', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new TreeMcpBackend(fixture.service);
      await expect(backend.invoke('nope', {})).rejects.toThrow('Unknown tool');
      await expect(backend.invoke('tree_edit', { op: { kind: 'person.destroy' } })).rejects.toThrow(
        'Unsupported op kind',
      );
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
