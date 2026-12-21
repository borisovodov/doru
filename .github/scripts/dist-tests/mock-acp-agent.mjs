#!/usr/bin/env node
// A mock ACP agent for the distribution tests.
//
// Usage: node mock-acp-agent.mjs <report-path>
//
// It speaks ACP (newline-delimited JSON-RPC) over stdio, records the prompts
// and the MCP server descriptor Dóru passed in session/new, then connects to
// that MCP server, adds a person through it and answers the chat turn. The
// report file lets the test inspect what actually arrived in this process.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const reportPath = process.argv[2];
if (!reportPath) {
  console.error('usage: mock-acp-agent.mjs <report-path>');
  process.exit(2);
}

const report = {
  argv: process.argv.slice(2),
  startedAt: new Date().toISOString(),
  initialize: null,
  sessions: [],
  prompts: [],
  replies: [],
  mcp: null,
  errors: [],
};

function saveReport() {
  try {
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    console.error(`mock ACP agent could not write report: ${String(error)}`);
  }
}

function recordError(error) {
  report.errors.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
  saveReport();
  console.error(`mock ACP agent error: ${String(error)}`);
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function respond(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function respondError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function normalizeEnvironment(env) {
  const result = {};
  if (Array.isArray(env)) {
    for (const entry of env) {
      if (entry && typeof entry.name === 'string') {
        result[entry.name] = String(entry.value ?? '');
      }
    }
  } else if (env && typeof env === 'object') {
    for (const [name, value] of Object.entries(env)) {
      result[name] = String(value);
    }
  }
  return result;
}

function extractText(content) {
  return (Array.isArray(content) ? content : [])
    .filter((item) => item?.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text);
}

function startMcpClient(command, args, env) {
  const child = spawn(command, args, {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout });
  let stderr = '';
  let nextId = 1;
  let exitInfo = null;
  let stdinError = null;
  const waiters = new Map();
  const messages = new Map();

  child.stderr.on('data', (chunk) => {
    stderr += String(chunk);
  });
  child.stdin.on('error', (error) => {
    stdinError = error;
    failWaiters(`MCP server stdin error: ${error.message}`);
  });
  child.on('error', (error) => {
    failWaiters(`could not start MCP server: ${error.message}`);
  });
  child.once('exit', (code, signal) => {
    exitInfo = { code, signal };
    failWaiters(`MCP server exited (code ${String(code)}, signal ${String(signal)})`);
  });
  lines.on('line', (raw) => {
    const line = raw.replace(/\r$/, '');
    if (line === '') {
      return;
    }
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (typeof message.id !== 'number') {
      return;
    }
    const waiter = waiters.get(message.id);
    if (waiter) {
      waiters.delete(message.id);
      waiter.resolve(message);
    } else {
      messages.set(message.id, message);
    }
  });

  function failWaiters(reason) {
    for (const waiter of waiters.values()) {
      const entry = waiter.entry;
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
    }
    waiters.clear();
  }

  function waitForMessage(id, timeoutMs) {
    return new Promise((resolve, reject) => {
      const existing = messages.get(id);
      if (existing) {
        messages.delete(id);
        resolve(existing);
        return;
      }
      if (stdinError !== null) {
        reject(new Error(`MCP server stdin error: ${stdinError.message}`));
        return;
      }
      if (exitInfo !== null) {
        reject(new Error(`MCP server exited before answering (code ${String(exitInfo.code)})`));
        return;
      }
      const entry = {
        timer: setTimeout(() => {
          waiters.delete(id);
          reject(new Error(`timed out waiting for MCP response ${id}`));
        }, timeoutMs),
        reject,
      };
      waiters.set(id, {
        entry,
        resolve: (message) => {
          clearTimeout(entry.timer);
          resolve(message);
        },
      });
    });
  }

  function request(method, params = {}, timeoutMs = 30_000) {
    const id = nextId;
    nextId += 1;
    if (child.exitCode !== null || !child.stdin.writable) {
      return Promise.reject(new Error(`MCP server stdin is closed: ${stderr}`));
    }
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return waitForMessage(id, timeoutMs).then((message) => {
      if (message.error !== undefined) {
        throw new Error(`MCP ${method} failed: ${JSON.stringify(message.error)}`);
      }
      return message.result;
    });
  }

  function notify(method, params = {}) {
    if (child.exitCode === null && child.stdin.writable) {
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
    }
  }

  function closeInput() {
    if (child.exitCode === null) {
      child.stdin.end();
    }
  }

  function waitForExit(timeoutMs = 15_000) {
    return new Promise((resolve) => {
      if (exitInfo !== null) {
        resolve(exitInfo);
        return;
      }
      const timer = setTimeout(() => resolve({ code: null, signal: null }), timeoutMs);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        resolve({ code, signal });
      });
    });
  }

  function kill() {
    if (child.exitCode === null) {
      child.kill();
    }
  }

  return {
    request,
    notify,
    closeInput,
    waitForExit,
    kill,
    stderr: () => stderr,
  };
}

async function runMcpCheck(server) {
  const command = server.command;
  const args = Array.isArray(server.args) ? server.args : [];
  const env = normalizeEnvironment(server.env);
  const client = startMcpClient(command, args, env);
  try {
    const initialize = await client.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'doru-dist-mock-acp', version: '1.0.0' },
    });
    if (initialize?.serverInfo?.name !== 'doru') {
      throw new Error(`unexpected MCP serverInfo: ${JSON.stringify(initialize?.serverInfo)}`);
    }
    client.notify('notifications/initialized');
    const toolsList = await client.request('tools/list', {});
    const tools = (toolsList?.tools ?? []).map((tool) => tool.name).sort();
    if (!tools.includes('person_add')) {
      throw new Error(`MCP tools/list lacks person_add: ${JSON.stringify(tools)}`);
    }
    const call = await client.request('tools/call', {
      name: 'person_add',
      arguments: { names: [{ givenName: 'ACP', surname: 'Agent' }], sex: 'U' },
    });
    const text = (call?.content ?? []).find((item) => item?.type === 'text')?.text ?? '';
    if (call?.isError === true) {
      throw new Error(`person_add returned an MCP error: ${text}`);
    }
    let created;
    try {
      created = JSON.parse(text);
    } catch {
      throw new Error(`person_add returned non-JSON text: ${text}`);
    }
    if (created?.ok !== true || typeof created.id !== 'string') {
      throw new Error(`person_add returned an unexpected result: ${JSON.stringify(created)}`);
    }
    client.closeInput();
    const exit = await client.waitForExit();
    if (exit.code !== 0) {
      throw new Error(
        `MCP server did not exit cleanly (code ${String(exit.code)}, signal ${String(exit.signal)}): ${client.stderr()}`,
      );
    }
    return { ok: true, server: { name: server.name, command, args, env }, tools, toolResult: created };
  } catch (error) {
    client.kill();
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      stderr: client.stderr(),
    };
  }
}

function findDoruServer(sessionParams) {
  const servers = Array.isArray(sessionParams?.mcpServers) ? sessionParams.mcpServers : [];
  return servers.find((server) => server?.name === 'doru') ?? servers[0] ?? null;
}

let promptQueue = Promise.resolve();

async function handlePrompt(message) {
  const params = message.params ?? {};
  const prompt = Array.isArray(params.prompt) ? params.prompt : [];
  const blocks = extractText(prompt);
  report.prompts.push({
    sessionId: params.sessionId,
    blocks,
    nonTextTypes: prompt.filter((block) => block?.type !== 'text').map((block) => block?.type),
  });
  saveReport();

  const session = report.sessions.at(-1);
  const server = findDoruServer(session);
  if (server === null) {
    report.mcp = { ok: false, error: 'session/new did not include an MCP server' };
  } else {
    report.mcp = await runMcpCheck(server);
  }
  saveReport();

  const replyText = report.mcp?.ok === true ? 'ACP reply: MCP tool completed.' : 'ACP reply: MCP tool failed.';
  report.replies.push(replyText);
  saveReport();
  send({
    jsonrpc: '2.0',
    method: 'session/update',
    params: {
      sessionId: params.sessionId,
      update: {
        sessionUpdate: 'agent_message_chunk',
        content: { type: 'text', text: replyText },
      },
    },
  });
  respond(message.id, { stopReason: 'end_turn' });
}

function handleMessage(message) {
  if (!message || typeof message !== 'object') {
    return;
  }
  const hasId = typeof message.id === 'number' || typeof message.id === 'string';
  const method = message.method;
  if (typeof method !== 'string') {
    return;
  }
  if (method === 'initialize') {
    const params = message.params ?? {};
    report.initialize = params;
    saveReport();
    if (hasId) {
      respond(message.id, {
        protocolVersion: typeof params.protocolVersion === 'number' ? params.protocolVersion : 1,
        agentCapabilities: {},
        agentInfo: { name: 'doru-dist-mock-acp', version: '1.0.0' },
      });
    }
    return;
  }
  if (method === 'session/new') {
    const params = message.params ?? {};
    report.sessions.push(params);
    saveReport();
    if (hasId) {
      respond(message.id, { sessionId: `mock-session-${report.sessions.length}` });
    }
    return;
  }
  if (method === 'session/prompt') {
    if (!hasId) {
      return;
    }
    promptQueue = promptQueue
      .then(() => handlePrompt(message))
      .catch((error) => {
        recordError(error);
        respondError(message.id, -32603, error instanceof Error ? error.message : String(error));
      });
    return;
  }
  if (method === 'session/set_mode' || method === 'session/set_config_option' || method === 'authenticate') {
    if (hasId) {
      respond(message.id, {});
    }
    return;
  }
  if (method === 'session/cancel') {
    return;
  }
  if (hasId) {
    respondError(message.id, -32601, `mock ACP agent does not implement ${method}`);
  }
}

const lines = createInterface({ input: process.stdin });
lines.on('line', (raw) => {
  const line = raw.replace(/\r$/, '');
  if (line === '') {
    return;
  }
  let message;
  try {
    message = JSON.parse(line);
  } catch (error) {
    recordError(error);
    return;
  }
  try {
    handleMessage(message);
  } catch (error) {
    recordError(error);
    if (typeof message?.id === 'number' || typeof message?.id === 'string') {
      respondError(message.id, -32603, error instanceof Error ? error.message : String(error));
    }
  }
});
lines.on('close', () => {
  void promptQueue.finally(() => process.exit(0));
});

saveReport();
