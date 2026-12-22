import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { DoruMcpServer, AgentToolBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

interface TextContent {
  type: 'text';
  text: string;
}

function firstTextContent(result: Awaited<ReturnType<Client['callTool']>>): TextContent | undefined {
  const content: unknown = result.content;
  if (!Array.isArray(content)) {
    return undefined;
  }
  const first: unknown = content[0];
  if (
    typeof first !== 'object' ||
    first === null ||
    !('type' in first) ||
    first['type'] !== 'text' ||
    !('text' in first) ||
    typeof first['text'] !== 'string'
  ) {
    return undefined;
  }
  return { type: 'text', text: first['text'] };
}

describe('DoruMcpServer', () => {
  it('serves tools over an MCP transport', { timeout: 60000 }, async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service);
      const server = new DoruMcpServer(backend, '0.0.1');
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await client.connect(clientTransport);

      const listed = await client.listTools();
      expect(listed.tools.map((entry) => entry.name)).toEqual([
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

      const stats = await client.callTool({ name: 'get_stats', arguments: {} });
      const text = firstTextContent(stats);
      expect(text?.type).toBe('text');
      if (text !== undefined) {
        expect(JSON.parse(text.text)).toEqual({ persons: 0, families: 0 });
      }

      const missing = await client.callTool({ name: 'get_person', arguments: { personId: 'nope' } });
      expect(firstTextContent(missing)?.type).toBe('text');

      await client.close();
      await server.close();
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
