import { appendFileSync } from 'node:fs';
import type { Logger } from '@doru/agent-tools';
import { formatLogMessage, formatLogTimestamp, type LogLevelName } from '../main/log-format';

/**
 * MCP helper logging adapter. The headless MCP process is its own composition
 * root: diagnostics always go to stderr (stdout is the JSON-RPC channel), and
 * when the app launched the helper through ACP it also passes `DORU_LOG_FILE`
 * so warnings/errors are appended to the shared `doru.log`. The helper never
 * rotates or truncates the file; main owns rotation exclusively. Note that
 * electron-log counts only main's own bytes toward its 5 MB rotation
 * threshold, so helper appends are not part of that accounting. After a
 * write error the file sink is disabled for this process and reported once
 * to stderr. This adapter also has no access to main's known-secret
 * registry, so only token-pattern redaction applies; raw debug details may
 * echo an argument value. The file sink is also synchronous and runs before
 * a tool handler returns. These are accepted, documented limitations (see
 * docs/architecture.md).
 */

const LEVEL_RANK: Record<LogLevelName, number> = {
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
};

export interface McpLoggerOptions {
  scope?: string;
  env?: Record<string, string | undefined>;
  stderr?: (line: string) => void;
  now?: () => Date;
}

function resolveLevel(env: Record<string, string | undefined>): LogLevelName {
  const raw = env['DORU_LOG_LEVEL']?.trim().toLowerCase();
  switch (raw) {
    case 'trace':
    case 'debug':
      return 'debug';
    case 'info':
      return 'info';
    case 'warn':
      return 'warn';
    case 'error':
      return 'error';
    default:
      return 'warn';
  }
}

export function createMcpLogger(options: McpLoggerOptions = {}): Logger {
  const scope = options.scope ?? 'mcp';
  const env = options.env ?? process.env;
  const threshold = LEVEL_RANK[resolveLevel(env)];
  const rawFilePath = env['DORU_LOG_FILE']?.trim() ?? '';
  const filePath = rawFilePath === '' ? undefined : rawFilePath;
  const writeStderr =
    options.stderr ??
    ((line: string): void => {
      process.stderr.write(`${line}\n`);
    });
  const now = options.now ?? (() => new Date());
  let fileDisabled = false;

  const writeLine = (level: LogLevelName, message: string, context?: Record<string, unknown>): void => {
    if (LEVEL_RANK[level] < threshold) {
      return;
    }
    const text = formatLogMessage(message, context);
    const line = `[${formatLogTimestamp(now())}] [${level}] [${scope}] ${text}`;
    writeStderr(line);
    if (filePath === undefined || fileDisabled) {
      return;
    }
    try {
      // One appendFileSync call per record: open-write-close, no long-lived
      // descriptor, so main's rotation rename is never blocked on Windows.
      appendFileSync(filePath, `${line}\n`, { encoding: 'utf8', flag: 'a' });
    } catch (error) {
      fileDisabled = true;
      const detail = error instanceof Error ? error.message : String(error);
      const noticeText = formatLogMessage('could not write log file', { path: filePath, error: detail });
      writeStderr(`[${formatLogTimestamp(now())}] [warn] [${scope}] ${noticeText}`);
    }
  };

  return {
    debug: (message, context) => writeLine('debug', message, context),
    info: (message, context) => writeLine('info', message, context),
    warn: (message, context) => writeLine('warn', message, context),
    error: (message, context) => writeLine('error', message, context),
  };
}
