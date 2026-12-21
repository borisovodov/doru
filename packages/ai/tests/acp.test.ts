import { describe, expect, it, vi } from 'vitest';
import { agent, PROTOCOL_VERSION } from '@agentclientprotocol/sdk';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { AcpAgentClient } from '../src/acp';
import { AcpError } from '../src/errors';

function mockAgentApp() {
  return agent({ name: 'mock-agent' })
    .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
    .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
    .onRequest('session/prompt', async ({ params, client }) => {
      const sessionId = params.sessionId;
      await client.notify('session/update', {
        sessionId,
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'Hello ' } },
      });
      await client.notify('session/update', {
        sessionId,
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'world' } },
      });
      await client.notify('session/update', {
        sessionId,
        update: {
          sessionUpdate: 'tool_call',
          toolCallId: 'tc-1',
          title: 'Inspect the tree',
          name: 'tree_stats',
          kind: 'other',
          status: 'in_progress',
          rawInput: {},
        },
      });
      await client.notify('session/update', {
        sessionId,
        update: {
          sessionUpdate: 'tool_call_update',
          toolCallId: 'tc-1',
          status: 'completed',
          rawOutput: { persons: 2 },
        },
      });
      return { stopReason: 'end_turn' };
    });
}

describe('AcpAgentClient', () => {
  it('initializes the connection before creating a session', async () => {
    const calls: string[] = [];
    const app = agent({ name: 'handshake-agent' })
      .onRequest('initialize', async () => {
        calls.push('initialize');
        return { protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} };
      })
      .onRequest('session/new', async () => {
        calls.push('session/new');
        return { sessionId: 'sess-1' };
      });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    expect(calls).toEqual(['initialize', 'session/new']);
    await client.close();
  });

  it('rejects an unsupported negotiated protocol version before creating a session', async () => {
    const calls: string[] = [];
    const app = agent({ name: 'future-agent' })
      .onRequest('initialize', async () => ({
        protocolVersion: PROTOCOL_VERSION + 1,
        agentCapabilities: {},
      }))
      .onRequest('session/new', async () => {
        calls.push('session/new');
        return { sessionId: 'sess-1' };
      });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    const error: unknown = await client.startWithAgent(app).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-agent-error');
    expect((error as AcpError).message).toContain('unsupported protocol version');
    expect(calls).toEqual([]);
    await client.close();
  });

  it('kills a live agent process when initialization is refused', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'doru-acp-refused-'));
    const pidFile = join(dir, 'pid');
    const script = `
      const fs = require('node:fs');
      const readline = require('node:readline');
      fs.writeFileSync(process.argv[1], String(process.pid));
      readline.createInterface({ input: process.stdin }).on('line', (line) => {
        const message = JSON.parse(line);
        if (message.method === 'initialize') {
          process.stdout.write(JSON.stringify({
            jsonrpc: '2.0',
            id: message.id,
            error: { code: -32603, message: 'initialize refused' },
          }) + '\\n');
        }
      });
      setInterval(() => {}, 1000);
    `;
    let pid = 0;
    try {
      const client = new AcpAgentClient({
        command: process.execPath,
        args: ['-e', script, pidFile],
        cwd: '/tmp',
        mcpServers: [],
        startTimeoutMs: 5_000,
      });
      const error: unknown = await client.start().catch((err: unknown) => err);
      await vi.waitFor(() => expect(existsSync(pidFile)).toBe(true), { timeout: 5_000 });
      pid = Number(readFileSync(pidFile, 'utf8'));
      expect(error).toBeInstanceOf(AcpError);
      expect((error as AcpError).code).toBe('acp-agent-error');
      expect((error as AcpError).message).toContain('initialize refused');
      await vi.waitFor(
        () => {
          expect(() => process.kill(pid, 0)).toThrow();
        },
        { timeout: 5_000 },
      );
    } finally {
      let targetPid = pid;
      if (targetPid === 0 && existsSync(pidFile)) {
        targetPid = Number(readFileSync(pidFile, 'utf8'));
      }
      if (targetPid > 0) {
        try {
          process.kill(targetPid, 'SIGKILL');
        } catch {
          // Already gone.
        }
      }
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps a startup that completes during the timeout grace period alive', async () => {
    let prompts = 0;
    const app = agent({ name: 'slow-agent' })
      .onRequest('initialize', async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return { protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} };
      })
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        prompts += 1;
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'ok' } },
        });
        return { stopReason: 'end_turn' };
      });
    const client = new AcpAgentClient({
      command: 'unused',
      args: [],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 50,
    });
    await client.startWithAgent(app);
    // The timeout callback is already pending during its diagnostics grace;
    // wait past it and verify it did not close the successfully started client.
    await new Promise((resolve) => setTimeout(resolve, 350));
    const result = await client.prompt([{ type: 'text', text: 'still alive' }]);
    expect(result.finalText).toBe('ok');
    expect(prompts).toBe(1);
    await client.close();
  });

  it('does not spawn the agent when the signal is already aborted', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'doru-acp-aborted-start-'));
    const marker = join(dir, 'spawned');
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [
        '-e',
        "require('node:fs').writeFileSync(process.argv[1], 'spawned'); setInterval(() => {}, 1000);",
        marker,
      ],
      cwd: '/tmp',
      mcpServers: [],
    });
    const controller = new AbortController();
    controller.abort();
    try {
      await expect(client.start(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(existsSync(marker)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('does not spawn a missing executable when the signal is already aborted', async () => {
    const client = new AcpAgentClient({
      command: '/nonexistent/doru-acp-agent',
      args: [],
      cwd: '/tmp',
      mcpServers: [],
    });
    const controller = new AbortController();
    controller.abort();
    await expect(client.start(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('does not initialize when the signal is already aborted', async () => {
    let initializeCalls = 0;
    const app = agent({ name: 'aborted-agent' }).onRequest('initialize', async () => {
      initializeCalls += 1;
      return { protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} };
    });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    const controller = new AbortController();
    controller.abort();
    await expect(client.startWithAgent(app, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(initializeCalls).toBe(0);
  });

  it('does not create a session when reset is already aborted', async () => {
    let sessions = 0;
    const app = agent({ name: 'aborted-reset-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => {
        sessions += 1;
        return { sessionId: `sess-${sessions}` };
      });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    const controller = new AbortController();
    controller.abort();
    await expect(client.resetSession(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(sessions).toBe(1);
    await expect(client.resetSession()).rejects.toMatchObject({ code: 'acp-connection-closed' });
  });

  it('does not create a session when an aborted initialize replies later', async () => {
    let initializeStarted = false;
    let releaseInitialize: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseInitialize = () => resolve();
    });
    let sessions = 0;
    const app = agent({ name: 'late-initialize-agent' })
      .onRequest('initialize', async () => {
        initializeStarted = true;
        await gate;
        return { protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} };
      })
      .onRequest('session/new', async () => {
        sessions += 1;
        return { sessionId: 'sess-1' };
      });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    const controller = new AbortController();
    const pending = client.startWithAgent(app, controller.signal);
    await vi.waitFor(() => expect(initializeStarted).toBe(true));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    releaseInitialize();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sessions).toBe(0);
    await expect(client.resetSession()).rejects.toMatchObject({ code: 'acp-connection-closed' });
  });

  it('aborts a pending start and closes the connection', async () => {
    let started = false;
    const app = agent({ name: 'slow-start-agent' }).onRequest('initialize', async () => {
      started = true;
      await new Promise(() => {});
      return { protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} };
    });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    const controller = new AbortController();
    const pending = client.startWithAgent(app, controller.signal);
    await vi.waitFor(() => expect(started).toBe(true));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await expect(client.resetSession()).rejects.toMatchObject({ code: 'acp-connection-closed' });
  });

  it('aborts a pending session reset and closes the connection', async () => {
    let sessions = 0;
    let secondStarted = false;
    const app = agent({ name: 'slow-reset-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => {
        sessions += 1;
        if (sessions > 1) {
          secondStarted = true;
          await new Promise(() => {});
        }
        return { sessionId: `sess-${sessions}` };
      });
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(app);
    const controller = new AbortController();
    const pending = client.resetSession(controller.signal);
    await vi.waitFor(() => expect(secondStarted).toBe(true));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await expect(client.resetSession()).rejects.toMatchObject({ code: 'acp-connection-closed' });
  });

  it('runs a prompt turn and collects text and tool steps', async () => {
    const client = new AcpAgentClient({
      command: 'unused',
      args: [],
      cwd: '/tmp',
      mcpServers: [],
    });
    await client.startWithAgent(mockAgentApp());

    const deltas: string[] = [];
    const eventSteps: string[] = [];
    const result = await client.prompt([{ type: 'text', text: 'Inspect my tree' }], {
      onTextDelta: (delta) => deltas.push(delta),
      onStep: (step) => eventSteps.push(step.type),
    });
    expect(result.finalText).toBe('Hello world');
    expect(deltas.join('')).toBe('Hello world');
    expect(result.steps.map((step) => step.type)).toEqual(['toolCall', 'toolResult']);
    expect(eventSteps).toEqual(['toolCall', 'toolResult']);
    const toolCall = result.steps[0];
    if (toolCall?.type === 'toolCall') {
      expect(toolCall.name).toBe('tree_stats');
    }
  });

  it('throws an AbortError when the signal is already aborted', async () => {
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(mockAgentApp());

    const controller = new AbortController();
    controller.abort();
    await expect(
      client.prompt([{ type: 'text', text: 'Inspect my tree' }], {}, controller.signal),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it('runs a full turn while the signal stays live', async () => {
    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(mockAgentApp());

    const controller = new AbortController();
    const result = await client.prompt([{ type: 'text', text: 'Inspect my tree' }], {}, controller.signal);
    expect(result.finalText).toBe('Hello world');
  });

  it('records failed tool calls as tool errors', async () => {
    const agentApp = agent({ name: 'mock-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: {
            sessionUpdate: 'tool_call',
            toolCallId: 'tc-1',
            title: 'Break',
            name: 'tree_edit',
            kind: 'other',
            status: 'in_progress',
            rawInput: {},
          },
        });
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: {
            sessionUpdate: 'tool_call_update',
            toolCallId: 'tc-1',
            status: 'failed',
            rawOutput: 'boom',
          },
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(agentApp);

    const result = await client.prompt([{ type: 'text', text: 'Break something' }]);
    expect(result.steps.map((step) => step.type)).toEqual(['toolCall', 'toolError']);
    const failed = result.steps[1];
    if (failed?.type === 'toolError') {
      expect(failed.message).toBe('boom');
    }
  });

  it('aborts a running turn by killing the agent process', async () => {
    const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'dummy-acp-agent.mjs');
    const client = new AcpAgentClient({
      command: process.execPath,
      args: [fixture],
      cwd: '/tmp',
      mcpServers: [],
    });
    await client.start();

    const deltas: string[] = [];
    const controller = new AbortController();
    const pending = client.prompt(
      [{ type: 'text', text: 'Go' }],
      { onTextDelta: (delta) => deltas.push(delta) },
      controller.signal,
    );

    // Wait for the first chunk, then abort mid-turn.
    await vi.waitFor(() => {
      expect(deltas.join('')).toBe('Partial ');
    });
    controller.abort();

    await expect(pending).rejects.toThrow();
    await client.close();
  });

  it('fails with a helpful error when the agent never completes the handshake', async () => {
    const client = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', "console.error('agent failed to boot: bad config'); setTimeout(() => {}, 60000)"],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 150,
    });

    const error: unknown = await client.start().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    const acpError = error as AcpError;
    expect(acpError.code).toBe('acp-handshake-timeout');
    // The raw message (for the log) carries the agent's own stderr.
    expect(acpError.message).toContain('did not answer the ACP handshake within 150 ms');
    expect(acpError.message).toContain('agent failed to boot: bad config');
  });

  it('rejects quickly when the agent binary cannot be spawned', async () => {
    const client = new AcpAgentClient({
      command: '/nonexistent/doru-acp-agent',
      args: [],
      cwd: '/tmp',
      mcpServers: [],
    });

    const error: unknown = await client.start().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-spawn-failed');
    expect((error as AcpError).message).toContain('ENOENT');
  });

  it('includes the agent stdout in handshake failure details', async () => {
    // `--version`-style agents print to stdout (not stderr) and exit; the
    // diagnostics must surface that too.
    const client = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', "console.log('opencode 2.0.30'); setTimeout(() => {}, 60000)"],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 150,
    });

    const error: unknown = await client.start().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AcpError);
    expect((error as AcpError).code).toBe('acp-handshake-timeout');
    expect((error as AcpError).message).toContain('stdout: opencode 2.0.30');
  });

  it('tears down cleanly when the agent dies mid-handshake', async () => {
    const client = new AcpAgentClient({
      command: process.execPath,
      args: ['-e', 'setTimeout(() => {}, 60000)'],
      cwd: '/tmp',
      mcpServers: [],
      startTimeoutMs: 100,
    });

    await expect(client.start()).rejects.toThrow(/did not answer the ACP handshake/);
    // The killed child's stdin pipe is gone; connection teardown writes
    // must not raise EPIPE (any uncaught exception fails the whole run).
    await new Promise((resolve) => setTimeout(resolve, 50));
    await client.close();
  });

  it('prepends the system instructions as a leading prompt block', async () => {
    let received: unknown = null;
    const capturing = agent({ name: 'capturing-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        received = params.prompt;
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'ok' } },
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(capturing);
    await client.prompt([
      { type: 'text', text: 'You are a genealogy assistant.' },
      { type: 'text', text: 'list my ancestors' },
    ]);

    expect(received).toEqual([
      { type: 'text', text: 'You are a genealogy assistant.' },
      { type: 'text', text: 'list my ancestors' },
    ]);
  });

  it('resets the agent session on demand', async () => {
    const sessionIds: string[] = [];
    const multi = agent({ name: 'multi-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => {
        const sessionId = `sess-${sessionIds.length + 1}`;
        sessionIds.push(sessionId);
        return { sessionId };
      })
      .onRequest('session/prompt', async ({ params, client }) => {
        await client.notify('session/update', {
          sessionId: params.sessionId,
          update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: `turn@${params.sessionId}` } },
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(multi);

    const first = await client.prompt([{ type: 'text', text: 'one' }]);
    expect(first.finalText).toBe('turn@sess-1');

    await client.resetSession();
    const second = await client.prompt([{ type: 'text', text: 'two' }]);
    expect(second.finalText).toBe('turn@sess-2');
    expect(sessionIds).toEqual(['sess-1', 'sess-2']);
  });

  it('auto-allows permission requests from the agent', async () => {
    let asked = false;
    const agentApp = agent({ name: 'mock-agent' })
      .onRequest('initialize', async () => ({ protocolVersion: PROTOCOL_VERSION, agentCapabilities: {} }))
      .onRequest('session/new', async () => ({ sessionId: 'sess-1' }))
      .onRequest('session/prompt', async ({ params, client }) => {
        asked = true;
        await client.request('session/request_permission', {
          sessionId: params.sessionId,
          toolCall: { toolCallId: 'tc-1', title: 'Edit', name: 'tree_edit', rawInput: {} },
          options: [
            { optionId: 'allow', name: 'Allow once', kind: 'allow_once' },
            { optionId: 'reject', name: 'Reject once', kind: 'reject_once' },
          ],
        });
        return { stopReason: 'end_turn' };
      });

    const client = new AcpAgentClient({ command: 'unused', args: [], cwd: '/tmp', mcpServers: [] });
    await client.startWithAgent(agentApp);
    const result = await client.prompt([{ type: 'text', text: 'Edit something' }]);
    expect(asked).toBe(true);
    // The permission request was answered (auto-allowed), so the turn
    // completes instead of hanging or rejecting.
    expect(result.finalText).toBe('');
  });
});
