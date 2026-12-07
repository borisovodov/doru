import { join } from 'node:path';
import { app } from 'electron';
import type { AgentStep } from '@doru/ai';
import { ChatSessionsStore } from '@doru/chat-store';
import { log } from './log';

let store: ChatSessionsStore<AgentStep> | null = null;

/**
 * The app-wide chat-session store rooted at `<userData>/sessions`; the JSONL
 * and index implementation lives in `@doru/chat-store`. Created on first use.
 */
export function chatSessions(): ChatSessionsStore<AgentStep> {
  store ??= new ChatSessionsStore<AgentStep>(join(app.getPath('userData'), 'sessions'), {
    warn: (message) => log.warn(message),
  });
  return store;
}
