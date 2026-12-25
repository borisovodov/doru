import { spawn, type ChildProcess } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import {
  client,
  ndJsonStream,
  PROTOCOL_VERSION,
  RequestError,
  type AgentApp,
  type ClientApp,
  type ClientContext,
  type SessionBuilder,
  type Stream,
} from '@agentclientprotocol/sdk';
import type { AgentEvents, AgentStep } from './agent';
import { AcpError } from './errors';
import { SILENT_LOGGER, type Logger } from './log';

export interface AcpMcpServerEntry {
  name: string;
  command: string;
  args?: string[] | undefined;
  env?: Record<string, string> | undefined;
}

export interface AcpConnectorOptions {
  command: string;
  args: string[];
  cwd: string;
  mcpServers: AcpMcpServerEntry[];
  /** How long to wait for the agent to complete the ACP handshake. */
  startTimeoutMs?: number;
  /** Where ACP diagnostics go; the default drops every record. */
  logger?: Logger;
}

/** A text block of an ACP prompt (the protocol has no dedicated system role). */
export interface AcpPromptBlock {
  type: 'text';
  text: string;
}

interface ToolCallUpdateLike {
  toolCallId: string;
  name?: string | null;
  title?: string | null;
  rawInput?: unknown;
  status?: 'pending' | 'in_progress' | 'completed' | 'failed' | null;
  output?: unknown;
  rawOutput?: unknown;
}

type ActiveAcpSession = Awaited<ReturnType<SessionBuilder['start']>>;

/** Default ACP handshake timeout: generous enough for slow agent boots. */
const DEFAULT_START_TIMEOUT_MS = 60_000;

function abortError(): DOMException {
  return new DOMException('The operation was aborted', 'AbortError');
}

/**
 * After the handshake deadline the failure message is built only after a
 * short drain: the child may flush its startup output (a version banner,
 * a config error) right at the deadline, and the diagnostics must carry
 * it. The grace is invisible next to the default 60 s deadline and makes
 * the handshake-failure tests deterministic on slow CI boxes.
 */
const HANDSHAKE_DRAIN_GRACE_MS = 250;

const MAX_STDERR_LINE_LENGTH = 2 * 1024;
const MAX_STDERR_LINES = 100;
const MAX_STDERR_TAIL_LENGTH = 16 * 1024;
const TRUNCATION_MARKER = ' [truncated]';

const ANSI_ESCAPE_RE = new RegExp(
  // oxlint-disable-next-line no-control-regex -- ANSI escape matching needs control characters
  '[\\u001B\\u009B][[\\]()#;?]*(?:(?:(?:[a-zA-Z\\d]*(?:;[-a-zA-Z\\d\\/#&.:=?%@~_]+)*)?\\u0007)|(?:(?:\\d{1,4}(?:[;:]\\d{0,4})*)?[\\dA-PR-TZcf-nq-uy=><~]))',
  'g',
);

/** Strips terminal escape sequences and control characters from a log line. */
function stripStderrControl(value: string): string {
  const withoutAnsi = value.replace(ANSI_ESCAPE_RE, '');
  let result = '';
  for (const char of withoutAnsi) {
    const code = char.codePointAt(0) ?? 0;
    if (code === 0x09 || code === 0x0a || code === 0x0d) {
      result += ' ';
      continue;
    }
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      continue;
    }
    result += char;
  }
  return result;
}

/**
 * Bounded line-buffered stderr capture: joins partial lines across chunks,
 * caps a single line and the retained tail, and strips ANSI/control noise.
 */
class BoundedStderrBuffer {
  private readonly lines: string[] = [];
  private totalLength = 0;
  private partial = '';
  private partialTruncated = false;

  constructor(private readonly onLine: (line: string) => void) {}

  push(chunk: string): void {
    let start = 0;
    for (let index = 0; index < chunk.length; index += 1) {
      if (chunk[index] === '\n') {
        this.appendPartial(chunk.slice(start, index));
        this.completeLine();
        start = index + 1;
      }
    }
    if (start < chunk.length) {
      this.appendPartial(chunk.slice(start));
    }
  }

  flush(): void {
    if (this.partial.length > 0 || this.partialTruncated) {
      this.completeLine();
    }
  }

  tail(): string {
    const pending = this.pendingLine();
    const all = pending === undefined ? [...this.lines] : [...this.lines, pending];
    let text = all.join('\n');
    if (text.length > MAX_STDERR_TAIL_LENGTH) {
      const keep = MAX_STDERR_TAIL_LENGTH - TRUNCATION_MARKER.length;
      text = `${TRUNCATION_MARKER}${text.slice(-keep)}`;
    }
    return text;
  }

  private appendPartial(text: string): void {
    if (text.length === 0) {
      return;
    }
    if (this.partial.length >= MAX_STDERR_LINE_LENGTH) {
      this.partialTruncated = true;
      return;
    }
    const room = MAX_STDERR_LINE_LENGTH - this.partial.length;
    if (text.length > room) {
      this.partial += text.slice(0, room);
      this.partialTruncated = true;
    } else {
      this.partial += text;
    }
  }

  private pendingLine(): string | undefined {
    const clean = stripStderrControl(this.partial).trimEnd();
    if (clean === '') {
      return undefined;
    }
    if (this.partialTruncated || clean.length > MAX_STDERR_LINE_LENGTH) {
      const keep = Math.max(0, MAX_STDERR_LINE_LENGTH - TRUNCATION_MARKER.length);
      return `${clean.slice(0, keep)}${TRUNCATION_MARKER}`;
    }
    return clean;
  }

  private completeLine(): void {
    const line = this.pendingLine();
    this.partial = '';
    this.partialTruncated = false;
    if (line === undefined) {
      return;
    }
    this.addLine(line);
    this.onLine(line);
  }

  private addLine(line: string): void {
    this.lines.push(line);
    this.totalLength += line.length + (this.lines.length > 1 ? 1 : 0);
    while (
      this.lines.length > MAX_STDERR_LINES ||
      (this.lines.length > 1 && this.totalLength > MAX_STDERR_TAIL_LENGTH)
    ) {
      const removed = this.lines.shift();
      if (removed === undefined) {
        break;
      }
      if (this.lines.length > 0) {
        this.totalLength -= removed.length + 1;
      } else {
        this.totalLength = 0;
      }
    }
  }
}

export class AcpAgentClient {
  private readonly app: ClientApp;
  private readonly logger: Logger;
  private child: ChildProcess | null = null;
  private connection: ReturnType<ClientApp['connect']> | null = null;
  private session: ActiveAcpSession | null = null;
  private stderrBuffer: BoundedStderrBuffer | null = null;
  private stdoutTail = '';
  private closing = false;
  private readonly closingChildren = new WeakSet<ChildProcess>();
  /** Captured only until the session is up: after the handshake the stdout
   *  stream carries agent messages (family data) that must never be logged. */
  private captureStdout = false;
  private spawnFailed: Promise<never> | null = null;

  constructor(private readonly options: AcpConnectorOptions) {
    this.logger = options.logger ?? SILENT_LOGGER;
    this.app = client({ name: 'doru' });
  }

  private commandLine(): string {
    return [this.options.command, ...this.options.args].join(' ');
  }

  private stderrTail(): string {
    return this.stderrBuffer?.tail() ?? '';
  }

  private logHandshakeError(code: string, detail: string): void {
    this.logger.error('acp: handshake failed', {
      command: this.commandLine(),
      code,
      error: detail,
      stdoutTail: this.stdoutTail.trim(),
      stderrTail: this.stderrTail(),
    });
  }

  async start(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw abortError();
    }
    this.closing = false;
    this.registerPermissionHandler();
    const stream = this.spawnStream();
    this.connection = this.app.connect(stream);
    await this.startGuarded(() => this.openSession(signal), signal);
  }

  async startWithAgent(agentApp: AgentApp, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw abortError();
    }
    this.closing = false;
    this.registerPermissionHandler();
    this.connection = this.app.connect(agentApp);
    await this.startGuarded(() => this.openSession(signal), signal);
  }

  private async startGuarded(start: () => Promise<void>, signal?: AbortSignal): Promise<void> {
    try {
      await this.withStartGuard(start, signal);
    } catch (error) {
      await this.close();
      throw error;
    }
  }

  /**
   * ACP starts with initialize, then creates the first session on the same
   * connection. The connection stays open for later resetSession() calls.
   */
  private async openSession(signal?: AbortSignal): Promise<void> {
    const connection = this.connection;
    if (!connection) {
      throw new AcpError('acp-connection-closed', 'The ACP connection is not started');
    }
    const initialized = await connection.agent.request('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: {},
    });
    if (signal?.aborted) {
      throw abortError();
    }
    if (this.connection !== connection) {
      throw new AcpError('acp-connection-closed', 'The ACP connection closed while starting');
    }
    if (initialized.protocolVersion !== PROTOCOL_VERSION) {
      throw new AcpError(
        'acp-agent-error',
        `ACP agent negotiated unsupported protocol version ${String(initialized.protocolVersion)} (expected ${PROTOCOL_VERSION})`,
      );
    }
    await this.attach(connection.agent, signal);
  }

  /**
   * Starts a fresh agent session on the existing connection. Dóru owns the
   * conversation (the transcript) and replays it into a new agent session
   * when the user switches chat sessions, so the agent never needs
   * `session/resume` bookkeeping.
   */
  async resetSession(signal?: AbortSignal): Promise<void> {
    const connection = this.connection;
    if (!connection) {
      throw new AcpError('acp-connection-closed', 'The ACP connection is not started');
    }
    if (signal?.aborted) {
      await this.close();
      throw abortError();
    }
    // A session reset happens after the handshake, when stdout carries
    // protocol and family data: never capture it for diagnostics.
    this.captureStdout = false;
    this.stdoutTail = '';
    try {
      await this.withStartGuard(() => this.attach(connection.agent, signal), signal);
    } catch (error) {
      if (signal?.aborted) {
        await this.close();
      }
      throw error;
    }
  }

  /**
   * The handshake fails when the command is not an ACP agent at all (it may
   * sit in interactive mode forever) or cannot be spawned. Fail with the
   * agent's own diagnostics instead of hanging the chat turn.
   */
  private async withStartGuard(start: () => Promise<void>, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw abortError();
    }
    const timeoutMs = this.options.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    let onAbort: (() => void) | undefined;
    const aborted = new Promise<never>((_, reject) => {
      if (!signal) {
        return;
      }
      onAbort = () => {
        if (settled) {
          return;
        }
        settled = true;
        void this.close();
        reject(abortError());
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        void (async () => {
          // Let pending startup output arrive before the message is
          // built: the child may flush its diagnostics right at the
          // deadline (see HANDSHAKE_DRAIN_GRACE_MS).
          await new Promise((resolve) => setTimeout(resolve, HANDSHAKE_DRAIN_GRACE_MS));
          if (settled) {
            return;
          }
          settled = true;
          const detail = `did not answer the ACP handshake within ${timeoutMs} ms`;
          const message = this.rawFailure(detail);
          const wasClosing = this.closing;
          void this.close();
          if (!wasClosing) {
            this.logHandshakeError('acp-handshake-timeout', detail);
          }
          reject(new AcpError('acp-handshake-timeout', message));
        })();
      }, timeoutMs);
    });
    let attach: Promise<void>;
    try {
      attach = start();
    } catch (error) {
      settled = true;
      clearTimeout(timer);
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
      throw error;
    }
    const guardedAttach = attach.catch((error: unknown) => {
      // The agent died or rejected the session setup; the raw text stays on
      // the error for the log, the code picks the localized UI message.
      if (error instanceof AcpError) {
        if (!settled && !this.closing && !signal?.aborted) {
          this.logHandshakeError(error.code, error.message);
        }
        throw error;
      }
      if (error instanceof RequestError) {
        if (!settled && !this.closing && !signal?.aborted) {
          this.logHandshakeError('acp-agent-error', error.message);
        }
        throw new AcpError('acp-agent-error', error.message);
      }
      const detail = `closed the connection: ${error instanceof Error ? error.message : String(error)}`;
      if (!settled && !this.closing && !signal?.aborted) {
        this.logHandshakeError('acp-connection-closed', detail);
      }
      throw new AcpError('acp-connection-closed', this.rawFailure(detail));
    });
    try {
      await Promise.race([guardedAttach, timeout, aborted, this.spawnFailed ?? new Promise<never>(() => {})]);
    } finally {
      settled = true;
      clearTimeout(timer);
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    }
  }

  private rawFailure(detail: string): string {
    const command = this.commandLine();
    const limitTail = (value: string): string =>
      value.length > 4000 ? `${TRUNCATION_MARKER}${value.slice(-(4000 - TRUNCATION_MARKER.length))}` : value;
    const stdout = limitTail(this.stdoutTail.trim());
    const stderr = limitTail(this.stderrTail().trim());
    const outputs = [...(stdout === '' ? [] : [`stdout: ${stdout}`]), ...(stderr === '' ? [] : [`stderr: ${stderr}`])];
    const suffix = outputs.length === 0 ? '' : ` Last output: ${outputs.join('; ')}`;
    return `The ACP agent command ('${command}') ${detail}.${suffix}`;
  }

  private async attach(ctx: ClientContext, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw abortError();
    }
    const session = await ctx
      .buildSession({
        cwd: this.options.cwd,
        mcpServers: this.options.mcpServers.map((server) => ({
          name: server.name,
          command: server.command,
          args: server.args ?? [],
          env: Object.entries(server.env ?? {}).map(([name, value]) => ({ name, value })),
        })),
      })
      .start();
    if (signal?.aborted) {
      throw abortError();
    }
    this.session = session;
    // The handshake is done: stop keeping raw stdout for diagnostics —
    // from here on it carries the session protocol (family data).
    this.captureStdout = false;
  }

  /**
   * The agent asks before running a tool. Permissions are removed for now,
   * so every request auto-allows; the handler stays because the ACP protocol
   * requires the client to answer `session/request_permission`.
   */
  private registerPermissionHandler(): void {
    this.app.onRequest('session/request_permission', async ({ params }) => {
      const option = params.options.find((entry) => entry.kind.startsWith('allow'));
      if (option) {
        return { outcome: { outcome: 'selected', optionId: option.optionId } };
      }
      return { outcome: { outcome: 'cancelled' } };
    });
  }

  private spawnStream(): Stream {
    const child = spawn(this.options.command, this.options.args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;
    this.captureStdout = true;
    this.stdoutTail = '';
    const stderrBuffer = new BoundedStderrBuffer((line) => {
      this.logger.debug('acp: agent stderr', { line, command: this.commandLine() });
    });
    const stderrDecoder = new StringDecoder('utf8');
    const stdoutDecoder = new StringDecoder('utf8');
    this.stderrBuffer = stderrBuffer;
    this.spawnFailed = new Promise<never>((_, reject) => {
      child.on('error', (error: Error) => {
        this.logger.error('acp: spawn failed', { command: this.commandLine(), error: error.message });
        reject(new AcpError('acp-spawn-failed', error.message));
      });
    });
    child.on('close', (code, signal) => {
      stderrBuffer.flush();
      if (child.pid === undefined || this.closingChildren.has(child)) {
        return;
      }
      this.logger.warn('acp: agent exited unexpectedly', {
        command: this.commandLine(),
        exitCode: code,
        signal,
        stderrTail: stderrBuffer.tail(),
      });
    });
    // The agent's stderr is diagnostics, not protocol: split it into lines,
    // keep a bounded tail for failures, and stream it at debug level.
    child.stderr.on('data', (chunk: Uint8Array) => {
      stderrBuffer.push(stderrDecoder.write(chunk));
    });
    child.stderr.on('end', () => {
      const rest = stderrDecoder.end();
      if (rest !== '') {
        stderrBuffer.push(rest);
      }
    });
    // The agent can die mid-write (Stop button, handshake timeout): its
    // stdin pipe is gone and further writes fail with EPIPE. Swallow those
    // instead of letting them surface as uncaught exceptions.
    child.stdin.on('error', () => {});
    const output = new WritableStream<Uint8Array>({
      write(chunk) {
        if (child.exitCode !== null || !child.stdin.writable) {
          return;
        }
        try {
          child.stdin.write(chunk);
        } catch {
          // EPIPE thrown synchronously after the child exited.
        }
      },
      close() {
        if (child.exitCode === null && !child.stdin.destroyed) {
          child.stdin.end();
        }
      },
    });
    let stdoutClosed = false;
    const input = new ReadableStream<Uint8Array>({
      start: (controller) => {
        const close = () => {
          if (stdoutClosed) {
            return;
          }
          stdoutClosed = true;
          controller.close();
        };
        child.stdout.on('data', (chunk: Uint8Array) => {
          if (stdoutClosed) {
            return;
          }
          // Pre-handshake stdout is startup noise (version, help, banners);
          // keep a short tail for handshake-failure diagnostics only.
          if (this.captureStdout) {
            this.stdoutTail = (this.stdoutTail + stdoutDecoder.write(chunk)).slice(-4000);
          }
          controller.enqueue(chunk);
        });
        child.stdout.on('end', close);
      },
      cancel: () => {
        stdoutClosed = true;
      },
    });
    return ndJsonStream(output, input);
  }

  async prompt(
    blocks: AcpPromptBlock[],
    events?: AgentEvents,
    signal?: AbortSignal,
  ): Promise<{ steps: AgentStep[]; finalText: string }> {
    const session = this.session;
    if (!session) {
      throw new Error('ACP session is not started');
    }
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted', 'AbortError');
    }
    // Killing the child process is the ACP way to stop a running turn; the
    // session is recreated on the next prompt via start().
    const onAbort = () => {
      void this.close();
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    const steps: AgentStep[] = [];
    let finalText = '';
    try {
      // The prompt request and the update stream run concurrently: updates
      // arrive while the turn is still in flight, and nextUpdate() rejects
      // when the agent process dies (Stop button).
      // ACP has no dedicated system channel, so the instructions travel as a
      // leading text block in front of the user's message.
      const response = session.prompt(blocks);
      for (;;) {
        const message = await session.nextUpdate();
        if (message.kind === 'stop') {
          break;
        }
        const update = message.update;
        switch (update.sessionUpdate) {
          case 'agent_message_chunk': {
            const chunk = (update as { content?: { text?: string } }).content?.text ?? '';
            if (chunk) {
              finalText += chunk;
              events?.onTextDelta?.(chunk);
            }
            break;
          }
          case 'tool_call': {
            const call = update as unknown as ToolCallUpdateLike;
            const step: AgentStep = {
              type: 'toolCall',
              name: call.name ?? call.title ?? call.toolCallId,
              arguments: (call.rawInput as Record<string, unknown> | undefined) ?? {},
            };
            steps.push(step);
            events?.onStep?.(step);
            break;
          }
          case 'tool_call_update': {
            const call = update as unknown as ToolCallUpdateLike;
            if (call.status === 'completed') {
              const step: AgentStep = {
                type: 'toolResult',
                name: call.name ?? call.title ?? call.toolCallId,
                result: call.output ?? call.rawOutput ?? '',
              };
              steps.push(step);
              events?.onStep?.(step);
            } else if (call.status === 'failed') {
              const step: AgentStep = {
                type: 'toolError',
                name: call.name ?? call.title ?? call.toolCallId,
                message: typeof call.rawOutput === 'string' ? call.rawOutput : 'Tool failed',
              };
              steps.push(step);
              events?.onStep?.(step);
            }
            break;
          }
          default:
            break;
        }
      }
      await response;
      return { steps, finalText };
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      if (error instanceof AcpError) {
        if (!this.closing) {
          this.logger.error('acp: prompt failed', {
            command: this.commandLine(),
            code: error.code,
            error: error.message,
            stderrTail: this.stderrTail(),
          });
        }
        throw error;
      }
      if (error instanceof RequestError) {
        // The agent answered the turn with a JSON-RPC error (its own
        // failure — e.g. an unreachable model upstream).
        const message = error.message;
        if (!this.closing) {
          this.logger.error('acp: prompt failed', {
            command: this.commandLine(),
            code: 'acp-agent-error',
            error: message,
            rpcCode: error.code,
            stderrTail: this.stderrTail(),
          });
        }
        throw new AcpError('acp-agent-error', message);
      }
      const message = error instanceof Error ? error.message : String(error);
      if (!this.closing) {
        this.logger.error('acp: prompt failed', {
          command: this.commandLine(),
          code: 'acp-connection-closed',
          error: message,
          stderrTail: this.stderrTail(),
        });
      }
      throw new AcpError('acp-connection-closed', message);
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  async close(): Promise<void> {
    this.closing = true;
    this.session = null;
    const connection = this.connection;
    this.connection = null;
    connection?.close();
    const child = this.child;
    if (child) {
      if (child.exitCode === null && child.signalCode === null) {
        this.closingChildren.add(child);
      }
      child.kill();
    }
    this.child = null;
    this.captureStdout = false;
  }
}
