import { app } from 'electron';
import { join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import electronLog from 'electron-log/main';
import type { LogLevel } from 'electron-log';
import type { LogContext, Logger } from '@doru/ai';
import { formatLogMessage } from './log-format';

/**
 * The app-wide log: the console plus `<userData>/doru.log` (rotated at 5 MB
 * by electron-log). The console transport writes to stderr to keep stdout
 * clean. The default verbosity is `warn` — quiet on user machines; `npm run
 * dev` raises it to `debug`. `DORU_LOG_LEVEL` always wins.
 */

const LEVELS: Record<string, LogLevel> = {
  trace: 'silly',
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
};

const DEFAULT_LEVEL: LogLevel = import.meta.env.DEV ? 'debug' : 'warn';

function envLevel(): LogLevel {
  return LEVELS[process.env['DORU_LOG_LEVEL'] ?? ''] ?? DEFAULT_LEVEL;
}

/** The log file path (`<userData>/doru.log`); shared with the settings page. */
export function logFilePath(): string {
  return join(app.getPath('userData'), 'doru.log');
}

/** Creates the log file if it does not exist yet (nothing may have been
 *  logged at the current level), so "Open log file" always has a file to
 *  open. */
export function ensureLogFile(): void {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(logFilePath(), '', { flag: 'a' });
  } catch {
    // Ignore: openPath will fail harmlessly if the file cannot be created.
  }
}

electronLog.initialize();

// Console transport → stderr: keep stdout clean for CLI-style output and tests.
electronLog.transports.console.writeFn = ({ message }) => {
  console.error(...(message.data as unknown[]));
};

electronLog.transports.file.resolvePathFn = () => {
  try {
    return logFilePath();
  } catch {
    // electron-log resolves the path before Electron's app is ready in
    // some contexts (unit tests, headless runs): fall back to a relative
    // file name instead of surfacing an unhandled error.
    return 'doru.log';
  }
};
electronLog.transports.file.maxSize = 5 * 1024 * 1024;

electronLog.transports.console.level = envLevel();
electronLog.transports.file.level = envLevel();

export const log = electronLog;

/**
 * Known secrets registered by `secrets.ts` (API keys saved or loaded, and
 * keys being cleared). Kept in a small registry here so `secrets.ts` can
 * register values without `log.ts` importing `secrets.ts`.
 */
const knownSecrets = new Set<string>();

export function registerLogSecret(value: string): void {
  if (value !== '') {
    knownSecrets.add(value);
  }
}

function secretSnapshot(): string[] {
  return [...knownSecrets].sort((a, b) => b.length - a.length);
}

/**
 * A scoped logger implementing the structural `Logger` port. It applies the
 * adapter policy for records arriving from external sources (ACP, renderer,
 * child processes): context formatting, length limits and secret/token
 * redaction. File rotation stays exclusively with electron-log.
 */
export function loggerFor(scope: string): Logger {
  const scoped = electronLog.scope(scope);
  const emit =
    (write: (message: string) => void) =>
    (message: string, context?: LogContext): void => {
      write(formatLogMessage(message, context, secretSnapshot()));
    };
  return {
    debug: emit((message) => scoped.debug(message)),
    info: emit((message) => scoped.info(message)),
    warn: emit((message) => scoped.warn(message)),
    error: emit((message) => scoped.error(message)),
  };
}
