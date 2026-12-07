import { jsonSchema, tool, type JSONSchema7, type ToolSet } from 'ai';
import { z } from 'zod';
import { doruTools, type TreeMcpBackend } from '@doru/agent-tools';

/** Builds the AI SDK tool set for the in-app agent from the shared definitions. */
export function doruToolSet(backend: TreeMcpBackend): ToolSet {
  return Object.fromEntries(
    doruTools.map((definition) => [
      definition.name,
      tool({
        description: definition.description,
        inputSchema: jsonSchema(z.toJSONSchema(z.object(definition.inputSchema)) as unknown as JSONSchema7),
        execute: async (args) => backend.invoke(definition.name, (args as Record<string, unknown> | undefined) ?? {}),
      }),
    ]),
  );
}
