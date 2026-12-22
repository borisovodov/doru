import { expect, test } from '@playwright/test';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(root, '../apps/desktop');
const mcpEntry = join(appDir, 'out', 'main', 'mcp.js');
const electronPackage = join(root, '../node_modules/electron');
const electronPath = join(electronPackage, 'dist', readFileSync(join(electronPackage, 'path.txt'), 'utf8').trim());

interface RpcMessage {
  id?: number;
  result?: Record<string, unknown>;
  error?: unknown;
}

interface McpProcess {
  child: ChildProcessWithoutNullStreams;
  stderr: () => string;
  protocolErrors: () => string[];
  waitForResponse: (id: number, timeoutMs?: number) => Promise<RpcMessage>;
  waitForExit: (timeoutMs?: number) => Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

function startMcp(projectPath: string): McpProcess {
  const child = spawn(electronPath, [mcpEntry, projectPath], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';
  const messages = new Map<number, RpcMessage>();
  const waiters = new Map<number, (message: RpcMessage) => void>();
  const protocolErrors: string[] = [];
  let exitInfo: { code: number | null; signal: NodeJS.Signals | null } | null = null;

  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk;
  });

  const failWaiters = (reason: string) => {
    for (const resolveWaiter of waiters.values()) {
      resolveWaiter({ error: reason });
    }
    waiters.clear();
  };

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    stdout += chunk;
    let newline = stdout.indexOf('\n');
    while (newline !== -1) {
      const line = stdout.slice(0, newline).replace(/\r$/, '');
      stdout = stdout.slice(newline + 1);
      if (line === '') {
        protocolErrors.push('empty line on stdout');
      } else {
        try {
          const message = JSON.parse(line) as RpcMessage;
          if (typeof message.id === 'number') {
            const waiter = waiters.get(message.id);
            if (waiter) {
              waiters.delete(message.id);
              waiter(message);
            } else {
              messages.set(message.id, message);
            }
          }
        } catch (error) {
          protocolErrors.push(`invalid JSON on stdout (${String(error)}): ${line}`);
        }
      }
      newline = stdout.indexOf('\n');
    }
  });

  child.once('exit', (code, signal) => {
    exitInfo = { code, signal };
    const details = stderr.trim() === '' ? '' : `\nstderr:\n${stderr}`;
    failWaiters(`MCP server exited before answering (code ${String(code)}, signal ${String(signal)})${details}`);
  });

  return {
    child,
    stderr: () => stderr,
    protocolErrors: () => protocolErrors,
    waitForResponse: (id, timeoutMs = 30_000) =>
      new Promise((resolveResponse) => {
        const existing = messages.get(id);
        if (existing) {
          messages.delete(id);
          resolveResponse(existing);
          return;
        }
        const timer = setTimeout(() => {
          waiters.delete(id);
          resolveResponse({
            error: `timed out waiting for response ${id}${stderr.trim() === '' ? '' : `\nstderr:\n${stderr}`}`,
          });
        }, timeoutMs);
        waiters.set(id, (message) => {
          clearTimeout(timer);
          resolveResponse(message);
        });
      }),
    waitForExit: (timeoutMs = 15_000) =>
      new Promise((resolveExit) => {
        if (exitInfo) {
          resolveExit(exitInfo);
          return;
        }
        const timer = setTimeout(() => {
          resolveExit({ code: null, signal: null });
        }, timeoutMs);
        child.once('exit', (code, signal) => {
          clearTimeout(timer);
          resolveExit({ code, signal });
        });
      }),
  };
}

test('MCP server serves stdio from a plain Node process', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doru-mcp-e2e-'));
  const projectPath = join(dir, 'Family Tree.doru');
  let mcp: McpProcess | null = null;
  try {
    mcp = startMcp(projectPath);

    mcp.child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'doru-e2e', version: '1.0.0' },
        },
      })}\n`,
    );
    const initialize = await mcp.waitForResponse(1);
    expect(initialize.error).toBeUndefined();
    expect(initialize.result?.['serverInfo']).toMatchObject({ name: 'doru', version: expect.any(String) });
    expect(initialize.result?.['capabilities']).toMatchObject({ tools: { listChanged: true } });

    mcp.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    mcp.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })}\n`);
    const toolsList = await mcp.waitForResponse(2);
    expect(toolsList.error).toBeUndefined();
    const tools = (toolsList.result?.['tools'] ?? []) as Array<{ name: string }>;
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining(['query_persons', 'get_person', 'get_stats', 'add_person', 'add_fact']),
    );

    mcp.child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_stats', arguments: {} },
      })}\n`,
    );
    const stats = await mcp.waitForResponse(3);
    expect(stats.error).toBeUndefined();
    const content = (stats.result?.['content'] ?? []) as Array<{ type: string; text?: string }>;
    const text = content.find((item) => item.type === 'text')?.text ?? '';
    expect(JSON.parse(text)).toEqual({ persons: 0, families: 0 });

    expect(mcp.protocolErrors()).toEqual([]);

    mcp.child.stdin.end();
    const exit = await mcp.waitForExit();
    expect(exit.code).toBe(0);
    expect(mcp.protocolErrors()).toEqual([]);
  } finally {
    if (mcp && mcp.child.exitCode === null) {
      mcp.child.kill();
      await mcp.waitForExit(5_000);
    }
    rmSync(dir, { recursive: true, force: true });
  }
});
