import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { doruTools } from '../src';

describe('doruTools', () => {
  it('exposes unique tool names with JSON-schema-compatible zod schemas', () => {
    const names = doruTools.map((definition) => definition.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([
      'tree_query',
      'tree_get',
      'tree_stats',
      'person_add',
      'person_update',
      'tree_add_relative',
      'family_get',
      'fact_add',
      'fact_update',
      'fact_delete',
      'places_query',
      'sources_add',
      'notes_write',
    ]);
    for (const definition of doruTools) {
      expect(definition.description.length).toBeGreaterThan(20);
      expect(() => z.toJSONSchema(definition.schema)).not.toThrow();
    }
  });
});
