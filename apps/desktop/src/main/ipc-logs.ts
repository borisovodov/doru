import { ipcMain } from 'electron';
import type { LogContext } from '@doru/ai';
import { isBoundedLogContext, MAX_LOG_CONTEXT_LENGTH, MAX_LOG_MESSAGE_LENGTH } from './log-format';
import { loggerFor } from './log';

type RendererLogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: readonly RendererLogLevel[] = ['debug', 'info', 'warn', 'error'];
const MAX_RECORDS_PER_WINDOW = 30;
const RATE_WINDOW_MS = 1000;

interface RateBucket {
  windowStart: number;
  count: number;
}

const buckets = new Map<number, RateBucket>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function allowRecord(senderId: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(senderId);
  if (bucket === undefined || now - bucket.windowStart >= RATE_WINDOW_MS) {
    buckets.set(senderId, { windowStart: now, count: 1 });
    return true;
  }
  if (bucket.count >= MAX_RECORDS_PER_WINDOW) {
    return false;
  }
  bucket.count += 1;
  return true;
}

/**
 * Receives fire-and-forget log records from renderers. Records are validated
 * strictly (level whitelist, bounded message/context) and rate-limited per
 * webContents before reaching the main logger with the `renderer` scope.
 */
export function registerLogsIpc(): void {
  const rendererLog = loggerFor('renderer');

  ipcMain.on('logs:renderer', (event, payload: unknown) => {
    const sender = event.sender;
    if (!buckets.has(sender.id)) {
      sender.once('destroyed', () => {
        buckets.delete(sender.id);
      });
    }
    // Charge the quota before any validation or serialization work.
    if (!allowRecord(sender.id)) {
      return;
    }
    if (!isRecord(payload)) {
      return;
    }
    const level = payload['level'];
    const message = payload['message'];
    const rawContext = payload['context'];
    if (typeof level !== 'string' || !LEVELS.includes(level as RendererLogLevel)) {
      return;
    }
    if (typeof message !== 'string' || message.length === 0 || message.length > MAX_LOG_MESSAGE_LENGTH) {
      return;
    }
    let context: LogContext | undefined;
    if (rawContext !== undefined) {
      if (!isRecord(rawContext) || !isBoundedLogContext(rawContext)) {
        return;
      }
      let serialized: string;
      try {
        serialized = JSON.stringify(rawContext);
      } catch {
        return;
      }
      if (serialized.length > MAX_LOG_CONTEXT_LENGTH) {
        return;
      }
      context = rawContext;
    }
    switch (level as RendererLogLevel) {
      case 'debug':
        rendererLog.debug(message, context);
        break;
      case 'info':
        rendererLog.info(message, context);
        break;
      case 'warn':
        rendererLog.warn(message, context);
        break;
      case 'error':
        rendererLog.error(message, context);
        break;
    }
  });
}
