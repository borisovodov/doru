import type { Logger } from '@doru/ai';

// Mirrors the main-process validation limits in main/log-format.ts and
// ipc-logs.ts so diagnostics are truncated, not dropped, before IPC.
const MAX_MESSAGE_LENGTH = 4096;
const MAX_CONTEXT_LENGTH = 16 * 1024;
const TRUNCATION_MARKER = ' [truncated]';

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, Math.max(0, maxLength - TRUNCATION_MARKER.length))}${TRUNCATION_MARKER}`;
}

function fitJsonString(text: string, maxSerializedLength: number): string {
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (JSON.stringify(text.slice(0, mid)).length <= maxSerializedLength) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return text.slice(0, low);
}

function boundContext(context: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (context === undefined) {
    return undefined;
  }
  let json: string;
  try {
    const serialized: unknown = JSON.stringify(context);
    if (typeof serialized !== 'string') {
      return { detail: '[unserializable context]' };
    }
    json = serialized;
  } catch {
    return { detail: '[unserializable context]' };
  }
  if (json.length <= MAX_CONTEXT_LENGTH) {
    return context;
  }
  const wrapperOverhead = JSON.stringify({ detail: '' }).length - 2;
  const markerLength = JSON.stringify(TRUNCATION_MARKER).length;
  const maxPrefixLength = MAX_CONTEXT_LENGTH - wrapperOverhead - markerLength;
  if (maxPrefixLength <= 0) {
    return { detail: TRUNCATION_MARKER.trim() };
  }
  return { detail: `${fitJsonString(json, maxPrefixLength)}${TRUNCATION_MARKER}` };
}

function send(level: 'debug' | 'info' | 'warn' | 'error', message: string, context?: Record<string, unknown>): void {
  try {
    window.doru.log(level, truncate(message, MAX_MESSAGE_LENGTH), boundContext(context));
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
