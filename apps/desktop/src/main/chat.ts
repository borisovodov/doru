import { app } from 'electron';
import { dirname, join } from 'node:path';
import type { ToolSet } from 'ai';
import { SYSTEM_PROMPT, AgentToolBackend } from '@doru/agent-tools';
import {
  AcpAgentClient,
  AcpError,
  DORU_AI_MODEL,
  DORU_CHAT_PROVIDER_OPTIONS,
  buildLanguageModel,
  doruToolSet,
  runAgent,
  type AcpMcpServerEntry,
  type AcpPromptBlock,
  type AgentEvents,
  type AgentStep,
  type ChatMessage,
  type ChatSendResult,
  type ChatTranscriptMessage,
} from '@doru/ai';
import { loadAiSettings, type ResolvedAiSettings } from './ai-settings';
import { userErrorMessage, userMessageFor } from './ai-errors';
import { chatSessions } from './chat-sessions';
import { ensureDoruServer } from './doru-server';
import { doruModelInstalled } from './local-model';
import { logFilePath, loggerFor } from './log';
import { nls } from './nls';
import { ensureRuntime, runtimeFilePath } from './runtime';
import { acpClients, acpSessionOwner, projectWindows } from './state';

const chatLog = loggerFor('chat');

/**
 * The agent chat. Dóru owns every conversation as a persisted transcript
 * (the JSONL store in `@doru/chat-store`); the provider is only a transport.
 * Every turn builds its context from the transcript, so the flow is the same
 * for models and ACP agents — the difference is one adapter block.
 */

type ChatEvent = { sessionId: string } & ({ type: 'textDelta'; text: string } | { type: 'step'; step: AgentStep });

function doruMcpServerEntry(projectPath: string): AcpMcpServerEntry {
  // Run the headless MCP entry as plain Node (the same binary in Node mode)
  // rather than as an Electron main process: no Chromium, clean stdio on
  // Windows, and every helper gets its own process without a profile.
  // Untitled imported projects have an `untitled:<id>` desktop key while the
  // SQLite file lives at a temporary path; the MCP process opens the file
  // itself and needs the real path.
  const level = process.env['DORU_LOG_LEVEL'];
  return {
    name: 'doru',
    command: process.execPath,
    args: [join(app.getAppPath(), 'out/main/mcp.js'), runtimeFilePath(projectPath)],
    env: {
      ELECTRON_RUN_AS_NODE: '1',
      DORU_LOG_FILE: logFilePath(),
      ...(level !== undefined && level !== '' ? { DORU_LOG_LEVEL: level } : {}),
    },
  };
}

async function ensureAcpClient(
  projectPath: string,
  settings: ResolvedAiSettings,
  signal?: AbortSignal,
): Promise<AcpAgentClient> {
  const existing = acpClients.get(projectPath);
  if (existing) {
    return existing;
  }
  const client = new AcpAgentClient({
    command: settings.acpCommand,
    args: settings.acpArgs,
    cwd: dirname(projectPath),
    mcpServers: [doruMcpServerEntry(projectPath)],
    logger: loggerFor('acp'),
  });
  await client.start(signal);
  acpClients.set(projectPath, client);
  return client;
}

function projectEvents(projectPath: string, sessionId: string): AgentEvents {
  const window = projectWindows.get(projectPath);
  if (!window) {
    return {};
  }
  const send = (event: ChatEvent) => window.webContents.send('chat:event', event);
  return {
    onTextDelta: (text) => send({ sessionId, type: 'textDelta', text }),
    onStep: (step) => send({ sessionId, type: 'step', step }),
  };
}

/** In-flight chat runs per session; "Stop" aborts the signal. */
const chatAborts = new Map<string, AbortController>();

export function cancelChat(projectPath: string, sessionId: string): void {
  chatLog.debug('chat: cancel requested', { projectPath, sessionId });
  chatAborts.get(sessionId)?.abort();
}

/**
 * Non-sensitive run context for the log: no message contents, no tool
 * arguments or results — chat may carry family data that must never land in
 * doru.log.
 */
type ChatRunContext = {
  projectPath: string;
  sessionId: string;
  provider: string;
  model: string;
  messages: number;
};

function logRunError(message: string, context: ChatRunContext, error: unknown): void {
  let text = error instanceof Error ? error.message : String(error);
  let stack = error instanceof Error ? error.stack : undefined;
  if (error instanceof AcpError) {
    // The ACP client already logged the bounded agent output tail; keep the
    // run log focused on the failure itself. Its stack also embeds the raw
    // message with the output tail, so omit it for ACP failures.
    const tailStart = text.indexOf(' Last output: ');
    if (tailStart !== -1) {
      text = text.slice(0, tailStart);
    }
    stack = undefined;
  }
  chatLog.error(message, { ...context, error: text, stack });
}

/**
 * The transcript becomes the model conversation: user/assistant texts in
 * order plus the new user message. Tool steps stay display-only.
 */
function modelConversation(transcript: ChatTranscriptMessage[], userText: string): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const message of transcript) {
    if (message.content !== '') {
      messages.push({ role: message.role, content: message.content });
    }
  }
  messages.push({ role: 'user', content: userText });
  return messages;
}

/**
 * ACP has no roles in prompt blocks, so the replayed transcript is rendered
 * as a labeled conversation log between the system block and the new
 * question.
 */
function acpPromptBlocks(system: string, transcript: ChatTranscriptMessage[], userText: string): AcpPromptBlock[] {
  const history = transcript
    .filter((message) => message.content !== '')
    .map((message) => (message.role === 'user' ? `User: ${message.content}` : `Assistant: ${message.content}`))
    .join('\n');
  const blocks: AcpPromptBlock[] = [{ type: 'text', text: system }];
  if (history !== '') {
    blocks.push({ type: 'text', text: `Previous conversation:\n${history}` });
  }
  blocks.push({ type: 'text', text: userText });
  return blocks;
}

export async function sendChat(options: {
  projectPath: string;
  sessionId: string;
  text: string;
}): Promise<ChatSendResult> {
  const settings = loadAiSettings();
  const runContext: ChatRunContext = {
    projectPath: options.projectPath,
    sessionId: options.sessionId,
    provider: settings.provider.id,
    model: settings.model,
    messages: 1,
  };
  if (!settings.configured) {
    chatLog.warn('chat: provider is not configured', runContext);
    return {
      steps: [],
      finalText: '',
      error: nls.t('chat.errors.notConfigured'),
    };
  }
  const abort = new AbortController();
  chatAborts.set(options.sessionId, abort);
  const cancelled = (steps: AgentStep[]): ChatSendResult => ({
    steps,
    finalText: '',
    cancelled: true,
  });
  // The raw error goes to the log; the user sees a localized explanation.
  const fail = (error: unknown): ChatSendResult => {
    logRunError('chat: run failed', runContext, error);
    return { steps: [], finalText: '', error: userErrorMessage(error) };
  };

  chatLog.debug('chat: run started', runContext);
  const startedAt = Date.now();

  let result: ChatSendResult;
  try {
    const { runtime } = await ensureRuntime(options.projectPath);
    const events = projectEvents(options.projectPath, options.sessionId);
    const transcript = chatSessions().transcript(options.projectPath, options.sessionId);

    if (settings.provider.kind === 'acp') {
      let activeClient: AcpAgentClient | null = null;
      try {
        const client = await ensureAcpClient(options.projectPath, settings, abort.signal);
        activeClient = client;
        // One agent session serves the currently open chat session; opening
        // another chat session resets the agent session and replays the
        // whole transcript into it (Dóru owns the history, so the agent
        // needs no session/resume bookkeeping).
        const blocks: AcpPromptBlock[] =
          acpSessionOwner.get(options.projectPath) === options.sessionId
            ? [{ type: 'text', text: options.text }]
            : await (async () => {
                await client.resetSession(abort.signal);
                if (acpClients.get(options.projectPath) !== client) {
                  throw new AcpError(
                    'acp-connection-closed',
                    'The ACP client was replaced or closed while resetting the session',
                  );
                }
                acpSessionOwner.set(options.projectPath, options.sessionId);
                return acpPromptBlocks(SYSTEM_PROMPT, transcript, options.text);
              })();
        const acpResult = await client.prompt(blocks, events, abort.signal);
        result = { steps: acpResult.steps, finalText: acpResult.finalText };
      } catch (error) {
        // A cancelled or failed turn can leave the agent session or the
        // whole process unusable; drop both so the next turn starts fresh.
        // Only a client this turn actually used may be dropped: a pending
        // older start that fails after a close/reopen must not tear down the
        // healthy client cached for the new turn under the same project key.
        if (activeClient !== null) {
          if (acpClients.get(options.projectPath) === activeClient) {
            acpClients.delete(options.projectPath);
            acpSessionOwner.delete(options.projectPath);
          }
          void activeClient.close();
        }
        if (abort.signal.aborted) {
          chatLog.debug('chat: run cancelled', runContext);
          result = cancelled([]);
        } else {
          result = fail(error);
        }
      }
    } else {
      const backend = new AgentToolBackend(runtime.service, {
        person: {
          unnamed: nls.t('features.entity.person.unnamed'),
          missing: nls.t('features.entity.person.missing'),
        },
      });
      const isDoru = settings.provider.id === 'doru';
      if (isDoru && !doruModelInstalled()) {
        chatLog.warn('chat: Dóru AI model is not downloaded', runContext);
        result = { steps: [], finalText: '', error: nls.t('chat.errors.doruNotInstalled') };
      } else {
        let baseUrl = settings.baseUrl;
        let modelId = settings.model;
        if (isDoru) {
          // The endpoint is the managed sidecar; the model is the curated one.
          const server = await ensureDoruServer();
          baseUrl = server.baseUrl ?? '';
          modelId = DORU_AI_MODEL.id;
        }
        const model = buildLanguageModel({
          providerId: settings.provider.id,
          baseUrl,
          apiKey: settings.apiKey,
          model: modelId,
        });

        const tools: ToolSet = doruToolSet(backend);

        try {
          const agentResult = await runAgent({
            model,
            messages: modelConversation(transcript, options.text),
            system: SYSTEM_PROMPT,
            tools,
            events,
            signal: abort.signal,
            ...(settings.reasoning !== '' ? { reasoning: settings.reasoning } : {}),
            ...(isDoru ? { providerOptions: DORU_CHAT_PROVIDER_OPTIONS } : {}),
          });
          if (agentResult.error !== undefined) {
            // Raw stream error for the log; a localized message for the UI.
            chatLog.warn('chat: run error', { ...runContext, error: agentResult.error });
          }
          result = {
            steps: agentResult.steps,
            finalText: agentResult.finalText,
            ...(agentResult.error !== undefined ? { error: userMessageFor(agentResult.errorCode ?? 'unknown') } : {}),
          };
        } catch (error) {
          if (abort.signal.aborted) {
            chatLog.debug('chat: run cancelled', runContext);
            result = cancelled([]);
          } else {
            result = fail(error);
          }
        }
      }
    }
  } catch (error) {
    // ensureRuntime and anything else outside the inner handlers: convert
    // to an error result so the renderer shows it.
    if (abort.signal.aborted) {
      chatLog.debug('chat: run cancelled', runContext);
      result = cancelled([]);
    } else {
      result = fail(error);
    }
  } finally {
    if (chatAborts.get(options.sessionId) === abort) {
      chatAborts.delete(options.sessionId);
    }
  }

  if (!result.cancelled) {
    try {
      chatSessions().appendExchange(options.projectPath, options.sessionId, {
        user: options.text,
        assistant: {
          role: 'assistant',
          content: result.finalText,
          steps: result.steps,
          ...(result.error !== undefined ? { error: result.error } : {}),
        },
      });
    } catch (error) {
      chatLog.error('chat: could not persist the exchange', { ...runContext, error: String(error) });
    }
  }

  if (!result.cancelled && result.finalText === '' && result.steps.length === 0) {
    chatLog.warn('chat: run produced no text and no tool steps', { ...runContext, error: result.error });
  }
  if (result.error) {
    chatLog.warn('chat: run finished with an error', { ...runContext, error: result.error });
  }
  chatLog.debug('chat: run finished', {
    ...runContext,
    durationMs: Date.now() - startedAt,
    steps: result.steps.length,
    cancelled: result.cancelled === true,
  });
  return result;
}
