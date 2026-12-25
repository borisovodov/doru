import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatSessionMeta, ChatTranscriptMessage } from '@doru/ai';
import { log } from '../log';
import type { RefreshTree } from './tree/types';

/**
 * The chat panel hook: owns the session list and the transcript of the
 * active session. The main process is the source of truth (sessions live in
 * the JSONL store); the renderer only mirrors what it is told and streams
 * deltas of the active session into the transcript.
 */
export function useChat(projectPath: string | null | undefined, refreshTree: RefreshTree) {
  const [sessions, setSessions] = useState<ChatSessionMeta[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatTranscriptMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [sessionPending, setSessionPending] = useState(false);
  const activeIdRef = useRef<string | null>(null);
  const sessionsRef = useRef<ChatSessionMeta[]>([]);
  const sessionPendingRef = useRef(false);
  // Guards against the IPC ordering race: the invoke reply can beat the last
  // streamed `chat:event` deltas, which would otherwise append on top of the
  // already-finalized transcript ("Done.Done.").
  const runFinalized = useRef(true);
  const projectPathRef = useRef(projectPath);
  const epochRef = useRef(0);
  // Orders session-list refreshes so a slow earlier reply cannot overwrite a
  // newer list, and invalidates the initial project load once a session
  // operation starts.
  const listRequestRef = useRef(0);
  const sessionOpSeqRef = useRef(0);
  // Orders transcript reads against each other and against sends in the same
  // session, since IPC replies can arrive in any order.
  const transcriptSeqRef = useRef(0);

  // Bumping the generation during render makes stale async results from the
  // previous project unable to mutate the next project's state.
  if (projectPathRef.current !== projectPath) {
    projectPathRef.current = projectPath;
    epochRef.current += 1;
  }
  sessionsRef.current = sessions;

  const loadTranscript = useCallback(async (path: string, id: string, epoch: number) => {
    const request = ++transcriptSeqRef.current;
    try {
      const transcript = await window.doru.getChatTranscript(path, id);
      if (epochRef.current !== epoch || activeIdRef.current !== id || transcriptSeqRef.current !== request) {
        return;
      }
      runFinalized.current = true;
      setChatMessages(transcript);
    } catch (error) {
      // A transcript read failure must not masquerade as a failed session
      // mutation: the session change has already been committed. Drop the
      // previous session's messages so they cannot mix with the new one.
      if (epochRef.current === epoch && activeIdRef.current === id && transcriptSeqRef.current === request) {
        runFinalized.current = true;
        setChatMessages([]);
      }
      console.error('chat: load transcript failed', error);
    }
  }, []);

  const refreshSessions = useCallback(async (path: string, epoch: number): Promise<ChatSessionMeta[]> => {
    const request = ++listRequestRef.current;
    const list = await window.doru.listChatSessions(path);
    if (epochRef.current === epoch && listRequestRef.current === request) {
      setSessions(list);
    }
    return list;
  }, []);

  const tryRefreshSessions = useCallback(
    async (path: string, epoch: number): Promise<ChatSessionMeta[] | null> => {
      try {
        return await refreshSessions(path, epoch);
      } catch (error) {
        console.error('chat: list sessions failed', error);
        return null;
      }
    },
    [refreshSessions],
  );

  useEffect(() => {
    const epoch = epochRef.current;
    const opSeq = sessionOpSeqRef.current;
    sessionPendingRef.current = false;
    setSessionPending(false);
    runFinalized.current = true;
    activeIdRef.current = null;
    setActiveSessionId(null);
    setChatMessages([]);
    setChatBusy(false);
    setSessions([]);
    if (!projectPath) {
      return;
    }
    void (async () => {
      const list = await refreshSessions(projectPath, epoch);
      if (epochRef.current !== epoch || sessionOpSeqRef.current !== opSeq) {
        return;
      }
      const next = list[0]?.id ?? null;
      setActiveSessionId(next);
      activeIdRef.current = next;
      if (next) {
        await loadTranscript(projectPath, next, epoch);
      }
    })();
  }, [projectPath, refreshSessions, loadTranscript]);

  useEffect(() => {
    return window.doru.onChatEvent((event) => {
      // Stale events from another session or after the reply finalized are
      // dropped; the invoke reply carries the authoritative transcript.
      if (runFinalized.current || event.sessionId !== activeIdRef.current) {
        return;
      }
      if (event.type === 'textDelta') {
        setChatMessages((previous) => {
          const next = [...previous];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, content: last.content + event.text };
          }
          return next;
        });
      } else {
        const step = event.step;
        setChatMessages((previous) => {
          const next = [...previous];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, steps: [...(last.steps ?? []), step] };
          }
          return next;
        });
      }
    });
  }, []);

  const runSessionOp = useCallback(
    async <T>(operation: (epoch: number, path: string) => Promise<T>): Promise<T | null> => {
      if (!projectPath || sessionPendingRef.current) {
        return null;
      }
      const epoch = epochRef.current;
      const path = projectPath;
      sessionOpSeqRef.current += 1;
      sessionPendingRef.current = true;
      setSessionPending(true);
      try {
        return await operation(epoch, path);
      } finally {
        if (epochRef.current === epoch) {
          sessionPendingRef.current = false;
          setSessionPending(false);
        }
      }
    },
    [projectPath],
  );

  const switchSession = useCallback(
    async (id: string) => {
      if (!projectPath || chatBusy || sessionPendingRef.current || id === activeIdRef.current) {
        return;
      }
      await runSessionOp(async (epoch, path) => {
        if (epochRef.current !== epoch || id === activeIdRef.current) {
          return;
        }
        setActiveSessionId(id);
        activeIdRef.current = id;
        await loadTranscript(path, id, epoch);
      });
    },
    [projectPath, chatBusy, runSessionOp, loadTranscript],
  );

  const newSession = useCallback(async (): Promise<string | null> => {
    if (!projectPath || chatBusy || sessionPendingRef.current) {
      return null;
    }
    return runSessionOp(async (epoch, path) => {
      const created = await window.doru.createChatSession(path);
      if (epochRef.current !== epoch) {
        return null;
      }
      await tryRefreshSessions(path, epoch);
      if (epochRef.current !== epoch) {
        return null;
      }
      setSessions((previous) => (previous.some((item) => item.id === created.id) ? previous : [created, ...previous]));
      setActiveSessionId(created.id);
      activeIdRef.current = created.id;
      await loadTranscript(path, created.id, epoch);
      return epochRef.current === epoch ? created.id : null;
    });
  }, [projectPath, chatBusy, runSessionOp, tryRefreshSessions, loadTranscript]);

  const deleteSession = useCallback(
    async (id: string): Promise<string | null | undefined> => {
      if (!projectPath || chatBusy || sessionPendingRef.current) {
        return undefined;
      }
      return runSessionOp(async (epoch, path): Promise<string | null | undefined> => {
        await window.doru.deleteChatSession(path, id);
        if (epochRef.current !== epoch) {
          return undefined;
        }
        const deletingActive = activeIdRef.current === id;
        const list = await tryRefreshSessions(path, epoch);
        if (epochRef.current !== epoch) {
          return undefined;
        }
        const remaining = list ?? sessionsRef.current.filter((item) => item.id !== id);
        if (list === null) {
          setSessions(remaining);
        }
        if (!deletingActive) {
          return activeIdRef.current;
        }
        const next = remaining[0]?.id ?? null;
        setActiveSessionId(next);
        activeIdRef.current = next;
        if (next) {
          await loadTranscript(path, next, epoch);
        } else {
          runFinalized.current = true;
          setChatMessages([]);
        }
        return epochRef.current === epoch ? next : undefined;
      });
    },
    [projectPath, chatBusy, runSessionOp, tryRefreshSessions, loadTranscript],
  );

  const sendChatMessage = useCallback(
    async (text: string) => {
      if (!projectPath || chatBusy || sessionPendingRef.current) {
        return;
      }
      const epoch = epochRef.current;
      let sessionId = activeSessionId;
      if (!sessionId) {
        const createdId = await runSessionOp(async (opEpoch, path) => {
          const created = await window.doru.createChatSession(path);
          if (epochRef.current !== opEpoch) {
            return null;
          }
          setActiveSessionId(created.id);
          activeIdRef.current = created.id;
          await refreshSessions(path, opEpoch);
          return epochRef.current === opEpoch ? created.id : null;
        });
        if (!createdId || epochRef.current !== epoch) {
          return;
        }
        sessionId = createdId;
      }
      transcriptSeqRef.current += 1;
      runFinalized.current = false;
      setChatMessages((previous) => [
        ...previous,
        { role: 'user', content: text },
        { role: 'assistant', content: '', steps: [] },
      ]);
      setChatBusy(true);
      try {
        const result = await window.doru.sendChat(projectPath, sessionId, text);
        if (epochRef.current !== epoch) {
          return;
        }
        // The run is over: the reply carries the authoritative text and
        // steps; any streamed deltas arriving after this point are stale.
        runFinalized.current = true;
        setChatMessages((previous) => {
          const next = [...previous];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant' && !result.cancelled) {
            next[next.length - 1] = {
              role: 'assistant',
              content: result.finalText,
              steps: result.steps,
              error: result.error,
            };
          }
          return next;
        });
      } catch (error) {
        if (epochRef.current !== epoch) {
          return;
        }
        // The IPC itself rejected (main-process crash, serialization, …):
        // surface it in the transcript instead of leaving an empty bubble.
        const message = error instanceof Error ? error.message : String(error);
        log.error('chat: sendChat failed', { error: message });
        setChatMessages((previous) => {
          const next = [...previous];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, error: message };
          }
          return next;
        });
      } finally {
        if (epochRef.current === epoch) {
          setChatBusy(false);
        }
      }
      // The title may have been generated by the first exchange.
      if (epochRef.current === epoch) {
        void refreshSessions(projectPath, epoch);
        void refreshTree();
      }
    },
    [projectPath, chatBusy, activeSessionId, runSessionOp, refreshSessions, refreshTree],
  );

  const cancelChat = useCallback((): string => {
    if (projectPath && activeSessionId) {
      window.doru.cancelChat(projectPath, activeSessionId);
    }
    // Stop doubles as "oops, wrong wording": the sent message leaves the
    // transcript and its text goes back to the input for editing.
    const lastUser = [...chatMessages].reverse().find((message) => message.role === 'user');
    setChatMessages((previous) => {
      const next = [...previous];
      // Drop the in-flight assistant bubble (may hold partial text/steps).
      if (next[next.length - 1]?.role === 'assistant') {
        next.pop();
      }
      for (let index = next.length - 1; index >= 0; index -= 1) {
        if (next[index]?.role === 'user') {
          next.splice(index, 1);
          break;
        }
      }
      return next;
    });
    return lastUser?.content ?? '';
  }, [projectPath, activeSessionId, chatMessages]);

  return {
    sessions,
    activeSessionId,
    chatMessages,
    chatBusy,
    sessionPending,
    sendChatMessage,
    cancelChat,
    switchSession,
    newSession,
    deleteSession,
  };
}
