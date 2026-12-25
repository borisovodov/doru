import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { isGenealogyError } from '@doru/domain';
import type { AgentToolBackend } from './backend';
import { SILENT_LOGGER, type Logger } from './log';
import { doruTools } from './tools';

function asText(value: unknown): { content: Array<{ type: 'text'; text: string }> } {
  return {
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
  };
}

function errorCode(error: unknown): string | number {
  if (error instanceof Error) {
    const code = (error as Error & { code?: unknown }).code;
    if (typeof code === 'string' || typeof code === 'number') {
      return code;
    }
    return error.name;
  }
  return 'unknown';
}

/**
 * The Dóru tree as an MCP server: the same toolset the in-app agent uses,
 * served over stdio for ACP agents and external MCP clients. Tool definitions
 * come from the shared `doruTools` list, so both surfaces can never drift
 * apart.
 */
export class DoruMcpServer {
  readonly server: McpServer;
  private readonly logger: Logger;

  constructor(backend: AgentToolBackend, version: string, logger: Logger = SILENT_LOGGER) {
    this.logger = logger;
    this.server = new McpServer({ name: 'doru', version });

    for (const definition of doruTools) {
      this.server.registerTool(
        definition.name,
        {
          description: definition.description,
          inputSchema: definition.schema,
        },
        async (args) => {
          const startedAt = Date.now();
          try {
            // Log only the tool name and timing — never arguments or results,
            // which can contain family data.
            const result = await backend.invoke(definition.name, args as Record<string, unknown>);
            this.logger.debug('mcp: tool ok', { tool: definition.name, durationMs: Date.now() - startedAt });
            return asText(result);
          } catch (error) {
            const durationMs = Date.now() - startedAt;
            const code = errorCode(error);
            if (isGenealogyError(error)) {
              // Domain errors may echo an invalid argument value in their
              // message; keep only the structured code/field in the default
              // log and reserve the raw message for explicit debug logging.
              this.logger.error('mcp: tool failed', {
                tool: definition.name,
                code,
                ...(error.field !== undefined ? { field: error.field } : {}),
                durationMs,
              });
              this.logger.debug('mcp: tool failed detail', {
                tool: definition.name,
                code,
                ...(error.field !== undefined ? { field: error.field } : {}),
                error: error.message,
              });
            } else {
              this.logger.error('mcp: tool failed', {
                tool: definition.name,
                code,
                error: error instanceof Error ? error.message : String(error),
                durationMs,
              });
            }
            throw error;
          }
        },
      );
    }
  }

  async connect(transport: Transport): Promise<void> {
    await this.server.connect(transport);
  }

  async close(): Promise<void> {
    await this.server.close();
  }
}
