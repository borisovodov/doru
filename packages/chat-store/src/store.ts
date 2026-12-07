import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The chat-session store: Dóru owns every conversation as JSONL files in
 * `<baseDir>/<projectKeyHash>/`, independent of the AI provider. The
 * transcript is the single source of truth — providers are transports, and
 * every turn's context is replayed from here.
 *
 * Sessions are stored outside the `.doru` document on purpose: chat is not
 * family data and must not travel with the tree file.
 *
 * The store is generic over the assistant step type so it does not depend on
 * `@doru/ai`: the desktop app instantiates it with `AgentStep`.
 */

const INDEX_FILE = 'index.json';
const TITLE_MAX = 60;

/** Persisted metadata of one chat session. */
export interface ChatSessionMeta {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

/** One decoded line of a session's JSONL transcript file. */
export type TranscriptLine<TStep = unknown> =
  | { type: 'user'; content: string }
  | { type: 'assistant'; content: string; steps?: TStep[]; error?: string };

/**
 * A transcript entry reconstructed from the JSONL file: what the chat panel
 * displays and what every provider receives as context.
 */
export type ChatTranscriptEntry<TStep = unknown> =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; steps?: TStep[]; error?: string };

/**
 * The assistant half of a finished exchange. `role` is accepted for
 * structural compatibility with the app's assistant message shape; the store
 * writes its own JSONL line type and ignores it.
 */
export interface ChatAssistantEntry<TStep = unknown> {
  role?: 'assistant';
  content: string;
  steps?: TStep[];
  error?: string;
}

/** A finished turn: the user message and the assistant reply. */
export interface ChatExchange<TStep = unknown> {
  user: string;
  assistant: ChatAssistantEntry<TStep>;
}

/** Receives non-fatal storage warnings. */
export type ChatStoreWarn = (message: string) => void;

export interface ChatStoreOptions {
  /**
   * Receives non-fatal storage warnings (a corrupted index or transcript
   * line). Defaults to `console.warn`.
   */
  warn?: ChatStoreWarn;
}

interface SessionIndex {
  sessions: ChatSessionMeta[];
}

function projectKeyHash(projectKey: string): string {
  return createHash('sha256').update(projectKey).digest('hex').slice(0, 16);
}

function autoTitle(content: string): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  return flat.length > TITLE_MAX ? `${flat.slice(0, TITLE_MAX)}…` : flat;
}

export class ChatSessionsStore<TStep = unknown> {
  private readonly warn: ChatStoreWarn;

  constructor(
    private readonly baseDir: string,
    options: ChatStoreOptions = {},
  ) {
    this.warn = options.warn ?? ((message) => console.warn(message));
  }

  private projectDir(projectKey: string): string {
    return join(this.baseDir, projectKeyHash(projectKey));
  }

  private indexPath(projectKey: string): string {
    return join(this.projectDir(projectKey), INDEX_FILE);
  }

  private sessionFile(projectKey: string, id: string): string {
    return join(this.projectDir(projectKey), `${id}.jsonl`);
  }

  private readIndex(projectKey: string): SessionIndex {
    const file = this.indexPath(projectKey);
    if (!existsSync(file)) {
      return { sessions: [] };
    }
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as SessionIndex;
    } catch {
      this.warn(`chat sessions index for ${projectKey} is not valid JSON — ignored`);
      return { sessions: [] };
    }
  }

  private writeIndex(projectKey: string, index: SessionIndex): void {
    mkdirSync(this.projectDir(projectKey), { recursive: true });
    writeFileSync(this.indexPath(projectKey), `${JSON.stringify(index, null, 2)}\n`);
  }

  list(projectKey: string): ChatSessionMeta[] {
    return this.readIndex(projectKey)
      .sessions.slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ id, title, createdAt, updatedAt }) => ({ id, title, createdAt, updatedAt }));
  }

  create(projectKey: string): ChatSessionMeta {
    const now = Date.now();
    const record: ChatSessionMeta = { id: randomUUID(), title: '', createdAt: now, updatedAt: now };
    const index = this.readIndex(projectKey);
    index.sessions.push(record);
    this.writeIndex(projectKey, index);
    return { id: record.id, title: '', createdAt: now, updatedAt: now };
  }

  remove(projectKey: string, id: string): void {
    rmSync(this.sessionFile(projectKey, id), { force: true });
    const index = this.readIndex(projectKey);
    index.sessions = index.sessions.filter((entry) => entry.id !== id);
    if (index.sessions.length === 0) {
      rmSync(this.indexPath(projectKey), { force: true });
    } else {
      this.writeIndex(projectKey, index);
    }
  }

  transcript(projectKey: string, id: string): ChatTranscriptEntry<TStep>[] {
    const file = this.sessionFile(projectKey, id);
    if (!existsSync(file)) {
      return [];
    }
    const messages: ChatTranscriptEntry<TStep>[] = [];
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      if (line.trim() === '') {
        continue;
      }
      try {
        const record = JSON.parse(line) as TranscriptLine<TStep>;
        if (record.type === 'user') {
          messages.push({ role: 'user', content: record.content });
        } else {
          messages.push({
            role: 'assistant',
            content: record.content,
            ...(record.steps !== undefined ? { steps: record.steps } : {}),
            ...(record.error !== undefined ? { error: record.error } : {}),
          });
        }
      } catch {
        this.warn(`chat session line ignored (not valid JSON): ${file}`);
      }
    }
    return messages;
  }

  /**
   * Appends a finished turn (the user message and the assistant reply) and
   * refreshes the session metadata. The first user message becomes the
   * session title.
   */
  appendExchange(projectKey: string, id: string, exchange: ChatExchange<TStep>): void {
    const file = this.sessionFile(projectKey, id);
    mkdirSync(this.projectDir(projectKey), { recursive: true });
    const user: TranscriptLine<TStep> = { type: 'user', content: exchange.user };
    const assistant: TranscriptLine<TStep> = {
      type: 'assistant',
      content: exchange.assistant.content,
      ...(exchange.assistant.steps !== undefined ? { steps: exchange.assistant.steps } : {}),
      ...(exchange.assistant.error !== undefined ? { error: exchange.assistant.error } : {}),
    };
    appendFileSync(file, `${JSON.stringify(user)}\n${JSON.stringify(assistant)}\n`);

    const index = this.readIndex(projectKey);
    const record = index.sessions.find((entry) => entry.id === id);
    if (record) {
      record.updatedAt = Date.now();
      if (record.title === '') {
        record.title = autoTitle(exchange.user);
      }
      this.writeIndex(projectKey, index);
    }
  }
}
