#!/usr/bin/env node
// Plays an external MCP agent against the installed Dóru MCP server.
//
// Usage: mcp-agent-test.mjs <project-path> [--env NAME=VALUE]... -- <command> [args...]
//
// The command is expected to point at the installed executable, the MCP
// entry and the project path exactly as documented for the distribution
// channel. The test verifies the protocol handshake, the full tool list,
// tool calls that mutate the project, persistence across two server
// processes, and a clean stdio shutdown.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const EXPECTED_TOOLS = [
  'add_fact',
  'add_person',
  'add_relative',
  'delete_fact',
  'get_family',
  'get_person',
  'get_stats',
  'query_persons',
  'update_fact',
  'update_family',
  'update_person',
];

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function usage() {
  fail('usage: mcp-agent-test.mjs <project-path> [--env NAME=VALUE]... -- <command> [args...]');
}

function parseArgs(argv) {
  const projectPath = argv[0];
  const env = {};
  const separator = argv.indexOf('--');
  if (!projectPath || separator < 1) {
    usage();
  }
  for (let index = 1; index < separator; index += 1) {
    const option = argv[index];
    if (option !== '--env') {
      fail(`unknown option: ${option}`);
    }
    const assignment = argv[index + 1];
    const equals = assignment?.indexOf('=') ?? -1;
    if (!assignment || equals <= 0) {
      fail('--env expects NAME=VALUE');
    }
    env[assignment.slice(0, equals)] = assignment.slice(equals + 1);
    index += 1;
  }
  const command = argv.slice(separator + 1);
  if (command.length === 0) {
    fail('missing MCP server command after --');
  }
  return { projectPath, env, command };
}

function startMcp(projectPath, envOverrides, command) {
  const child = spawn(command[0], command.slice(1), {
    env: { ...process.env, ...envOverrides },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stdout = '';
  let stderr = '';
  let nextId = 1;
  let exitInfo = null;
  let spawnError = null;
  const messages = new Map();
  const waiters = new Map();
  const exitWaiters = [];
  const protocolErrors = [];

  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  child.on('error', (error) => {
    spawnError = error;
    failWaiters(`could not start MCP server: ${error.message}`);
  });
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
    let newline = stdout.indexOf('\n');
    while (newline !== -1) {
      const line = stdout.slice(0, newline).replace(/\r$/, '');
      stdout = stdout.slice(newline + 1);
      if (line === '') {
        protocolErrors.push('empty line on stdout');
      } else {
        try {
          const message = JSON.parse(line);
          if (typeof message.id === 'number') {
            const waiter = waiters.get(message.id);
            if (waiter) {
              waiters.delete(message.id);
              waiter.resolve(message);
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
    for (const resolveExit of exitWaiters.splice(0)) {
      resolveExit(exitInfo);
    }
  });

  function failWaiters(reason) {
    for (const waiter of waiters.values()) {
      waiter.reject(new Error(reason));
    }
    waiters.clear();
  }

  function waitForMessage(id, timeoutMs = 30_000) {
    return new Promise((resolve, reject) => {
      const existing = messages.get(id);
      if (existing) {
        messages.delete(id);
        resolve(existing);
        return;
      }
      if (spawnError !== null) {
        reject(new Error(`could not start MCP server: ${spawnError.message}`));
        return;
      }
      if (exitInfo !== null) {
        reject(new Error(`MCP server exited before answering (code ${String(exitInfo.code)})`));
        return;
      }
      const timer = setTimeout(() => {
        waiters.delete(id);
        const details = stderr.trim() === '' ? '' : `\nstderr:\n${stderr}`;
        reject(new Error(`timed out waiting for MCP response ${id}${details}`));
      }, timeoutMs);
      waiters.set(id, {
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  }

  function write(message) {
    if (child.exitCode !== null || !child.stdin.writable) {
      throw new Error(`MCP server stdin is closed${stderr.trim() === '' ? '' : `\nstderr:\n${stderr}`}`);
    }
    child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  async function request(method, params = {}) {
    const id = nextId;
    nextId += 1;
    write({ jsonrpc: '2.0', id, method, params });
    const message = await waitForMessage(id);
    if (message.error !== undefined) {
      throw new Error(`MCP ${method} failed: ${JSON.stringify(message.error)}`);
    }
    return message.result;
  }

  function notify(method, params = {}) {
    write({ jsonrpc: '2.0', method, params });
  }

  async function callTool(name, args) {
    const result = await request('tools/call', { name, arguments: args });
    const text = (result?.content ?? []).find((item) => item.type === 'text')?.text ?? '';
    if (result?.isError === true) {
      throw new Error(`tool ${name} returned an error: ${text}`);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`tool ${name} returned non-JSON text: ${text}`);
    }
  }

  function closeInput() {
    child.stdin.end();
  }

  function waitForExit(timeoutMs = 15_000) {
    return new Promise((resolve) => {
      if (exitInfo !== null) {
        resolve(exitInfo);
        return;
      }
      const timer = setTimeout(() => {
        resolve({ code: null, signal: null });
      }, timeoutMs);
      exitWaiters.push((info) => {
        clearTimeout(timer);
        resolve(info);
      });
    });
  }

  function kill() {
    if (child.exitCode === null) {
      child.kill();
    }
  }

  return {
    projectPath,
    request,
    notify,
    callTool,
    closeInput,
    waitForExit,
    kill,
    stderr: () => stderr,
    protocolErrors: () => protocolErrors,
  };
}

async function handshake(client) {
  const initialize = await client.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'doru-dist-external-agent', version: '1.0.0' },
  });
  assert(
    initialize?.serverInfo?.name === 'doru',
    `initialize returned unexpected serverInfo: ${JSON.stringify(initialize?.serverInfo)}`,
  );
  assert(
    typeof initialize?.serverInfo?.version === 'string' && initialize.serverInfo.version !== '',
    `initialize returned no version: ${JSON.stringify(initialize?.serverInfo)}`,
  );
  assert(
    initialize?.capabilities?.tools !== undefined,
    `initialize did not advertise tools: ${JSON.stringify(initialize?.capabilities)}`,
  );
  client.notify('notifications/initialized');
  return initialize;
}

async function closeCleanly(client, label) {
  const protocolErrors = client.protocolErrors();
  assert(protocolErrors.length === 0, `${label}: protocol errors: ${protocolErrors.join('; ')}`);
  client.closeInput();
  const exit = await client.waitForExit();
  assert(
    exit.code === 0,
    `${label}: MCP server did not exit cleanly (code ${String(exit.code)}, signal ${String(exit.signal)})` +
      (client.stderr().trim() === '' ? '' : `\nstderr:\n${client.stderr()}`),
  );
}

async function main() {
  const { projectPath, env, command } = parseArgs(process.argv.slice(2));
  mkdirSync(dirname(projectPath), { recursive: true });

  let first = null;
  let second = null;
  try {
    first = startMcp(projectPath, env, command);
    await handshake(first);

    const toolsList = await first.request('tools/list', {});
    const tools = toolsList?.tools ?? [];
    const names = tools.map((tool) => tool.name).sort();
    assert(
      JSON.stringify(names) === JSON.stringify(EXPECTED_TOOLS),
      `tools/list returned unexpected tools: ${JSON.stringify(names)}`,
    );
    for (const tool of tools) {
      assert(typeof tool.description === 'string' && tool.description !== '', `tool ${tool.name} has no description`);
      assert(tool.inputSchema?.type === 'object', `tool ${tool.name} has no object inputSchema`);
    }

    const statsBefore = await first.callTool('get_stats', {});
    assert(
      statsBefore.persons === 0 && statsBefore.families === 0,
      `fresh project stats are unexpected: ${JSON.stringify(statsBefore)}`,
    );

    const created = await first.callTool('add_person', {
      names: [{ givenName: 'External', surname: 'Agent' }],
      sex: 'U',
    });
    assert(created?.ok === true && typeof created.id === 'string', `add_person failed: ${JSON.stringify(created)}`);
    assert(
      created.person?.name === 'External Agent' && created.person?.sex === 'U',
      `add_person returned an unexpected person: ${JSON.stringify(created.person)}`,
    );
    const personId = created.id;

    const fact = await first.callTool('add_fact', {
      ownerType: 'person',
      ownerId: personId,
      type: 'BIRT',
      date: '1923',
      value: 'London',
    });
    assert(fact?.ok === true && fact.fact?.type === 'BIRT', `add_fact failed: ${JSON.stringify(fact)}`);
    assert(
      fact.fact?.value === 'London' && String(fact.fact?.date ?? '').includes('1923'),
      `add_fact returned an unexpected fact: ${JSON.stringify(fact.fact)}`,
    );

    const relative = await first.callTool('add_relative', {
      relation: 'child',
      anchorId: personId,
      person: { names: [{ givenName: 'Child', surname: 'Agent' }], sex: 'F' },
    });
    assert(
      relative?.ok === true && typeof relative.personId === 'string' && typeof relative.familyId === 'string',
      `add_relative failed: ${JSON.stringify(relative)}`,
    );

    const statsAfter = await first.callTool('get_stats', {});
    assert(
      statsAfter.persons === 2 && statsAfter.families === 1,
      `stats after mutations are unexpected: ${JSON.stringify(statsAfter)}`,
    );

    const query = await first.callTool('query_persons', { query: 'External' });
    assert(
      query?.items?.length === 1 && query.items[0]?.id === personId,
      `query_persons did not find the created person: ${JSON.stringify(query)}`,
    );
    const person = await first.callTool('get_person', { personId });
    assert(
      person?.person?.facts?.some((entry) => entry.type === 'BIRT' && entry.value === 'London') === true,
      `get_person did not return the added fact: ${JSON.stringify(person)}`,
    );
    assert(person?.families?.length === 1, `get_person did not return the created family: ${JSON.stringify(person)}`);

    await closeCleanly(first, 'first connection');

    // A second server process must see the committed project state: the
    // tools changed the .doru file, not just the first process's memory.
    second = startMcp(projectPath, env, command);
    await handshake(second);
    const reopened = await second.callTool('query_persons', { query: 'Agent' });
    assert(
      reopened?.items?.length === 2,
      `reopened project does not contain both persons: ${JSON.stringify(reopened)}`,
    );
    const reopenedPerson = await second.callTool('get_person', { personId });
    assert(
      reopenedPerson?.person?.facts?.some((entry) => entry.type === 'BIRT' && entry.value === 'London') === true,
      `reopened project lost the fact: ${JSON.stringify(reopenedPerson)}`,
    );
    await closeCleanly(second, 'reopened connection');
    console.log(`MCP external agent test passed for ${projectPath} (${tools.length} tools, mutations persisted)`);
  } catch (error) {
    first?.kill();
    second?.kill();
    fail(error instanceof Error ? error.message : String(error));
  }
}

await main();
