import type { GenealogyService } from '@doru/core';
import { DEFAULT_AGENT_TOOL_LABELS, type AgentToolLabels } from './present';
import { doruTools, type ToolName } from './tools';
import type { Handler } from './handlers/types';
import { updateFamily } from './handlers/family';
import { addFact, deleteFact, updateFact } from './handlers/facts';
import { addPerson, addRelative, updatePerson } from './handlers/people';
import { getFamily, getPerson, getStats, queryPersons } from './handlers/queries';

const handlers: { [K in ToolName]: Handler<K> } = {
  query_persons: queryPersons,
  get_person: getPerson,
  get_stats: getStats,
  add_person: addPerson,
  update_person: updatePerson,
  add_relative: addRelative,
  get_family: getFamily,
  update_family: updateFamily,
  add_fact: addFact,
  update_fact: updateFact,
  delete_fact: deleteFact,
};

const definitions = new Map(doruTools.map((definition) => [definition.name, definition]));

/**
 * The agent-facing tree surface: adapts the MCP/AI tool calls onto the
 * project's `GenealogyService`. The domain rules live in the service; this
 * class only validates model output (which is untrusted), maps tool arguments
 * and shapes the tool replies. Every entry point — MCP, AI SDK, ACP and tests —
 * goes through the same zod schema validation here.
 */
export class AgentToolBackend {
  constructor(
    private readonly service: GenealogyService,
    private readonly labels: AgentToolLabels = DEFAULT_AGENT_TOOL_LABELS,
  ) {}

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
    const handler = handlers[name as ToolName] as (
      service: GenealogyService,
      value: never,
      labels: AgentToolLabels,
    ) => unknown;
    return handler(this.service, parsed.data as never, this.labels);
  }
}
