import { describe, expect, it, vi } from 'vitest';
import { agent, PROTOCOL_VERSION, RequestError } from '@agentclientprotocol/sdk';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AcpAgentClient } from '../src/acp';
import { AcpError } from '../src/errors';

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const loggingFixture = join(fixturesDir, 'logging-acp-agent.mjs');
const dummyFixture = join(fixturesDir, 'dummy-acp-agent.mjs');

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

function mockAgentApp() {
  return agent({ name: 'mock-agent' })
    .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
    .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
    .onRequest('session/prompt', async ({ params, client }) => {
      await client.notify('session/update', {
        sessionId: params.sessionId,
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'ok' } },
      });
      return { stopReason: 'end_turn' };
    });
}

describe('AcpAgentClient edge cases', () => {
  it('rejects resetSession and prompt before the connection is started', async () => {
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await expect(client.resetSession()).rejects.toMatchObject({ code: 'acp-connection-closed' });
    await expect(client.prompt([{ type: 'text', text: 'hi' }])).rejects.toThrow('ACP session is not started');
  });

  it('passes MCP server command, args and env into the session', async () => {
    const client = new AcpAgentClient({
      command: 'unused',
      args: [],
      cwd: '/tmp',
      mcpServers: [
        { name: 'files', command: 'mcp-files', args: ['--root', '/data'], env: { TOKEN: 't' } },
        { name: 'plain', command: 'mcp-plain' },
      ],
    });
    await client.startWithAgent(mockAgentApp());
    const result = await client.prompt([{ type: 'text', text: 'hi' }]);
    expect(result.finalText).toBe('ok');
    await client.close();
  });

  it('cancels permission requests without an allow option', async () => {
    let answered: unknown = null;
    const app = agent({ name: 'permission-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        answered = await client.request('session/request_permission', {
          sessionId: params.sessionId,
          toolCall: { toolCallId: 'tc-1', title: 'Edit', name: 'tree_edit', rawInput: {} },
          options: [{ optionId: 'reject', name: 'Reject', kind: 'reject_once' }],
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    const result = await client.prompt([{ type: 'text', text: 'Edit' }]);
    expect(result.finalText).toBe('');
    expect(answered).toEqual({ outcome: { outcome: 'cancelled' } });
  });

  it('ignores unknown session updates', async () => {
    const app = agent({ name: 'noise-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'some_future_update' as never },
        });
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'ok' } },
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    const result = await client.prompt([{ type: 'text', text: 'hi' }]);
    expect(result.finalText).toBe('ok');
  });

  it('wraps a session-level RequestError as acp-agent-error', async () => {
    const app = agent({ name: 'error-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => {
        throw new RequestError(-32603, 'agent-side JSON-RPC failure');
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    const error: unknown = await client.startWithAgent(app).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-agent-error');
  });

  it('wraps a crash of the agent mid-turn as a local AcpError', async () => {
    const app = agent({ name: 'crash-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async () => {
        throw new Error('the agent process died');
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    const error: unknown = await client.prompt([{ type: 'text', text: 'hi' }]).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
  });

  it('streams stderr lines at debug and keeps post-handshake stdout out of the log', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [loggingFixture, 'ok'],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    try {
      await client.start();
      const result = await client.prompt([{ type: 'text', text: 'go' }]);
      expect(result.finalText).toBe('SECRET_FAMILY_DATA');
      await vi.waitFor(() => {
        const lines = records
          .filter((entry) => entry.level === 'debug' && entry.message === 'acp: agent stderr')
          .map((entry) => entry.context?.['line']);
        expect(lines).toEqual(['partial-line-joined', 'second line', 'utf8-привет']);
      });
      const first = records.find((entry) => entry.message === 'acp: agent stderr');
      expect(String(first?.context?.['command'])).toContain(loggingFixture);
      expect(JSON.stringify(records)).not.toContain('SECRET_FAMILY_DATA');
    } finally {
      await client.close();
    }
  });

  it('logs handshake failures with bounded stdout and stderr tails', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', "console.error('stderr diagnostic'); console.log('stdout banner'); setTimeout(() => {}, 60000)"],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 150,
      logger,
    });
    const error: unknown = await client.start().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-handshake-timeout');
    const handshakeEntries = records.filter(
      (record) => record.level === 'error' && record.message === 'acp: handshake failed',
    );
    expect(handshakeEntries).toHaveLength(1);
    const entry = handshakeEntries[0];
    expect(entry?.context).toMatchObject({ code: 'acp-handshake-timeout' });
    expect(String(entry?.context?.['stderrTail'])).toContain('stderr diagnostic');
    expect(String(entry?.context?.['stdoutTail'])).toContain('stdout banner');
    expect(String(entry?.context?.['command'])).toContain('-e');
  });

  it('logs prompt errors with the error code, message and stderr tail', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [loggingFixture, 'prompt-error'],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    try {
      await client.start();
      const error: unknown = await client.prompt([{ type: 'text', text: 'hi' }]).catch((err: unknown) => err);
      expect(error).toBeInstanceOf(AcpError);
      expect((error as AcpError).code).toBe('acp-agent-error');
      const entry = records.find((record) => record.level === 'error' && record.message === 'acp: prompt failed');
      expect(entry?.context).toMatchObject({
        code: 'acp-agent-error',
        error: 'upstream unreachable',
        rpcCode: -32603,
      });
      const tail = String(entry?.context?.['stderrTail']);
      expect(tail).toContain('prompt diagnostic line');
      expect(tail).not.toContain('\u001b');
    } finally {
      await client.close();
    }
  });

  it('logs an unexpected exit with its code, signal and stderr tail', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [loggingFixture, 'crash'],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    try {
      await client.start();
      const error: unknown = await client.prompt([{ type: 'text', text: 'hi' }]).catch((err: unknown) => err);
      expect(error).toBeInstanceOf(AcpError);
      await vi.waitFor(() => {
        expect(
          records.some((entry) => entry.level === 'warn' && entry.message === 'acp: agent exited unexpectedly'),
        ).toBe(true);
      });
      const entry = records.find((record) => record.message === 'acp: agent exited unexpectedly');
      expect(entry?.context).toMatchObject({ exitCode: 7, signal: null });
      expect(String(entry?.context?.['stderrTail'])).toContain('fatal crash detail');
    } finally {
      await client.close();
    }
  });

  it('does not log an error when the agent is closed intentionally', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [dummyFixture],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    await client.start();
    await client.close();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(records.filter((entry) => entry.level === 'warn' || entry.level === 'error')).toEqual([]);
  });

  it('logs spawn failures with the command and error', async () => {
    const { logger, records } = spyLogger();
    const command = '/nonexistent/doru-acp-agent-log-test';
    const client = new AcpAgentClient({ command, args: [], cwd: '/tmp', mcpServers: [], logger });
    const error: unknown = await client.start().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-spawn-failed');
    const entry = records.find((record) => record.level === 'error' && record.message === 'acp: spawn failed');
    expect(entry?.context?.['command']).toBe(command);
    expect(String(entry?.context?.['error'])).toContain('ENOENT');
  });

  it('bounds a single long stderr line and a long stream without newlines', async () => {
    const lineLogger = spyLogger();
    const lineClient = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', "process.stderr.write('a'.repeat(100000) + '\\n'); setTimeout(() => {}, 60000)"],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 150,
      logger: lineLogger.logger,
    });
    const lineError: unknown = await lineClient.start().catch((err: unknown) => err);
    expect(lineError).toBeInstanceOf(AcpError);
    const debugLine = lineLogger.records.find((record) => record.message === 'acp: agent stderr');
    const loggedLine = String(debugLine?.context?.['line']);
    expect(loggedLine.length).toBeLessThanOrEqual(2048);
    expect(loggedLine).toContain('[truncated]');
    const timeoutEntry = lineLogger.records.find(
      (record) => record.level === 'error' && record.message === 'acp: handshake failed',
    );
    const tail = String(timeoutEntry?.context?.['stderrTail']);
    expect(tail.length).toBeLessThanOrEqual(16 * 1024);
    expect(tail).toContain('[truncated]');

    const streamLogger = spyLogger();
    const streamClient = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', "process.stderr.write('b'.repeat(100000)); setTimeout(() => {}, 60000)"],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 150,
      logger: streamLogger.logger,
    });
    const streamError: unknown = await streamClient.start().catch((err: unknown) => err);
    expect(streamError).toBeInstanceOf(AcpError);
    const streamEntry = streamLogger.records.find(
      (record) => record.level === 'error' && record.message === 'acp: handshake failed',
    );
    const streamTail = String(streamEntry?.context?.['stderrTail']);
    expect(streamTail.length).toBeLessThanOrEqual(16 * 1024);
    expect(streamTail).toContain('[truncated]');
  });

  it('does not log stdout captured during a rejected session reset', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [loggingFixture, 'reset-error'],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    try {
      await client.start();
      const error: unknown = await client.resetSession().catch((err: unknown) => err);
      expect(error).toBeInstanceOf(AcpError);
      expect((error as AcpError).code).toBe('acp-agent-error');
      expect(JSON.stringify(records)).not.toContain('SECRET_RESET_STDOUT');
      const entry = records.find((record) => record.level === 'error' && record.message === 'acp: handshake failed');
      expect(entry).toBeDefined();
      expect(entry?.context?.['stdoutTail']).toBe('');
    } finally {
      await client.close();
    }
  });

  it('does not log an error when an intentional close interrupts a pending prompt', async () => {
    const { logger, records } = spyLogger();
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [dummyFixture],
      cwd: '/tmp',
      mcpServers: [],
      logger,
    });
    await client.start();
    let markStarted: () => void = () => {};
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const pending = client.prompt([{ type: 'text', text: 'hi' }], {
      onTextDelta: () => markStarted(),
    });
    await started;
    await client.close();
    const error: unknown = await pending.catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-connection-closed');
    expect(records.filter((entry) => entry.level === 'warn' || entry.level === 'error')).toEqual([]);
  });
});
