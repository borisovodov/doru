#!/usr/bin/env node
// Exercises the installed app's AI chat against local mock providers.
//
// Usage:
//   chat-integration-test.mjs acp --exe <installed-app> [--app-arg <arg>]...
//   chat-integration-test.mjs acp --flatpak-app org.doru.doru [--app-arg <arg>]...
//   chat-integration-test.mjs openai --exe <installed-app> [--app-arg <arg>]...
//   chat-integration-test.mjs openai --flatpak-app org.doru.doru [--app-arg <arg>]...
//
// The app is started with an isolated DORU_USER_DATA and a remote debugging
// port; the test drives the renderer's window.doru bridge over CDP, which is
// the same preload -> IPC -> main path the chat panel uses. No UI clicks are
// needed, so the check behaves the same on headless Linux, macOS and Windows.
//
// ACP scenario:
//  - configures the acp provider with a mock ACP agent;
//  - checks that session/new carried the project cwd and Doru's MCP server
//    descriptor, and that the prompt reached the mock agent (system prompt +
//    user text);
//  - the mock agent connects to the passed MCP server, calls person_add and
//    replies, proving the real ACP -> MCP wiring;
//  - checks the chat reply, the persisted transcript and the tree change.
//
// OpenAI scenario:
//  - starts a local OpenAI-compatible HTTP server;
//  - configures the custom provider at that endpoint;
//  - checks the system prompt, user message and full tool list in the request;
//  - the mock streams a person_add tool call and a final reply;
//  - checks the chat reply, tool steps, transcript and tree change.

import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSTEM_PROMPT } from '../../../packages/agent-tools/src/prompt.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const EXPECTED_TOOLS = [
  'fact_add',
  'fact_delete',
  'fact_update',
  'family_get',
  'family_update',
  'person_add',
  'person_update',
  'tree_add_relative',
  'tree_get',
  'tree_query',
  'tree_stats',
];
const ACP_PROMPT = 'Add an ACP person to the tree.';
const OPENAI_PROMPT = 'Add an OpenAI person to the tree.';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function usage() {
  throw new Error(
    'usage: chat-integration-test.mjs <acp|openai> (--exe <path> | --flatpak-app <id>) [--cwd <dir>] [--app-arg <arg>]...',
  );
}

function parseArgs(argv) {
  const scenario = argv[0];
  if (scenario !== 'acp' && scenario !== 'openai') {
    usage();
  }
  const options = { scenario, exe: undefined, flatpakApp: undefined, cwd: undefined, appArgs: [] };
  for (let index = 1; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = argv[index + 1];
    if (arg === '--exe') {
      if (!value) {
        usage();
      }
      options.exe = value;
      index += 1;
    } else if (arg === '--flatpak-app') {
      if (!value) {
        usage();
      }
      options.flatpakApp = value;
      index += 1;
    } else if (arg === '--cwd') {
      if (!value) {
        usage();
      }
      options.cwd = value;
      index += 1;
    } else if (arg === '--app-arg') {
      if (value === undefined) {
        usage();
      }
      options.appArgs.push(value);
      index += 1;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!options.exe && !options.flatpakApp) {
    usage();
  }
  return options;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, timeoutMs, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${timeoutMs} ms: ${label}`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function freePort() {
  const server = createNetServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = address !== null && typeof address === 'object' ? address.port : 0;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

function launchInstalledApp(options, profile, port) {
  const switches = [`--remote-debugging-port=${port}`, '--remote-allow-origins=*', '--lang=en-US', ...options.appArgs];
  let command;
  let args;
  let env;
  if (options.flatpakApp) {
    command = 'flatpak';
    args = ['run', `--env=DORU_USER_DATA=${profile}`, '--env=DORU_LOG_LEVEL=debug', options.flatpakApp, ...switches];
    env = { ...process.env };
  } else {
    command = options.exe;
    args = switches;
    env = { ...process.env, DORU_USER_DATA: profile, DORU_LOG_LEVEL: 'debug' };
  }
  const child = spawn(command, args, {
    cwd: options.cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stdout = '';
  let stderr = '';
  let spawnError = null;
  child.on('error', (error) => {
    spawnError = error;
  });
  child.stdout?.on('data', (chunk) => {
    stdout += String(chunk);
  });
  child.stderr?.on('data', (chunk) => {
    stderr += String(chunk);
  });
  return {
    child,
    flatpakApp: options.flatpakApp,
    spawnError: () => spawnError,
    stdout: () => stdout,
    stderr: () => stderr,
    logs: () =>
      `--- app stdout ---\n${stdout}\n--- app stderr ---\n${stderr}` +
      (spawnError ? `\n--- spawn error ---\n${spawnError.message}` : ''),
  };
}

async function waitForChildExit(child, timeoutMs) {
  if (child.exitCode !== null) {
    return;
  }
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function closeApp(run, browser) {
  if (browser) {
    await withTimeout(browser.close(), 5_000, 'closing the CDP connection').catch(() => {});
  }
  if (run) {
    if (run.child.exitCode === null && run.spawnError() === null) {
      run.child.kill();
      await waitForChildExit(run.child, 5_000);
    }
    if (run.child.exitCode === null && run.spawnError() === null) {
      run.child.kill('SIGKILL');
      await waitForChildExit(run.child, 2_000);
    }
    if (run.flatpakApp) {
      spawnSync('flatpak', ['kill', run.flatpakApp], { stdio: 'ignore' });
    }
  }
}

async function connectToRenderer(run, port) {
  const deadline = Date.now() + 60_000;
  let targetReady = false;
  while (Date.now() < deadline) {
    if (run.spawnError() !== null) {
      throw new Error(`app could not be started\n${run.logs()}`);
    }
    if (run.child.exitCode !== null) {
      throw new Error(`app exited before the debugger came up\n${run.logs()}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (response.ok) {
        const targets = await response.json();
        if (Array.isArray(targets) && targets.some((target) => target?.type === 'page')) {
          targetReady = true;
          break;
        }
      }
    } catch {
      // The debugger socket is not listening yet.
    }
    await sleep(250);
  }
  if (!targetReady) {
    throw new Error(`the debugger did not expose a renderer page on port ${port}\n${run.logs()}`);
  }

  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  let page = null;
  const pageDeadline = Date.now() + 60_000;
  while (Date.now() < pageDeadline && page === null) {
    for (const context of browser.contexts()) {
      for (const candidate of context.pages()) {
        try {
          const ready = await candidate.evaluate(
            () => typeof window.doru !== 'undefined' && document.readyState !== 'loading',
          );
          if (ready) {
            page = candidate;
            break;
          }
        } catch {
          // The navigation/context is still settling.
        }
      }
      if (page !== null) {
        break;
      }
    }
    if (page === null) {
      await sleep(250);
    }
  }
  if (page === null) {
    await withTimeout(browser.close(), 5_000, 'closing the CDP connection').catch(() => {});
    throw new Error(`no renderer page with window.doru was found\n${run.logs()}`);
  }
  return { browser, page };
}

async function configureAndSend(page, settings, project, prompt) {
  return await withTimeout(
    page.evaluate(
      async ({ settings, project, prompt }) => {
        const configured = await window.doru.setAiSettings(settings);
        const opened = await window.doru.openProjectPath(project);
        const session = await window.doru.createChatSession(project);
        const result = await window.doru.sendChat(project, session.id, prompt);
        const transcript = await window.doru.getChatTranscript(project, session.id);
        return { configured, opened, session, result, transcript };
      },
      { settings, project, prompt },
    ),
    120_000,
    'the chat turn',
  );
}

async function findPerson(page, project, givenName, surname) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const found = await page.evaluate(
        async ({ project, givenName, surname }) => {
          const persons = await window.doru.listPersons(project);
          return (
            Array.isArray(persons) &&
            persons.some(
              (person) =>
                Array.isArray(person.names) &&
                person.names.some((name) => name.givenName === givenName && name.surname === surname),
            )
          );
        },
        { project, givenName, surname },
      );
      if (found) {
        return true;
      }
    } catch {
      // The tree reload after an external write may be in flight.
    }
    await sleep(250);
  }
  return false;
}

function assertTranscript(transcript, prompt, expectedReply) {
  assert(Array.isArray(transcript), `chat transcript is not an array: ${JSON.stringify(transcript)}`);
  assert(
    transcript.some((message) => message.role === 'user' && message.content === prompt),
    `chat transcript lacks the user message: ${JSON.stringify(transcript)}`,
  );
  const assistant = [...transcript].reverse().find((message) => message.role === 'assistant');
  assert(assistant !== undefined, `chat transcript lacks the assistant reply: ${JSON.stringify(transcript)}`);
  assert(
    assistant.content === expectedReply,
    `chat transcript has an unexpected assistant reply: ${JSON.stringify(assistant)}`,
  );
  return assistant;
}

function includeFailureContext(error, context) {
  if (error instanceof Error) {
    error.message = `${error.message}\n${context}`;
    return error;
  }
  return new Error(`${String(error)}\n${context}`);
}

function readAcpReport(reportPath) {
  try {
    return JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch {
    return null;
  }
}

function readAcpReportText(reportPath) {
  try {
    const raw = readFileSync(reportPath, 'utf8');
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  } catch {
    return '';
  }
}

function removeTestRoot(root) {
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    console.warn(`warning: could not remove ${root}: ${String(error)}`);
  }
}

async function runAcp(options) {
  const root = mkdtempSync(join(homedir(), 'doru-dist-acp-'));
  const project = join(root, 'Family Tree.doru');
  const profile = join(root, 'profile');
  mkdirSync(profile);
  const mockAgentSource = join(HERE, 'mock-acp-agent.mjs');
  const mockAgentPath = join(root, 'mock-acp-agent.mjs');
  copyFileSync(mockAgentSource, mockAgentPath);
  const reportPath = join(root, 'acp-report.json');

  let acpCommand;
  let acpArgs;
  if (options.flatpakApp) {
    // The Flatpak sandbox has no host Node; run the mock ACP agent through
    // the installed app's own binary in Node mode (the same trick the MCP
    // entry uses), with the script in the visible home directory.
    const wrapperPath = join(root, 'acp-agent-wrapper.sh');
    writeFileSync(wrapperPath, '#!/bin/sh\nexport ELECTRON_RUN_AS_NODE=1\nexec /app/bin/doru "$@"\n');
    chmodSync(wrapperPath, 0o755);
    acpCommand = wrapperPath;
    acpArgs = [mockAgentPath, reportPath];
  } else {
    acpCommand = process.execPath;
    acpArgs = [mockAgentPath, reportPath];
  }

  const port = await freePort();
  let run = null;
  let browser = null;
  let setup = null;
  let report = null;
  try {
    run = launchInstalledApp(options, profile, port);
    const connected = await connectToRenderer(run, port);
    browser = connected.browser;
    setup = await configureAndSend(connected.page, { provider: 'acp', acpCommand, acpArgs }, project, ACP_PROMPT);
    assert(setup.configured.configured === true, `ACP provider is not configured: ${JSON.stringify(setup.configured)}`);
    assert(setup.opened !== null, 'project open returned no binding');
    assert(setup.result.error === undefined, `ACP chat returned an error: ${JSON.stringify(setup.result.error)}`);
    assert(
      setup.result.finalText === 'ACP reply: MCP tool completed.',
      `ACP chat returned an unexpected reply: ${JSON.stringify(setup.result)}`,
    );
    assertTranscript(setup.transcript, ACP_PROMPT, 'ACP reply: MCP tool completed.');

    report = readAcpReport(reportPath);
    assert(report !== null, `mock ACP agent did not write a readable report at ${reportPath}`);
    assert(report.initialize !== null, `mock ACP agent never received initialize: ${JSON.stringify(report)}`);
    assert(report.sessions.length >= 1, `mock ACP agent never received session/new: ${JSON.stringify(report)}`);
    const sessionParams = report.sessions[0];
    assert(
      sessionParams.cwd === dirname(project),
      `ACP session cwd is wrong: expected ${dirname(project)}, got ${JSON.stringify(sessionParams.cwd)}`,
    );
    const servers = Array.isArray(sessionParams.mcpServers) ? sessionParams.mcpServers : [];
    const doruServer = servers.find((server) => server?.name === 'doru');
    assert(doruServer !== undefined, `ACP session/new lacks the doru MCP server: ${JSON.stringify(servers)}`);
    assert(
      typeof doruServer.command === 'string' && doruServer.command !== '',
      `ACP MCP server has no command: ${JSON.stringify(doruServer)}`,
    );
    assert(
      Array.isArray(doruServer.args) && doruServer.args.some((arg) => String(arg).endsWith('mcp.js')),
      `ACP MCP server args lack mcp.js: ${JSON.stringify(doruServer.args)}`,
    );
    assert(
      Array.isArray(doruServer.args) && doruServer.args.includes(project),
      `ACP MCP server args lack the project path: ${JSON.stringify(doruServer.args)}`,
    );
    const env = Array.isArray(doruServer.env) ? doruServer.env : [];
    assert(
      env.some((entry) => entry?.name === 'ELECTRON_RUN_AS_NODE' && entry?.value === '1'),
      `ACP MCP server env lacks ELECTRON_RUN_AS_NODE=1: ${JSON.stringify(doruServer.env)}`,
    );

    assert(
      report.prompts.length === 1,
      `mock ACP agent received unexpected prompts: ${JSON.stringify(report.prompts)}`,
    );
    const blocks = report.prompts[0].blocks;
    assert(blocks.length >= 2, `ACP prompt has too few text blocks: ${JSON.stringify(blocks)}`);
    assert(blocks[0] === SYSTEM_PROMPT, 'ACP prompt does not start with the shared system prompt');
    assert(blocks.at(-1) === ACP_PROMPT, `ACP prompt lacks the user message: ${JSON.stringify(blocks)}`);

    assert(report.mcp?.ok === true, `mock ACP agent MCP check failed: ${JSON.stringify(report.mcp)}`);
    assert(
      JSON.stringify(report.mcp.tools) === JSON.stringify(EXPECTED_TOOLS),
      `ACP MCP tools/list returned unexpected tools: ${JSON.stringify(report.mcp.tools)}`,
    );
    assert(
      report.mcp.toolResult?.ok === true && report.mcp.toolResult.person?.name === 'ACP Agent',
      `ACP MCP person_add returned an unexpected result: ${JSON.stringify(report.mcp.toolResult)}`,
    );
    assert(
      await findPerson(connected.page, project, 'ACP', 'Agent'),
      'the person created through the ACP agent did not appear in the tree',
    );
    console.log(`ACP provider integration test passed for ${project}`);
  } catch (error) {
    const reportText = report === null ? readAcpReportText(reportPath) : JSON.stringify(report, null, 2);
    const context = [
      run ? run.logs() : '',
      reportText !== '' ? `--- ACP report ---\n${reportText}` : '',
      setup
        ? `--- chat result ---\n${JSON.stringify({ result: setup.result, transcript: setup.transcript }, null, 2)}`
        : '',
    ]
      .filter((part) => part !== '')
      .join('\n');
    throw includeFailureContext(error, context);
  } finally {
    await closeApp(run, browser);
    removeTestRoot(root);
  }
}

async function startOpenAiMock() {
  const requests = [];
  const server = createHttpServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      try {
        body = raw === '' ? {} : JSON.parse(raw);
      } catch {
        body = {};
      }
      if (req.method === 'GET' && req.url === '/v1/models') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ object: 'list', data: [{ id: 'mock-model' }] }));
        return;
      }
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        requests.push(body);
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
        const sse = (chunk) => {
          if (res.writable) {
            res.write(`data: ${JSON.stringify(chunk)}\n\n`);
          }
        };
        const base = {
          id: 'chatcmpl-dist',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'mock-model',
        };
        const hasToolResult = Array.isArray(body.messages) && body.messages.some((message) => message?.role === 'tool');
        if (!hasToolResult) {
          sse({
            ...base,
            choices: [
              {
                index: 0,
                delta: {
                  role: 'assistant',
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call-openai-1',
                      type: 'function',
                      function: {
                        name: 'person_add',
                        arguments: JSON.stringify({
                          names: [{ givenName: 'OpenAI', surname: 'Agent' }],
                          sex: 'U',
                        }),
                      },
                    },
                  ],
                },
                finish_reason: null,
              },
            ],
          });
          sse({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] });
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }
        sse({
          ...base,
          choices: [
            {
              index: 0,
              delta: { content: 'OpenAI reply: tool completed.' },
              finish_reason: null,
            },
          ],
        });
        sse({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = address !== null && typeof address === 'object' ? address.port : 0;
  return {
    requests,
    baseUrl: `http://127.0.0.1:${port}/v1`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}

function contentText(content) {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('');
  }
  return '';
}

async function runOpenai(options) {
  const root = mkdtempSync(join(homedir(), 'doru-dist-openai-'));
  const project = join(root, 'Family Tree.doru');
  const profile = join(root, 'profile');
  mkdirSync(profile);

  const mock = await startOpenAiMock();
  const port = await freePort();
  let run = null;
  let browser = null;
  let setup = null;
  try {
    run = launchInstalledApp(options, profile, port);
    const connected = await connectToRenderer(run, port);
    browser = connected.browser;
    setup = await configureAndSend(
      connected.page,
      { provider: 'custom', baseUrl: mock.baseUrl, model: 'mock-model' },
      project,
      OPENAI_PROMPT,
    );
    assert(
      setup.configured.configured === true,
      `custom provider is not configured: ${JSON.stringify(setup.configured)}`,
    );
    assert(setup.opened !== null, 'project open returned no binding');
    assert(setup.result.error === undefined, `OpenAI chat returned an error: ${JSON.stringify(setup.result.error)}`);
    assert(
      setup.result.finalText === 'OpenAI reply: tool completed.',
      `OpenAI chat returned an unexpected reply: ${JSON.stringify(setup.result)}`,
    );
    assert(
      Array.isArray(setup.result.steps) &&
        setup.result.steps.some((step) => step.type === 'toolCall' && step.name === 'person_add') &&
        setup.result.steps.some((step) => step.type === 'toolResult' && step.name === 'person_add'),
      `OpenAI chat did not record the person_add tool step: ${JSON.stringify(setup.result.steps)}`,
    );
    const assistant = assertTranscript(setup.transcript, OPENAI_PROMPT, 'OpenAI reply: tool completed.');
    assert(
      Array.isArray(assistant.steps) &&
        assistant.steps.some((step) => step.type === 'toolCall' && step.name === 'person_add'),
      `OpenAI transcript lacks the tool step: ${JSON.stringify(assistant.steps)}`,
    );

    assert(mock.requests.length >= 2, `mock provider received ${mock.requests.length} request(s), expected 2`);
    const first = mock.requests[0];
    const messages = Array.isArray(first.messages) ? first.messages : [];
    const system = messages.find((message) => message?.role === 'system' || message?.role === 'developer');
    assert(system !== undefined, `provider request lacks a system message: ${JSON.stringify(messages)}`);
    assert(
      contentText(system.content) === SYSTEM_PROMPT,
      `provider request system prompt differs from SYSTEM_PROMPT: ${JSON.stringify(system.content)}`,
    );
    const user = messages.find((message) => message?.role === 'user');
    assert(user !== undefined, `provider request lacks the user message: ${JSON.stringify(messages)}`);
    assert(
      contentText(user.content) === OPENAI_PROMPT,
      `provider request user message differs: ${JSON.stringify(user.content)}`,
    );
    const tools = Array.isArray(first.tools) ? first.tools : [];
    const names = tools.map((tool) => tool?.function?.name ?? tool?.name).sort();
    assert(
      JSON.stringify(names) === JSON.stringify(EXPECTED_TOOLS),
      `provider request tools are unexpected: ${JSON.stringify(names)}`,
    );
    for (const tool of tools) {
      const fn = tool?.function ?? tool;
      assert(typeof fn?.description === 'string' && fn.description !== '', `tool ${fn?.name} has no description`);
      assert(fn?.parameters?.type === 'object', `tool ${fn?.name} has no object parameter schema`);
    }
    assert(
      mock.requests
        .slice(1)
        .some(
          (request) => Array.isArray(request.messages) && request.messages.some((message) => message?.role === 'tool'),
        ),
      `provider never received the tool result: ${JSON.stringify(mock.requests)}`,
    );
    assert(
      await findPerson(connected.page, project, 'OpenAI', 'Agent'),
      'the person created through the OpenAI provider did not appear in the tree',
    );
    console.log(`OpenAI provider integration test passed for ${project}`);
  } catch (error) {
    const context = [
      run ? run.logs() : '',
      `--- provider requests ---\n${JSON.stringify(mock.requests, null, 2)}`,
      setup
        ? `--- chat result ---\n${JSON.stringify({ result: setup.result, transcript: setup.transcript }, null, 2)}`
        : '',
    ]
      .filter((part) => part !== '')
      .join('\n');
    throw includeFailureContext(error, context);
  } finally {
    await closeApp(run, browser);
    await withTimeout(mock.close(), 5_000, 'closing the mock provider').catch(() => {});
    removeTestRoot(root);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.scenario === 'acp') {
    await runAcp(options);
  } else {
    await runOpenai(options);
  }
}

await main().catch((error) => {
  console.error(`::error::${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
