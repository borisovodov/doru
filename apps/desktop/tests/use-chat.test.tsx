import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ChatSendResult, ChatSessionMeta, ChatTranscriptMessage } from '@doru/ai';
import { useChat } from '../src/renderer/src/hooks/useChat';

function session(id: string, title = ''): ChatSessionMeta {
  return { id, title, createdAt: 0, updatedAt: 0 };
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface DoruOverrides {
  listChatSessions?: typeof window.doru.listChatSessions;
  getChatTranscript?: typeof window.doru.getChatTranscript;
  createChatSession?: typeof window.doru.createChatSession;
  deleteChatSession?: typeof window.doru.deleteChatSession;
  sendChat?: typeof window.doru.sendChat;
  cancelChat?: typeof window.doru.cancelChat;
  onChatEvent?: typeof window.doru.onChatEvent;
}

function installDoru(overrides: DoruOverrides = {}) {
  const api = {
    listChatSessions: vi.fn(async () => [] as ChatSessionMeta[]),
    getChatTranscript: vi.fn(async () => [] as ChatTranscriptMessage[]),
    createChatSession: vi.fn(async () => session('created')),
    deleteChatSession: vi.fn(async () => undefined),
    sendChat: vi.fn(async () => ({ finalText: '', steps: [] }) satisfies ChatSendResult),
    cancelChat: vi.fn(),
    onChatEvent: vi.fn(() => () => {}),
  };
  window.doru = { ...api, ...overrides } as unknown as typeof window.doru;
  return api;
}

const refreshTree = vi.fn(async () => true);

describe('useChat session operations', () => {
  it('serializes newSession so a second call while pending is ignored', async () => {
    const created = deferred<ChatSessionMeta>();
    const createChatSession = vi.fn(() => created.promise);
    let list = [session('s1', 'First')];
    const listChatSessions = vi.fn(async () => [...list]);
    installDoru({ createChatSession, listChatSessions });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let first: Promise<string | null> | undefined;
    let second: Promise<string | null> | undefined;
    act(() => {
      first = result.current.newSession();
      second = result.current.newSession();
    });
    expect(createChatSession).toHaveBeenCalledTimes(1);
    expect(result.current.sessionPending).toBe(true);

    list = [session('s1', 'First'), session('s2')];
    await act(async () => {
      created.resolve(session('s2'));
      await Promise.all([first, second]);
    });
    await waitFor(() => expect(result.current.activeSessionId).toBe('s2'));
    expect(await first).toBe('s2');
    expect(await second).toBeNull();
    expect(createChatSession).toHaveBeenCalledTimes(1);
    expect(result.current.sessionPending).toBe(false);
  });

  it('ignores a stale transcript after switching sessions', async () => {
    const s1Transcript = deferred<ChatTranscriptMessage[]>();
    const s2Transcript = deferred<ChatTranscriptMessage[]>();
    const getChatTranscript = vi.fn((_path: string, id: string) =>
      id === 's1' ? s1Transcript.promise : s2Transcript.promise,
    );
    installDoru({
      listChatSessions: vi.fn(async () => [session('s1'), session('s2')]),
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));
    await waitFor(() => expect(getChatTranscript).toHaveBeenCalledWith('/a.doru', 's1'));

    let switching: Promise<void> | undefined;
    act(() => {
      switching = result.current.switchSession('s2');
    });
    expect(result.current.activeSessionId).toBe('s2');

    await act(async () => {
      s2Transcript.resolve([{ role: 'assistant', content: 'second' }]);
      await switching;
    });
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'second' }]);

    await act(async () => {
      s1Transcript.resolve([{ role: 'assistant', content: 'stale' }]);
      await s1Transcript.promise;
      await Promise.resolve();
    });
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'second' }]);
  });

  it('ignores other session operations while one is pending and clears pending after resolve', async () => {
    const created = deferred<ChatSessionMeta>();
    const createChatSession = vi.fn(() => created.promise);
    const deleteChatSession = vi.fn(async () => undefined);
    let list = [session('s1', 'First'), session('s2', 'Second')];
    installDoru({
      listChatSessions: vi.fn(async () => [...list]),
      createChatSession,
      deleteChatSession,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let op: Promise<string | null> | undefined;
    let ignoredSwitch: Promise<void> | undefined;
    let ignoredDelete: Promise<string | null | undefined> | undefined;
    let ignoredNew: Promise<string | null> | undefined;
    act(() => {
      op = result.current.newSession();
      ignoredSwitch = result.current.switchSession('s2');
      ignoredDelete = result.current.deleteSession('s1');
      ignoredNew = result.current.newSession();
    });
    expect(result.current.sessionPending).toBe(true);
    expect(createChatSession).toHaveBeenCalledTimes(1);
    expect(deleteChatSession).not.toHaveBeenCalled();
    expect(result.current.activeSessionId).toBe('s1');

    await act(async () => {
      await Promise.all([ignoredSwitch, ignoredDelete, ignoredNew]);
    });
    expect(result.current.sessionPending).toBe(true);

    list = [session('s1', 'First'), session('s2', 'New')];
    await act(async () => {
      created.resolve(session('s2', 'New'));
      await op;
    });
    await waitFor(() => expect(result.current.activeSessionId).toBe('s2'));
    expect(result.current.sessionPending).toBe(false);

    // Later session operations work once pending clears.
    await act(async () => {
      await result.current.switchSession('s1');
    });
    expect(result.current.activeSessionId).toBe('s1');
  });

  it('clears pending after a rejected session operation and allows later operations', async () => {
    const createChatSession = vi.fn(async () => {
      throw new Error('boom');
    });
    installDoru({
      listChatSessions: vi.fn(async () => [session('s1'), session('s2')]),
      createChatSession,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    await act(async () => {
      await expect(result.current.newSession()).rejects.toThrow('boom');
    });
    expect(result.current.sessionPending).toBe(false);

    await act(async () => {
      await result.current.switchSession('s2');
    });
    expect(result.current.activeSessionId).toBe('s2');
  });

  it('ignores old project results and keeps the new project pending state isolated', async () => {
    const oldCreated = deferred<ChatSessionMeta>();
    const newCreated = deferred<ChatSessionMeta>();
    const oldTranscript = deferred<ChatTranscriptMessage[]>();
    const listA = [session('a1')];
    let listB = [session('b1')];
    const listChatSessions = vi.fn(async (path: string) => (path === '/a.doru' ? [...listA] : [...listB]));
    const createChatSession = vi.fn((path: string) => (path === '/a.doru' ? oldCreated.promise : newCreated.promise));
    const getChatTranscript = vi.fn((path: string, id: string) => {
      if (path === '/a.doru' && id === 'a1') {
        return oldTranscript.promise;
      }
      if (path === '/b.doru' && id === 'b1') {
        return Promise.resolve([{ role: 'assistant', content: 'B transcript' }] as ChatTranscriptMessage[]);
      }
      return Promise.resolve([] as ChatTranscriptMessage[]);
    });
    installDoru({ listChatSessions, createChatSession, getChatTranscript });

    const { result, rerender } = renderHook(({ path }) => useChat(path, refreshTree), {
      initialProps: { path: '/a.doru' },
    });
    await waitFor(() => expect(result.current.activeSessionId).toBe('a1'));

    let oldOp: Promise<string | null> | undefined;
    act(() => {
      oldOp = result.current.newSession();
    });
    expect(result.current.sessionPending).toBe(true);

    rerender({ path: '/b.doru' });
    await waitFor(() => expect(result.current.activeSessionId).toBe('b1'));
    await waitFor(() => expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'B transcript' }]));
    expect(result.current.sessionPending).toBe(false);

    let newOp: Promise<string | null> | undefined;
    act(() => {
      newOp = result.current.newSession();
    });
    expect(result.current.sessionPending).toBe(true);

    // The old project's create resolves: it must not clear B's pending state or data.
    await act(async () => {
      oldCreated.resolve(session('a2'));
      await oldOp;
    });
    expect(result.current.sessionPending).toBe(true);
    expect(result.current.activeSessionId).toBe('b1');

    await act(async () => {
      oldTranscript.resolve([{ role: 'assistant', content: 'A stale' }]);
      await oldTranscript.promise;
      await Promise.resolve();
    });
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'B transcript' }]);

    listB = [session('b1'), session('b2')];
    await act(async () => {
      newCreated.resolve(session('b2'));
      await newOp;
    });
    await waitFor(() => expect(result.current.activeSessionId).toBe('b2'));
    expect(result.current.sessionPending).toBe(false);
  });

  it('blocks sending while a session operation is pending', async () => {
    const created = deferred<ChatSessionMeta>();
    const sendChat = vi.fn(async () => ({ finalText: 'done', steps: [] }) satisfies ChatSendResult);
    let list = [session('s1')];
    installDoru({
      listChatSessions: vi.fn(async () => [...list]),
      createChatSession: vi.fn(() => created.promise),
      sendChat,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let op: Promise<string | null> | undefined;
    act(() => {
      op = result.current.newSession();
    });
    expect(result.current.sessionPending).toBe(true);

    await act(async () => {
      await result.current.sendChatMessage('blocked');
    });
    expect(sendChat).not.toHaveBeenCalled();
    expect(result.current.chatMessages).toEqual([]);
    expect(result.current.chatBusy).toBe(false);

    list = [session('s1'), session('s2')];
    await act(async () => {
      created.resolve(session('s2'));
      await op;
    });
    await waitFor(() => expect(result.current.activeSessionId).toBe('s2'));

    await act(async () => {
      await result.current.sendChatMessage('allowed');
    });
    expect(sendChat).toHaveBeenCalledWith('/a.doru', 's2', 'allowed');
  });

  it('serializes the implicit session creation of a first send with session operations', async () => {
    const created = deferred<ChatSessionMeta>();
    const createChatSession = vi.fn(() => created.promise);
    const sendChat = vi.fn(async () => ({ finalText: 'done', steps: [] }) satisfies ChatSendResult);
    let list: ChatSessionMeta[] = [];
    const listChatSessions = vi.fn(async () => [...list]);
    installDoru({ listChatSessions, createChatSession, sendChat });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await act(async () => {
      await Promise.resolve();
    });

    let sending: Promise<void> | undefined;
    act(() => {
      sending = result.current.sendChatMessage('hello');
    });
    expect(result.current.sessionPending).toBe(true);
    expect(createChatSession).toHaveBeenCalledTimes(1);

    let ignoredNew: Promise<string | null> | undefined;
    act(() => {
      ignoredNew = result.current.newSession();
    });
    expect(await ignoredNew).toBeNull();
    expect(createChatSession).toHaveBeenCalledTimes(1);
    expect(sendChat).not.toHaveBeenCalled();

    list = [session('created')];
    await act(async () => {
      created.resolve(session('created'));
      await sending;
    });
    expect(sendChat).toHaveBeenCalledWith('/a.doru', 'created', 'hello');
    expect(result.current.activeSessionId).toBe('created');
    expect(result.current.sessionPending).toBe(false);
    expect(result.current.chatBusy).toBe(false);
  });

  it('ignores a transcript read that started before a send in the same session', async () => {
    const initialTranscript = deferred<ChatTranscriptMessage[]>();
    const sendChat = deferred<ChatSendResult>();
    const getChatTranscript = vi.fn(() => initialTranscript.promise);
    const send = vi.fn(() => sendChat.promise);
    installDoru({
      listChatSessions: vi.fn(async () => [session('s1')]),
      getChatTranscript,
      sendChat: send,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));
    await waitFor(() => expect(getChatTranscript).toHaveBeenCalledWith('/a.doru', 's1'));

    let sending: Promise<void> | undefined;
    act(() => {
      sending = result.current.sendChatMessage('hello');
    });
    await act(async () => {
      sendChat.resolve({ finalText: 'done', steps: [] } satisfies ChatSendResult);
      await sending;
    });
    expect(result.current.chatMessages).toEqual([
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: 'done', steps: [], error: undefined },
    ]);

    await act(async () => {
      initialTranscript.resolve([{ role: 'assistant', content: 'stale' }]);
      await initialTranscript.promise;
      await Promise.resolve();
    });
    expect(result.current.chatMessages).toEqual([
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: 'done', steps: [], error: undefined },
    ]);
  });

  it('keeps the created session when listing fails after creating a session', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const created = vi.fn(async () => session('s2'));
    const listChatSessions = vi
      .fn()
      .mockResolvedValueOnce([session('s1')])
      .mockRejectedValueOnce(new Error('list failed'));
    const getChatTranscript = vi.fn(async (_path: string, id: string) =>
      id === 's2' ? ([{ role: 'assistant', content: 'from s2' }] as ChatTranscriptMessage[]) : [],
    );
    installDoru({
      listChatSessions,
      createChatSession: created,
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let createdId: string | null | undefined;
    await act(async () => {
      createdId = await result.current.newSession();
    });
    expect(createdId).toBe('s2');
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.sessions.map((item) => item.id)).toEqual(['s2', 's1']);
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'from s2' }]);
    expect(result.current.sessionPending).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('clears stale messages when switching to a transcript that fails to load', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const getChatTranscript = vi.fn(async (_path: string, id: string) => {
      if (id === 's2') {
        throw new Error('read failed');
      }
      return [{ role: 'assistant', content: 'from s1' }] as ChatTranscriptMessage[];
    });
    installDoru({
      listChatSessions: vi.fn(async () => [session('s1'), session('s2')]),
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));
    await waitFor(() => expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'from s1' }]));

    await act(async () => {
      await result.current.switchSession('s2');
    });
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.chatMessages).toEqual([]);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('selects the successor even when listing fails after delete', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let list = [session('s1'), session('s2')];
    const deleteChatSession = vi.fn(async (_path: string, id: string) => {
      list = list.filter((item) => item.id !== id);
    });
    const listChatSessions = vi
      .fn()
      .mockResolvedValueOnce([session('s1'), session('s2')])
      .mockRejectedValueOnce(new Error('list failed'));
    const getChatTranscript = vi.fn(async (_path: string, id: string) =>
      id === 's2' ? ([{ role: 'assistant', content: 'from s2' }] as ChatTranscriptMessage[]) : [],
    );
    installDoru({
      listChatSessions,
      deleteChatSession,
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let nextId: string | null | undefined;
    await act(async () => {
      nextId = await result.current.deleteSession('s1');
    });
    expect(nextId).toBe('s2');
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.sessions).toEqual([session('s2')]);
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 'from s2' }]);
    expect(result.current.sessionPending).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('keeps the created session id when loading its transcript fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let list = [session('s1')];
    const createChatSession = vi.fn(async () => {
      const created = session('s2');
      list = [...list, created];
      return created;
    });
    const getChatTranscript = vi.fn(async (_path: string, id: string) => {
      if (id === 's2') {
        throw new Error('read failed');
      }
      return [] as ChatTranscriptMessage[];
    });
    installDoru({
      listChatSessions: vi.fn(async () => [...list]),
      createChatSession,
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let createdId: string | null | undefined;
    await act(async () => {
      createdId = await result.current.newSession();
    });
    expect(createdId).toBe('s2');
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.sessionPending).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('keeps the next session id when loading its transcript fails after delete', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let list = [session('s1'), session('s2')];
    const deleteChatSession = vi.fn(async (_path: string, id: string) => {
      list = list.filter((item) => item.id !== id);
    });
    const getChatTranscript = vi.fn(async (_path: string, id: string) => {
      if (id === 's2') {
        throw new Error('read failed');
      }
      return [] as ChatTranscriptMessage[];
    });
    installDoru({
      listChatSessions: vi.fn(async () => [...list]),
      deleteChatSession,
      getChatTranscript,
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let nextId: string | null | undefined;
    await act(async () => {
      nextId = await result.current.deleteSession('s1');
    });
    expect(nextId).toBe('s2');
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.sessionPending).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('returns the next active session id from deleteSession', async () => {
    let list = [session('s1'), session('s2')];
    const deleteChatSession = vi.fn(async (_path: string, id: string) => {
      list = list.filter((item) => item.id !== id);
    });
    installDoru({
      listChatSessions: vi.fn(async () => [...list]),
      deleteChatSession,
      getChatTranscript: vi.fn(async (_path: string, id: string) => [{ role: 'assistant' as const, content: id }]),
    });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    await waitFor(() => expect(result.current.activeSessionId).toBe('s1'));

    let nextId: string | null | undefined;
    await act(async () => {
      nextId = await result.current.deleteSession('s1');
    });
    expect(nextId).toBe('s2');
    expect(result.current.activeSessionId).toBe('s2');
    expect(result.current.chatMessages).toEqual([{ role: 'assistant', content: 's2' }]);

    await act(async () => {
      nextId = await result.current.deleteSession('s2');
    });
    expect(nextId).toBeNull();
    expect(result.current.activeSessionId).toBeNull();
    expect(result.current.sessions).toEqual([]);
    expect(result.current.chatMessages).toEqual([]);
  });

  it('ignores the initial session list when a new session starts before it loads', async () => {
    const initialList = deferred<ChatSessionMeta[]>();
    const listChatSessions = vi
      .fn()
      .mockImplementationOnce(() => initialList.promise)
      .mockImplementationOnce(async () => [session('created')]);
    const createChatSession = vi.fn(async () => session('created'));
    installDoru({ listChatSessions, createChatSession });

    const { result } = renderHook(() => useChat('/a.doru', refreshTree));
    expect(listChatSessions).toHaveBeenCalledTimes(1);

    let creating: Promise<string | null> | undefined;
    act(() => {
      creating = result.current.newSession();
    });
    expect(result.current.sessionPending).toBe(true);
    await act(async () => {
      expect(await creating).toBe('created');
    });
    expect(result.current.activeSessionId).toBe('created');
    expect(result.current.sessions).toEqual([session('created')]);
    expect(result.current.sessionPending).toBe(false);

    // The slow bootstrap reply must not resurrect the old session list or switch back.
    await act(async () => {
      initialList.resolve([session('old')]);
      await initialList.promise;
      await Promise.resolve();
    });
    expect(result.current.sessions).toEqual([session('created')]);
    expect(result.current.activeSessionId).toBe('created');
  });
});
