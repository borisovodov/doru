/**
 * Pure log formatting, redaction and truncation helpers shared by the main
 * process adapter (`main/log.ts`) and the MCP helper adapter (`mcp/log.ts`).
 * Nothing here imports Electron or Node APIs.
 */

export type LogLevelName = 'debug' | 'info' | 'warn' | 'error';

export const MAX_LOG_MESSAGE_LENGTH = 4096;
export const MAX_LOG_CONTEXT_LENGTH = 16 * 1024;
const MAX_LOG_CONTEXT_DEPTH = 8;
const MAX_LOG_CONTEXT_NODES = 256;
const TRUNCATION_MARKER = ' [truncated]';
const REDACTED = '[REDACTED]';

const ANSI_ESCAPE_RE = new RegExp(
  // oxlint-disable-next-line no-control-regex -- ANSI escape matching needs control characters
  '[\\u001B\\u009B][[\\]()#;?]*(?:(?:(?:[a-zA-Z\\d]*(?:;[-a-zA-Z\\d\\/#&.:=?%@~_]+)*)?\\u0007)|(?:(?:\\d{1,4}(?:[;:]\\d{0,4})*)?[\\dA-PR-TZcf-nq-uy=><~]))',
  'g',
);
const AUTHORIZATION_QUOTED_RE = /(\bauthorization["']?\s*[:=]\s*)(["'])([^"']*)\2/gi;
const AUTHORIZATION_HEADER_RE = /\b(authorization\s*[:=]\s*)(?:(?:Bearer|Basic|Digest|Token)\s+)?[^\s"',;]+/gi;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_KEY_QUOTED_RE =
  /(^|[^A-Za-z0-9_])(["']?(?:api[ _-]?key|apikey|access[_-]?token|refresh[_-]?token|auth[_-]?token|token|secret|password|passwd)["']?\s*[:=]\s*)(["'])((?:\\.|(?!\3)[^\\])*)(?:\3|$)/gim;
const SECRET_KEY_UNQUOTED_RE =
  /(^|[^A-Za-z0-9_])(["']?(?:api[ _-]?key|apikey|access[_-]?token|refresh[_-]?token|auth[_-]?token|token|secret|password|passwd)["']?\s*[:=]\s*)([^\s"'&,;]+)/gim;

/** Removes ANSI escape sequences from text. */
function stripAnsi(text: string): string {
  return text.replace(ANSI_ESCAPE_RE, '');
}

/**
 * Turns arbitrary text into a single log-safe line: strips ANSI escapes and
 * control characters, and maps line breaks/tabs to spaces.
 */
function sanitizeLogText(text: string): string {
  const withoutAnsi = stripAnsi(text);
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

/** Replaces known secrets and token-like patterns with `[REDACTED]`. */
function redactLogText(text: string, secrets?: Iterable<string>): string {
  let result = text;
  if (secrets !== undefined) {
    const known = new Set<string>();
    for (const secret of secrets) {
      if (secret === '') {
        continue;
      }
      known.add(secret);
      // A renderer bounding an oversized context may embed JSON-escaped text
      // in a string value; match both the original and escaped forms.
      const escaped = JSON.stringify(secret).slice(1, -1);
      if (escaped !== '' && escaped !== secret) {
        known.add(escaped);
      }
    }
    const ordered = [...known].sort((a, b) => b.length - a.length);
    for (const secret of ordered) {
      result = result.split(secret).join(REDACTED);
    }
  }
  result = result.replace(
    AUTHORIZATION_QUOTED_RE,
    (_match: string, prefix: string, quote: string) => `${prefix}${quote}${REDACTED}${quote}`,
  );
  result = result.replace(AUTHORIZATION_HEADER_RE, (_match: string, prefix: string) => `${prefix}${REDACTED}`);
  result = result.replace(BEARER_RE, `Bearer ${REDACTED}`);
  result = result.replace(
    SECRET_KEY_QUOTED_RE,
    (_match: string, prefix: string, keyPart: string, quote: string) =>
      `${prefix}${keyPart}${quote}${REDACTED}${quote}`,
  );
  result = result.replace(
    SECRET_KEY_UNQUOTED_RE,
    (_match: string, prefix: string, keyPart: string) => `${prefix}${keyPart}${REDACTED}`,
  );
  return result;
}

/** Keeps at most `maxLength` characters, marking a cut with `[truncated]`. */
function truncateLogText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  const keep = Math.max(0, maxLength - TRUNCATION_MARKER.length);
  return `${text.slice(0, keep)}${TRUNCATION_MARKER}`;
}

function contextReplacer(secrets?: readonly string[]): (_key: string, value: unknown) => unknown {
  const seen = new WeakSet<object>();
  return (_key: string, value: unknown): unknown => {
    if (value instanceof Error) {
      const normalized: Record<string, unknown> = { name: value.name, message: value.message };
      const code = (value as Error & { code?: unknown }).code;
      if (typeof code === 'string' || typeof code === 'number') {
        normalized['code'] = code;
      }
      if (value.stack !== undefined) {
        normalized['stack'] = value.stack;
      }
      return normalized;
    }
    if (typeof value === 'string') {
      // Redact before JSON escaping so secrets containing quotes or
      // backslashes are matched in their original form.
      return redactLogText(sanitizeLogText(value), secrets);
    }
    if (typeof value === 'bigint') {
      return value.toString();
    }
    if (typeof value === 'function') {
      return `[Function ${value.name || 'anonymous'}]`;
    }
    if (typeof value === 'symbol') {
      return value.toString();
    }
    if (value !== null && typeof value === 'object') {
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);
    }
    return value;
  };
}

function prepareLogText(text: string, maxLength: number, secrets?: Iterable<string>): string {
  return truncateLogText(redactLogText(sanitizeLogText(text), secrets), maxLength);
}

/**
 * Formats a message and optional structured context into one bounded,
 * redacted, single-line string. The caller supplies the level/scope/date
 * prefix (electron-log in main, the MCP adapter's own renderer).
 */
export function formatLogMessage(
  message: string,
  context?: Record<string, unknown>,
  secrets?: Iterable<string>,
): string {
  const secretList = secrets === undefined ? undefined : [...secrets];
  const safeMessage = prepareLogText(message, MAX_LOG_MESSAGE_LENGTH, secretList);
  if (context === undefined) {
    return safeMessage;
  }
  let contextText: string;
  try {
    const json = JSON.stringify(context, contextReplacer(secretList));
    if (json === '{}') {
      return safeMessage;
    }
    contextText = prepareLogText(json, MAX_LOG_CONTEXT_LENGTH, secretList);
  } catch {
    contextText = '[unserializable context]';
  }
  return contextText === '' ? safeMessage : `${safeMessage} ${contextText}`;
}

/**
 * Bounds the work needed to serialize renderer-supplied context before it is
 * passed to JSON.stringify: rejects shared/cyclic references, excessive
 * depth/node counts and oversized string content.
 */
export function isBoundedLogContext(value: unknown): boolean {
  const seen = new Set<object>();
  let nodes = 0;
  let chars = 2;
  const exceeds = (): boolean => nodes > MAX_LOG_CONTEXT_NODES || chars > MAX_LOG_CONTEXT_LENGTH;
  const visit = (item: unknown, depth: number): boolean => {
    nodes += 1;
    if (exceeds()) {
      return false;
    }
    if (item === null || item === undefined) {
      chars += 4;
      return !exceeds();
    }
    if (typeof item === 'string') {
      chars += item.length + 2;
      return !exceeds();
    }
    if (typeof item === 'number' || typeof item === 'boolean') {
      chars += 8;
      return !exceeds();
    }
    if (typeof item === 'bigint') {
      return false;
    }
    if (typeof item !== 'object') {
      return false;
    }
    if (depth > MAX_LOG_CONTEXT_DEPTH || seen.has(item)) {
      return false;
    }
    seen.add(item);
    chars += 2;
    if (exceeds()) {
      return false;
    }
    if (Array.isArray(item)) {
      for (const entry of item) {
        chars += 1;
        if (!visit(entry, depth + 1)) {
          return false;
        }
      }
      return true;
    }
    for (const key of Object.keys(item)) {
      chars += key.length + 4;
      if (exceeds()) {
        return false;
      }
      if (!visit((item as Record<string, unknown>)[key], depth + 1)) {
        return false;
      }
    }
    return true;
  };
  return visit(value, 0);
}

/** Local timestamp in the same layout electron-log uses for its file transport. */
export function formatLogTimestamp(date: Date): string {
  const pad = (value: number, width = 2): string => String(value).padStart(width, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}
