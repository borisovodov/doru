import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { DoruMcpServer, AgentToolBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogRecord {
  level: LogLevel;
  message: string;
  context: Record<string, unknown> | undefined;
}

function spyLogger() {
  const records: LogRecord[] = [];
  const record =
    (level: LogLevel) =>
    (message: string, context?: Record<string, unknown>): void => {
      records.push({ level, message, context });
    };
  return {
    records,
    logger: {
      debug: record('debug'),
      info: record('info'),
      warn: record('warn'),
      error: record('error'),
    },
  };
}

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

  it('logs successful calls only at debug and never includes arguments or results', { timeout: 60000 }, async () => {
    const fixture = makeAiFixture();
    const spy = spyLogger();
    try {
      const backend = new AgentToolBackend(fixture.service);
      const server = new DoruMcpServer(backend, '0.0.1', spy.logger);
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await client.connect(clientTransport);

      const result = await client.callTool({
        name: 'add_person',
        arguments: { names: [{ givenName: 'SECRET_FAMILY_NAME' }], sex: 'U' },
      });
      expect(result.isError).not.toBe(true);
      expect(spy.records.some((entry) => entry.level === 'warn' || entry.level === 'error')).toBe(false);
      expect(spy.records.some((entry) => entry.level === 'debug' && entry.context?.['tool'] === 'add_person')).toBe(
        true,
      );
      expect(JSON.stringify(spy.records)).not.toContain('SECRET_FAMILY_NAME');

      await client.close();
      await server.close();
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('logs a failed tool call with its name and error, without arguments or results', async () => {
    const spy = spyLogger();
    const stub = {
      invoke: async (): Promise<unknown> => {
        throw new Error('backend exploded');
      },
    } as unknown as AgentToolBackend;
    const server = new DoruMcpServer(stub, '0.0.1', spy.logger);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: 'test-client', version: '1.0.0' });
    await client.connect(clientTransport);

    const result = await client.callTool({
      name: 'get_person',
      arguments: { personId: 'SECRET_PERSON_ID' },
    });
    expect(result.isError).toBe(true);
    const errors = spy.records.filter((entry) => entry.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe('mcp: tool failed');
    expect(errors[0]?.context).toMatchObject({
      tool: 'get_person',
      code: 'Error',
      error: 'backend exploded',
      durationMs: expect.any(Number),
    });
    expect(JSON.stringify(spy.records)).not.toContain('SECRET_PERSON_ID');

    await client.close();
    await server.close();
  });

  it('keeps echoed argument values out of domain error logs until debug', { timeout: 60000 }, async () => {
    const fixture = makeAiFixture();
    const spy = spyLogger();
    try {
      const backend = new AgentToolBackend(fixture.service);
      const server = new DoruMcpServer(backend, '0.0.1', spy.logger);
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await client.connect(clientTransport);

      const result = await client.callTool({
        name: 'query_persons',
        arguments: { dateBefore: 'SECRET_DATE_MARKER' },
      });
      expect(result.isError).toBe(true);
      const errors = spy.records.filter((entry) => entry.level === 'error');
      expect(errors).toHaveLength(1);
      expect(errors[0]?.message).toBe('mcp: tool failed');
      expect(errors[0]?.context).toMatchObject({
        tool: 'query_persons',
        code: 'invalid-date',
        field: 'dateBefore',
        durationMs: expect.any(Number),
      });
      expect(errors[0]?.context).not.toHaveProperty('error');
      expect(JSON.stringify(errors)).not.toContain('SECRET_DATE_MARKER');

      const details = spy.records.filter(
        (entry) => entry.level === 'debug' && entry.message === 'mcp: tool failed detail',
      );
      expect(details).toHaveLength(1);
      expect(details[0]?.context).toMatchObject({ tool: 'query_persons', code: 'invalid-date', field: 'dateBefore' });
      expect(String(details[0]?.context?.['error'])).toContain('SECRET_DATE_MARKER');

      await client.close();
      await server.close();
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
