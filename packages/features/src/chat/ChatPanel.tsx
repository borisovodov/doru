import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus, Send, Square, Trash2 } from 'lucide-react';
import type { AgentStep, ChatSessionMeta, ChatTranscriptMessage } from '@doru/ai';
import { IconButton } from '@doru/ui';
import { Select, Textarea } from '@doru/ui';
import { nls } from '../nls';
import { ChatMarkdown } from './ChatMarkdown';
import './ChatPanel.css';

/* oxlint-disable react/no-array-index-key -- lists without stable ids use their position as identity */

/** Temporary draft key while a session is being created or deleted. */
const PENDING_DRAFT_KEY = '\u0000pending-session';

function withoutKey(drafts: Record<string, string>, key: string): Record<string, string> {
  if (!(key in drafts)) {
    return drafts;
  }
  return Object.fromEntries(Object.entries(drafts).filter(([entryKey]) => entryKey !== key));
}

function scopedKey(projectKey: string, key: string): string {
  return `${projectKey}\u0000${key}`;
}

function mergeDrafts(existing: string, incoming: string): string {
  if (existing === '') {
    return incoming;
  }
  if (incoming === '') {
    return existing;
  }
  return `${existing}\n${incoming}`;
}

function toPromise<T>(action: () => Promise<T>): Promise<T> {
  try {
    return Promise.resolve(action());
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

export interface ChatPanelProps {
  /** Identity of the project that owns the sessions and drafts shown here. */
  projectKey: string;
  messages: ChatTranscriptMessage[];
  busy: boolean;
  sessionPending: boolean;
  sessions: ChatSessionMeta[];
  activeSessionId: string | null;
  onSend: (text: string) => void;
  /** Stops the run and returns the sent message text ('' when none) so the input can restore it. */
  onStop: () => string;
  onSelectSession: (id: string) => void;
  /** Creates a session and returns its id, or null when nothing was created. */
  onNewSession: () => Promise<string | null>;
  /** Deletes a session and resolves with the active session id, or undefined when nothing was deleted. */
  onDeleteSession: (id: string) => Promise<string | null | undefined>;
  /** Copies text to the system clipboard (the desktop layer owns the access). */
  onCopy?: (text: string) => void;
  /** Opens a link from a markdown reply; without it, link clicks do nothing. */
  onOpenLink?: (url: string) => void;
}

export function ChatPanel({
  projectKey,
  messages,
  busy,
  sessionPending,
  sessions,
  activeSessionId,
  onSend,
  onStop,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onCopy,
  onOpenLink,
}: ChatPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pendingTokenRef = useRef(0);
  const restoreFocusRef = useRef(false);
  const previousProjectRef = useRef(projectKey);
  const visibleDraftRef = useRef('');
  const previousActiveRef = useRef<{ project: string; id: string | null }>({
    project: projectKey,
    id: activeSessionId,
  });

  const draftKey = pendingKey ?? activeSessionId ?? '';
  const draft = drafts[scopedKey(projectKey, draftKey)] ?? '';
  const controlsDisabled = busy || sessionPending;

  const focusInput = useCallback((moveCaretToEnd = false) => {
    const element = inputRef.current;
    if (!element || element.disabled) {
      return;
    }
    element.focus();
    if (moveCaretToEnd) {
      const end = element.value.length;
      element.setSelectionRange(end, end);
    }
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages, busy]);

  // Grow the input with its content, capped at the CSS max-height.
  useEffect(() => {
    const element = inputRef.current;
    if (!element) {
      return;
    }
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft]);

  // A project rebind (for example Save As on an untitled project) keeps the
  // panel mounted: invalidate the old project's pending operation and carry
  // the visible draft into the new project's session-less slot. Drafts that
  // belonged to the old project stay stored under its scope.
  useEffect(() => {
    const previousProject = previousProjectRef.current;
    if (previousProject === projectKey) {
      return;
    }
    previousProjectRef.current = projectKey;
    pendingTokenRef.current += 1;
    const oldPendingKey = pendingKey;
    const carried = visibleDraftRef.current;
    setDrafts((previous) => {
      let next = previous;
      if (oldPendingKey !== null) {
        next = withoutKey(next, scopedKey(previousProject, oldPendingKey));
      }
      if (carried !== '') {
        const target = scopedKey(projectKey, '');
        next = { ...next, [target]: mergeDrafts(next[target] ?? '', carried) };
      }
      return next;
    });
    setPendingKey(null);
  }, [projectKey, pendingKey]);

  useEffect(() => {
    visibleDraftRef.current = draft;
  }, [projectKey, draft]);

  // A session can be assigned after the user already started typing (initial
  // project load or the first send creating its session): carry that draft
  // over from the session-less key to the session that just became active.
  useEffect(() => {
    if (pendingKey !== null) {
      return;
    }
    const previous = previousActiveRef.current;
    if (previous.project !== projectKey) {
      // App changes the project key before useChat's effect clears the old
      // active session id, so an id equal to the previous one still belongs
      // to the old project. Wait for the new binding to supply its own id.
      if (activeSessionId === null || activeSessionId === previous.id) {
        previousActiveRef.current = { project: projectKey, id: null };
        return;
      }
      previousActiveRef.current = { project: projectKey, id: activeSessionId };
    } else {
      previousActiveRef.current = { project: projectKey, id: activeSessionId };
      if (activeSessionId === null || previous.id !== null) {
        return;
      }
    }
    setDrafts((previousDrafts) => {
      const sourceKey = scopedKey(projectKey, '');
      const unsent = previousDrafts[sourceKey];
      if (unsent === undefined || unsent === '') {
        return previousDrafts;
      }
      const targetKey = scopedKey(projectKey, activeSessionId);
      const existing = previousDrafts[targetKey] ?? '';
      return {
        ...withoutKey(previousDrafts, sourceKey),
        [targetKey]: mergeDrafts(existing, unsent),
      };
    });
  }, [activeSessionId, pendingKey, projectKey]);

  // Returning from a stopped run restores focus to the input, unless the user
  // has moved focus outside the chat panel in the meantime.
  useEffect(() => {
    if (busy || !restoreFocusRef.current) {
      return;
    }
    restoreFocusRef.current = false;
    const active = document.activeElement;
    const panel = panelRef.current;
    const focusIsInPanel = panel !== null && active instanceof Node && panel.contains(active);
    const focusIsSafe =
      active === null ||
      active === document.body ||
      active === document.documentElement ||
      focusIsInPanel ||
      (active instanceof HTMLElement && !active.isConnected);
    if (focusIsSafe) {
      focusInput(true);
    }
  }, [busy, focusInput]);

  const updateDraft = (value: string) => {
    setDrafts((previous) => ({ ...previous, [scopedKey(projectKey, draftKey)]: value }));
  };

  const submit = () => {
    const text = draft.trim();
    if (!text || busy || sessionPending) {
      return;
    }
    updateDraft('');
    onSend(text);
  };

  const stop = () => {
    const restored = onStop();
    restoreFocusRef.current = true;
    if (restored !== '') {
      setDrafts((previous) => ({ ...previous, [scopedKey(projectKey, draftKey)]: restored }));
    }
  };

  const startNewSession = () => {
    if (controlsDisabled || pendingKey !== null) {
      return;
    }
    const actionProject = projectKey;
    const fallbackKey = scopedKey(actionProject, activeSessionId ?? '');
    const key = scopedKey(actionProject, PENDING_DRAFT_KEY);
    const token = pendingTokenRef.current + 1;
    pendingTokenRef.current = token;
    setDrafts((previous) => ({ ...previous, [key]: '' }));
    setPendingKey(PENDING_DRAFT_KEY);
    const operation = toPromise(onNewSession);
    focusInput();
    const settle = (createdId: string | null) => {
      if (pendingTokenRef.current !== token) {
        return;
      }
      setDrafts((previous) => {
        const pendingDraft = previous[key] ?? '';
        let next = withoutKey(previous, key);
        if (createdId !== null) {
          if (pendingDraft !== '') {
            const targetKey = scopedKey(actionProject, createdId);
            next = { ...next, [targetKey]: mergeDrafts(next[targetKey] ?? '', pendingDraft) };
          }
        } else if (pendingDraft !== '') {
          next = { ...next, [fallbackKey]: mergeDrafts(next[fallbackKey] ?? '', pendingDraft) };
        }
        return next;
      });
      setPendingKey(null);
    };
    void operation.then(
      (createdId) => settle(createdId),
      (error: unknown) => {
        settle(null);
        console.error('chat: newSession failed', error);
      },
    );
  };

  const selectSession = (id: string, viaPointer: boolean) => {
    if (controlsDisabled || pendingKey !== null) {
      return;
    }
    onSelectSession(id);
    if (viaPointer) {
      focusInput();
    }
  };

  const deleteSession = (id: string) => {
    if (controlsDisabled || pendingKey !== null) {
      return;
    }
    const actionProject = projectKey;
    const fallbackKey = scopedKey(actionProject, activeSessionId ?? '');
    const key = scopedKey(actionProject, PENDING_DRAFT_KEY);
    const token = pendingTokenRef.current + 1;
    pendingTokenRef.current = token;
    setDrafts((previous) => ({ ...previous, [key]: '' }));
    setPendingKey(PENDING_DRAFT_KEY);
    const operation = toPromise(() => onDeleteSession(id));
    focusInput();
    const settle = (nextActiveId: string | null | undefined) => {
      if (pendingTokenRef.current !== token) {
        return;
      }
      setDrafts((previous) => {
        const pendingDraft = previous[key] ?? '';
        let next = withoutKey(previous, key);
        if (nextActiveId === undefined || nextActiveId === id) {
          // Nothing was deleted: keep the current session's draft and typed text.
          if (pendingDraft !== '') {
            next = { ...next, [fallbackKey]: mergeDrafts(next[fallbackKey] ?? '', pendingDraft) };
          }
          return next;
        }
        next = withoutKey(next, scopedKey(actionProject, id));
        const targetKey = scopedKey(actionProject, nextActiveId ?? '');
        if (pendingDraft !== '') {
          next = { ...next, [targetKey]: mergeDrafts(next[targetKey] ?? '', pendingDraft) };
        }
        return next;
      });
      setPendingKey(null);
    };
    void operation.then(
      (nextActiveId) => settle(nextActiveId),
      (error: unknown) => {
        settle(undefined);
        console.error('chat: deleteSession failed', error);
      },
    );
  };

  /** Copies the reply's raw markdown to the system clipboard. */
  const copyReply = (index: number, message: ChatTranscriptMessage) => {
    const text = message.content !== '' ? message.content : (message.error ?? '');
    if (text === '' || !onCopy) {
      return;
    }
    onCopy(text);
    setCopiedIndex(index);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopiedIndex(null), 1500);
  };

  return (
    <div className="chat-panel" ref={panelRef}>
      <SessionsHeader
        sessions={sessions}
        activeSessionId={activeSessionId}
        busy={busy}
        sessionPending={sessionPending}
        onSelectSession={selectSession}
        onNewSession={startNewSession}
        onDeleteSession={deleteSession}
      />
      <div className="chat-messages" ref={scrollRef} role="log" aria-label={nls.t('chat.title')}>
        {messages.map((message, index) => {
          const isLastUser = message.role === 'user' && busy && index === lastUserIndex(messages);
          const isEmptyAssistant =
            message.role === 'assistant' &&
            message.content === '' &&
            (message.steps?.length ?? 0) === 0 &&
            !message.error;
          return (
            <div
              key={index}
              className={`chat-message ${message.role}`}
              role="article"
              aria-label={message.role === 'user' ? nls.t('chat.role.user') : nls.t('chat.role.assistant')}
            >
              {message.role === 'user' ? (
                <>
                  <div className="chat-bubble">{message.content}</div>
                  {isLastUser ? <ThinkingDots /> : null}
                </>
              ) : isEmptyAssistant && busy ? null : (
                <div className="chat-assistant">
                  <div className="chat-bubble">
                    <div className="chat-text">
                      <ChatMarkdown text={message.content} {...(onOpenLink ? { onOpenLink } : {})} />
                    </div>
                    {message.steps?.map((step, stepIndex) => (
                      <ChatStep key={stepIndex} step={step} />
                    ))}
                    {message.error ? (
                      <div className="chat-error" role="alert">
                        {message.error}
                      </div>
                    ) : null}
                  </div>
                  {message.content !== '' || message.error ? (
                    <div className="chat-message-actions">
                      <IconButton
                        size="sm"
                        label={copiedIndex === index ? nls.t('chat.copied') : nls.t('chat.copy')}
                        icon={
                          copiedIndex === index ? (
                            <Check size={13} aria-hidden="true" />
                          ) : (
                            <Copy size={13} aria-hidden="true" />
                          )
                        }
                        onClick={() => copyReply(index, message)}
                      />
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="chat-input">
        <Textarea
          ref={inputRef}
          value={draft}
          placeholder={nls.t('chat.placeholder')}
          aria-label={nls.t('chat.inputLabel')}
          rows={1}
          disabled={busy}
          onChange={(event) => updateDraft(event.target.value)}
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter inserts a newline; IME composition
            // confirms with Enter too, so those keydowns must stay untouched.
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <IconButton
          size="lg"
          variant="primary"
          disabled={busy || sessionPending}
          label={nls.t('chat.send')}
          icon={<Send size={16} aria-hidden="true" />}
          onClick={submit}
        />
        {busy ? (
          <IconButton
            variant="secondary"
            size="lg"
            label={nls.t('chat.stop')}
            icon={<Square size={14} fill="currentColor" aria-hidden="true" />}
            onClick={stop}
          />
        ) : null}
      </div>
    </div>
  );
}

interface SessionsHeaderProps {
  sessions: ChatSessionMeta[];
  activeSessionId: string | null;
  busy: boolean;
  sessionPending: boolean;
  onSelectSession: (id: string, viaPointer: boolean) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
}

/** The session picker in the panel header: list, new, delete. */
function SessionsHeader({
  sessions,
  activeSessionId,
  busy,
  sessionPending,
  onSelectSession,
  onNewSession,
  onDeleteSession,
}: SessionsHeaderProps) {
  const pointerSelectRef = useRef(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const restoreSelectFocusRef = useRef(false);

  // Disabling the focused picker for a pending switch drops focus to the
  // document when a rendering update happens mid-load; put it back if the
  // user has not moved focus elsewhere.
  useEffect(() => {
    if (sessionPending || !restoreSelectFocusRef.current) {
      return;
    }
    restoreSelectFocusRef.current = false;
    const element = selectRef.current;
    if (!element || element.disabled) {
      return;
    }
    const active = document.activeElement;
    const focusLost =
      active === null ||
      active === document.body ||
      active === document.documentElement ||
      active === element ||
      (active instanceof HTMLElement && !active.isConnected);
    if (focusLost) {
      element.focus();
    }
  }, [sessionPending]);

  return (
    <div className="chat-sessions">
      <Select
        ref={selectRef}
        className="chat-session-select"
        value={activeSessionId ?? ''}
        disabled={busy || sessionPending || sessions.length === 0}
        aria-label={nls.t('chat.sessions.title')}
        onPointerDown={() => {
          pointerSelectRef.current = true;
        }}
        onKeyDown={() => {
          pointerSelectRef.current = false;
        }}
        onChange={(event) => {
          const viaPointer = pointerSelectRef.current;
          pointerSelectRef.current = false;
          restoreSelectFocusRef.current = !viaPointer;
          onSelectSession(event.target.value, viaPointer);
        }}
      >
        {sessions.map((session) => (
          <option key={session.id} value={session.id}>
            {session.title !== '' ? session.title : nls.t('chat.sessions.untitled')}
          </option>
        ))}
      </Select>
      <IconButton
        variant="secondary"
        disabled={busy || sessionPending}
        label={nls.t('chat.sessions.new')}
        icon={<Plus size={16} aria-hidden="true" />}
        onClick={onNewSession}
      />
      <IconButton
        variant="secondary"
        disabled={busy || sessionPending || !activeSessionId}
        label={nls.t('chat.sessions.delete')}
        icon={<Trash2 size={14} aria-hidden="true" />}
        onClick={() => {
          if (activeSessionId) {
            onDeleteSession(activeSessionId);
          }
        }}
      />
    </div>
  );
}

/** Shimmering dots shown under the sent message while the agent works. */
function ThinkingDots() {
  return (
    <div className="chat-thinking" role="status" aria-label={nls.t('chat.thinking')}>
      <span />
      <span />
      <span />
    </div>
  );
}

/** Index of the last user message; -1 when there is none. */
function lastUserIndex(messages: ChatTranscriptMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === 'user') {
      return index;
    }
  }
  return -1;
}

function ChatStep({ step }: { step: AgentStep }) {
  switch (step.type) {
    case 'toolCall':
      return <div className="chat-tool">{nls.t('chat.toolCall', step.name)}</div>;
    case 'toolResult':
      return (
        <div className="chat-tool-result">
          {truncate(typeof step.result === 'string' ? step.result : JSON.stringify(step.result))}
        </div>
      );
    case 'toolError':
      return (
        <div className="chat-tool-error" role="alert">
          {step.message}
        </div>
      );
    default:
      return null;
  }
}

function truncate(value: string, max = 400): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
