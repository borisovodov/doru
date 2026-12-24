import type { Logger } from '@doru/ai';

function send(level: 'debug' | 'info' | 'warn' | 'error', message: string, context?: Record<string, unknown>): void {
  try {
    window.doru.log(level, message, context);
  } catch {
    // Logging must never break the UI (e.g. a missing/closed preload bridge).
  }
}

/** Renderer log port: fire-and-forget IPC to the main logger (`renderer` scope). */
export const log: Logger = {
  debug: (message, context) => send('debug', message, context),
  info: (message, context) => send('info', message, context),
  warn: (message, context) => send('warn', message, context),
  error: (message, context) => send('error', message, context),
};
