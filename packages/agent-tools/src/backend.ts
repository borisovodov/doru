import type { TreeService } from '@doru/core';
import { doruTools, type ToolName } from './tools';
import type { Handler } from './handlers/types';
import { sourcesAdd, notesWrite } from './handlers/evidence';
import { factAdd, factDelete, factUpdate } from './handlers/facts';
import { personAdd, personUpdate, treeAddRelative } from './handlers/people';
import { familyGet, placesQuery, treeGet, treeQuery, treeStats } from './handlers/queries';

const handlers: { [K in ToolName]: Handler<K> } = {
  tree_query: treeQuery,
  tree_get: treeGet,
  tree_stats: treeStats,
  person_add: personAdd,
  person_update: personUpdate,
  tree_add_relative: treeAddRelative,
  family_get: familyGet,
  fact_add: factAdd,
  fact_update: factUpdate,
  fact_delete: factDelete,
  places_query: placesQuery,
  sources_add: sourcesAdd,
  notes_write: notesWrite,
};

const definitions = new Map(doruTools.map((definition) => [definition.name, definition]));

/**
 * The agent-facing tree surface: adapts the MCP/AI tool calls onto the
 * project's `TreeService`. The domain rules live in the service; this class
 * only validates model output (which is untrusted), maps tool arguments and
 * shapes the tool replies. Every entry point — MCP, AI SDK, ACP and tests —
 * goes through the same zod schema validation here.
 */
export class TreeMcpBackend {
  constructor(private readonly service: TreeService) {}

  async invoke(name: string, args: Record<string, unknown> | undefined = {}): Promise<unknown> {
    const definition = definitions.get(name);
    if (definition === undefined) {
      throw new Error(`Unknown tool: ${name}`);
    }
    const parsed = definition.schema.safeParse(args);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue !== undefined && issue.path.length > 0 ? issue.path.join('.') : 'arguments';
      throw new Error(`Invalid arguments for ${name} (${path}): ${issue?.message ?? 'invalid input'}`);
    }
    const handler = handlers[name as ToolName] as (service: TreeService, value: never) => unknown;
    return handler(this.service, parsed.data as never);
  }
}
