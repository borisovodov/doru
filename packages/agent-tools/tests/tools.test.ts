import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { doruTools, SYSTEM_PROMPT } from '../src';

describe('doruTools', () => {
  it('exposes unique tool names with JSON-schema-compatible zod schemas', () => {
    const names = doruTools.map((definition) => definition.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([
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
    for (const definition of doruTools) {
      expect(definition.description.length).toBeGreaterThan(20);
      const schema = z.toJSONSchema(definition.schema) as Record<string, unknown>;
      expect(schema['additionalProperties']).toBe(false);
    }
    const oldPrefix =
      /\b(?:tree_\w+|person_(?:add|update)|family_(?:get|update)|fact_(?:add|update|delete)|tree_query|tree_get|tree_stats|tree_add_relative)\b/;
    for (const definition of doruTools) {
      expect(definition.name).toMatch(/^[a-zA-Z0-9_-]+$/);
      expect(definition.name).not.toMatch(oldPrefix);
    }
    expect(SYSTEM_PROMPT).toContain('query_persons');
    expect(SYSTEM_PROMPT).not.toMatch(oldPrefix);
  });
});
