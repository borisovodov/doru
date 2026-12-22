import { describe, expect, it } from 'vitest';
import type { AgentToolBackend } from '@doru/agent-tools';
import { doruToolSet } from '../src/toolset';

describe('doruToolSet', () => {
  it('registers exactly the new tool names', () => {
    const tools = doruToolSet({} as AgentToolBackend);
    expect(Object.keys(tools)).toEqual([
      'query_persons',
      'get_person',
      'get_stats',
      'add_person',
      'update_person',
      'add_relative',
      'get_family',
      'update_family',
      'add_fact',
      'update_fact',
      'delete_fact',
    ]);
    for (const name of Object.keys(tools)) {
      expect(name).not.toMatch(/^(?:tree_|person_|family_|fact_)/);
    }
  });
});
