import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import type { ChatSessionMeta } from '@doru/ai';
import { ChatPanel, type ChatPanelProps } from '../src/chat';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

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

interface SetupOptions {
  outside?: boolean;
}

function setup(overrides: Partial<ChatPanelProps> = {}, options: SetupOptions = {}) {
  const props: ChatPanelProps = {
    projectKey: 'project-a',
    messages: [],
    busy: false,
    sessionPending: false,
    sessions: [session('s1', 'First')],
    activeSessionId: 's1',
    onSend: vi.fn(),
    onStop: vi.fn(() => ''),
    onSelectSession: vi.fn(),
    onNewSession: vi.fn(async () => null),
    onDeleteSession: vi.fn(async () => null),
    ...overrides,
  };
  const renderTree = () => (
    <>
      <ChatPanel {...props} />
      {options.outside ? <input aria-label="outside" /> : null}
    </>
  );
  const view = renderUi(renderTree());
  const rerenderPanel = (next: Partial<ChatPanelProps>) => {
    Object.assign(props, next);
    view.rerender(renderTree());
  };
  return { ...view, props, rerenderPanel };
}

const inputLabel = nls.t('chat.inputLabel');
const sessionLabel = nls.t('chat.sessions.title');
const newLabel = nls.t('chat.sessions.new');
const deleteLabel = nls.t('chat.sessions.delete');
const sendLabel = nls.t('chat.send');

function input(): HTMLTextAreaElement {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: inputLabel });
}

function sessionSelect(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>('combobox', { name: sessionLabel });
}

describe('ChatPanel focus and drafts', () => {
  it('focuses the input immediately on new chat and migrates the pending draft', async () => {
    const created = deferred<string | null>();
    const { props, rerenderPanel } = setup({
      sessions: [session('s1', 'First')],
      onNewSession: vi.fn(() => created.promise),
    });

    fireEvent.change(input(), { target: { value: 'old draft' } });
    fireEvent.click(screen.getByRole('button', { name: newLabel }));

    expect(props.onNewSession).toHaveBeenCalledOnce();
    expect(input()).toHaveFocus();
    expect(input()).toHaveValue('');

    // The parent reports the pending operation and the real session id.
    rerenderPanel({
      sessionPending: true,
      sessions: [session('s1', 'First'), session('s2')],
      activeSessionId: 's2',
    });
    fireEvent.change(input(), { target: { value: 'typed while creating' } });
    expect(input()).toHaveValue('typed while creating');

    await act(async () => {
      created.resolve('s2');
      await created.promise;
    });
    rerenderPanel({ sessionPending: false });
    expect(input()).toHaveValue('typed while creating');
    expect(input()).toHaveFocus();
  });

  it('restores the current draft when a new session is not created or fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerenderPanel } = setup({
      sessions: [session('s1', 'First')],
      onNewSession: vi.fn(async () => null),
    });

    fireEvent.change(input(), { target: { value: 'keep me' } });
    fireEvent.click(screen.getByRole('button', { name: newLabel }));
    expect(input()).toHaveValue('');
    await act(async () => {
      await Promise.resolve();
    });
    expect(input()).toHaveValue('keep me');
    expect(input()).toHaveFocus();

    rerenderPanel({ onNewSession: vi.fn(async () => Promise.reject(new Error('boom'))) });
    fireEvent.click(screen.getByRole('button', { name: newLabel }));
    expect(input()).toHaveValue('');
    await act(async () => {
      await Promise.resolve();
    });
    expect(input()).toHaveValue('keep me');
    expect(input()).toHaveFocus();
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  it('keeps text typed while a new session fails to be created', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failed = deferred<string | null>();
    setup({
      sessions: [session('s1', 'First')],
      onNewSession: vi.fn(() => failed.promise),
    });

    fireEvent.change(input(), { target: { value: 'old draft' } });
    fireEvent.click(screen.getByRole('button', { name: newLabel }));
    fireEvent.change(input(), { target: { value: 'typed while creating' } });

    await act(async () => {
      failed.reject(new Error('boom'));
      await failed.promise.catch(() => undefined);
    });
    expect(input()).toHaveValue('old draft\ntyped while creating');
    expect(input()).toHaveFocus();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('focuses the input for pointer session selection but not keyboard selection', () => {
    const pointer = setup({ sessions: [session('s1', 'First'), session('s2', 'Second')] });
    const select = sessionSelect();
    select.focus();
    fireEvent.pointerDown(select);
    fireEvent.change(select, { target: { value: 's2' } });

    expect(pointer.props.onSelectSession).toHaveBeenCalledWith('s2');
    expect(input()).toHaveFocus();
    expect(select).not.toHaveFocus();

    pointer.unmount();

    const keyboard = setup({ sessions: [session('s1', 'First'), session('s2', 'Second')] });
    const keyboardSelect = sessionSelect();
    keyboardSelect.focus();
    fireEvent.keyDown(keyboardSelect, { key: 'ArrowDown' });
    fireEvent.change(keyboardSelect, { target: { value: 's2' } });

    expect(keyboard.props.onSelectSession).toHaveBeenCalledWith('s2');
    expect(keyboardSelect).toHaveFocus();
    expect(input()).not.toHaveFocus();
  });

  it('focuses the input after deleting a session, including the last one', async () => {
    const { props, rerenderPanel } = setup({
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
    });

    fireEvent.click(screen.getByRole('button', { name: deleteLabel }));
    expect(props.onDeleteSession).toHaveBeenCalledWith('s1');
    expect(input()).toHaveFocus();

    await act(async () => {
      await Promise.resolve();
    });
    rerenderPanel({ sessions: [], activeSessionId: null });
    expect(input()).toHaveFocus();
    expect(screen.getByRole('button', { name: deleteLabel })).toBeDisabled();
  });

  it('keeps text typed while a session is being deleted and migrates it to the next session', async () => {
    const deleted = deferred<string | null>();
    const { rerenderPanel } = setup({
      sessions: [session('s1', 'First'), session('s2', 'Second')],
      activeSessionId: 's1',
      onDeleteSession: vi.fn(() => deleted.promise),
    });

    fireEvent.change(input(), { target: { value: 'draft one' } });
    fireEvent.click(screen.getByRole('button', { name: deleteLabel }));
    expect(input()).toHaveValue('');
    fireEvent.change(input(), { target: { value: 'typed while deleting' } });

    await act(async () => {
      deleted.resolve('s2');
      await deleted.promise;
    });
    rerenderPanel({
      sessionPending: false,
      sessions: [session('s2', 'Second')],
      activeSessionId: 's2',
    });
    expect(input()).toHaveValue('typed while deleting');
    expect(input()).toHaveFocus();
  });

  it('restores the next session draft when nothing was typed during deletion', async () => {
    const deleted = deferred<string | null>();
    const { rerenderPanel } = setup({
      sessions: [session('s1', 'First'), session('s2', 'Second')],
      activeSessionId: 's1',
      onDeleteSession: vi.fn(() => deleted.promise),
    });

    fireEvent.change(input(), { target: { value: 'draft one' } });
    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's2' } });
    rerenderPanel({ activeSessionId: 's2' });
    fireEvent.change(input(), { target: { value: 'draft two' } });
    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's1' } });
    rerenderPanel({ activeSessionId: 's1' });

    fireEvent.click(screen.getByRole('button', { name: deleteLabel }));
    await act(async () => {
      deleted.resolve('s2');
      await deleted.promise;
    });
    rerenderPanel({
      sessionPending: false,
      sessions: [session('s2', 'Second')],
      activeSessionId: 's2',
    });
    expect(input()).toHaveValue('draft two');
  });

  it('keeps the draft when deleting a session fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failed = deferred<string | null | undefined>();
    setup({
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
      onDeleteSession: vi.fn(() => failed.promise),
    });

    fireEvent.change(input(), { target: { value: 'keep delete' } });
    fireEvent.click(screen.getByRole('button', { name: deleteLabel }));
    fireEvent.change(input(), { target: { value: 'typed while deleting' } });

    await act(async () => {
      failed.reject(new Error('boom'));
      await failed.promise.catch(() => undefined);
    });
    expect(input()).toHaveValue('keep delete\ntyped while deleting');
    expect(input()).toHaveFocus();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('preserves the replacement session draft when typing during deletion', async () => {
    const deleted = deferred<string | null>();
    const { rerenderPanel } = setup({
      sessions: [session('s1', 'First'), session('s2', 'Second')],
      activeSessionId: 's1',
      onDeleteSession: vi.fn(() => deleted.promise),
    });

    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's2' } });
    rerenderPanel({ activeSessionId: 's2' });
    fireEvent.change(input(), { target: { value: 'saved in two' } });
    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's1' } });
    rerenderPanel({ activeSessionId: 's1' });

    fireEvent.click(screen.getByRole('button', { name: deleteLabel }));
    fireEvent.change(input(), { target: { value: 'typed while deleting' } });
    await act(async () => {
      deleted.resolve('s2');
      await deleted.promise;
    });
    rerenderPanel({
      sessions: [session('s2', 'Second')],
      activeSessionId: 's2',
    });
    expect(input()).toHaveValue('saved in two\ntyped while deleting');
  });

  it('invalidates pending session operations when the project changes', async () => {
    const created = deferred<string | null>();
    const nextNewSession = vi.fn(async () => 'b2');
    const { rerenderPanel } = setup({
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
      onNewSession: vi.fn(() => created.promise),
    });

    fireEvent.change(input(), { target: { value: 'draft in A' } });
    fireEvent.click(screen.getByRole('button', { name: newLabel }));
    fireEvent.change(input(), { target: { value: 'pending in A' } });

    rerenderPanel({
      projectKey: 'project-b',
      sessionPending: false,
      sessions: [session('b1', 'B chat')],
      activeSessionId: 'b1',
      onNewSession: nextNewSession,
    });
    // The visible draft moves with the panel, but into project B's own scope.
    expect(input()).toHaveValue('pending in A');
    fireEvent.change(input(), { target: { value: 'typing in B' } });
    expect(input()).toHaveValue('typing in B');

    // The old project's reply must not claim or move the new project's draft.
    await act(async () => {
      created.resolve('a2');
      await created.promise;
    });
    expect(input()).toHaveValue('typing in B');

    // Session actions work again in the new project immediately.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: newLabel }));
      await Promise.resolve();
    });
    expect(nextNewSession).toHaveBeenCalledOnce();
  });

  it('carries the visible draft through a project rebind such as Save As', () => {
    const { rerenderPanel } = setup({
      projectKey: 'untitled:temp',
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
    });

    fireEvent.change(input(), { target: { value: 'unsaved draft' } });
    rerenderPanel({
      projectKey: '/saved/family.doru',
      sessions: [],
      activeSessionId: null,
    });
    expect(input()).toHaveValue('unsaved draft');
  });

  it('does not adopt the old project active session id during Save As', () => {
    const { rerenderPanel } = setup({
      projectKey: 'untitled:temp',
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
    });

    fireEvent.change(input(), { target: { value: 'unsaved draft' } });

    // First render after Save As: App already passes the saved path, while
    // useChat still exposes the old project's active session id until its
    // effect resets it.
    rerenderPanel({
      projectKey: '/saved/family.doru',
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
    });
    rerenderPanel({
      projectKey: '/saved/family.doru',
      sessions: [],
      activeSessionId: null,
    });
    expect(input()).toHaveValue('unsaved draft');

    rerenderPanel({
      projectKey: '/saved/family.doru',
      sessions: [session('b1', 'Saved chat')],
      activeSessionId: 'b1',
    });
    expect(input()).toHaveValue('unsaved draft');
  });

  it('restores focus to the session picker after a keyboard selection settles', () => {
    let setPending: ((value: boolean) => void) | undefined;
    const onSelectSession = vi.fn();
    const baseProps = {
      projectKey: 'project-a',
      messages: [],
      sessions: [session('s1', 'First'), session('s2', 'Second')],
      activeSessionId: 's1',
      onSend: vi.fn(),
      onStop: vi.fn(() => ''),
      onNewSession: vi.fn(async () => null),
      onDeleteSession: vi.fn(async () => null),
    };
    function Harness() {
      const [pending, setPendingState] = useState(false);
      setPending = setPendingState;
      return (
        <ChatPanel
          {...baseProps}
          busy={false}
          sessionPending={pending}
          onSelectSession={(id) => {
            onSelectSession(id);
            setPendingState(true);
          }}
        />
      );
    }
    renderUi(<Harness />);

    const select = sessionSelect();
    select.focus();
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    fireEvent.change(select, { target: { value: 's2' } });
    expect(onSelectSession).toHaveBeenCalledWith('s2');
    expect(select).toBeDisabled();

    select.blur();
    expect(select).not.toHaveFocus();

    act(() => {
      setPending?.(false);
    });
    expect(select).toHaveFocus();
  });

  it('carries the draft over when a session becomes active during initial load or first send', () => {
    const initial = setup({
      sessions: [],
      activeSessionId: null,
    });

    // Typing before the first project session loads.
    fireEvent.change(input(), { target: { value: 'typed before load' } });
    initial.rerenderPanel({ sessions: [session('s1', 'First')], activeSessionId: 's1' });
    expect(input()).toHaveValue('typed before load');
    initial.unmount();

    // Typing the next message while the first send creates its session.
    const sendSetup = setup({ sessions: [], activeSessionId: null });
    fireEvent.change(input(), { target: { value: 'first' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(sendSetup.props.onSend).toHaveBeenCalledWith('first');
    fireEvent.change(input(), { target: { value: 'next while creating' } });
    sendSetup.rerenderPanel({ sessions: [session('s1', 'First')], activeSessionId: 's1' });
    expect(input()).toHaveValue('next while creating');
  });

  it('isolates drafts per session and keeps typing while a new session is pending', async () => {
    const created = deferred<string | null>();
    const { props, rerenderPanel } = setup({
      sessions: [session('s1', 'First'), session('s2', 'Second')],
      activeSessionId: 's1',
      onNewSession: vi.fn(() => created.promise),
    });

    fireEvent.change(input(), { target: { value: 'draft one' } });

    const select = sessionSelect();
    fireEvent.pointerDown(select);
    fireEvent.change(select, { target: { value: 's2' } });
    rerenderPanel({ activeSessionId: 's2' });
    expect(input()).toHaveValue('');

    fireEvent.change(input(), { target: { value: 'draft two' } });

    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's1' } });
    rerenderPanel({ activeSessionId: 's1' });
    expect(input()).toHaveValue('draft one');

    fireEvent.click(screen.getByRole('button', { name: newLabel }));
    expect(input()).toHaveValue('');
    fireEvent.change(input(), { target: { value: 'pending draft' } });

    rerenderPanel({
      sessionPending: true,
      sessions: [session('s1', 'First'), session('s2', 'Second'), session('s3')],
      activeSessionId: 's3',
    });
    expect(input()).toHaveValue('pending draft');

    await act(async () => {
      created.resolve('s3');
      await created.promise;
    });
    rerenderPanel({ sessionPending: false });
    expect(input()).toHaveValue('pending draft');

    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's1' } });
    rerenderPanel({ activeSessionId: 's1' });
    expect(input()).toHaveValue('draft one');
    expect(props.onSelectSession).toHaveBeenLastCalledWith('s1');

    // Switching back restores the draft that was typed while the new chat was pending.
    fireEvent.pointerDown(sessionSelect());
    fireEvent.change(sessionSelect(), { target: { value: 's3' } });
    rerenderPanel({ activeSessionId: 's3' });
    expect(input()).toHaveValue('pending draft');
  });

  it('restores focus and caret position after Stop when focus stayed in the chat', () => {
    const { props, rerenderPanel } = setup({
      busy: true,
      messages: [{ role: 'user', content: 'Hello' }],
      onStop: vi.fn(() => 'Hello'),
    });

    fireEvent.click(screen.getByRole('button', { name: nls.t('chat.stop') }));
    expect(props.onStop).toHaveBeenCalledOnce();

    rerenderPanel({ busy: false, messages: [] });
    expect(input()).toHaveValue('Hello');
    expect(input()).toHaveFocus();
    expect(input().selectionStart).toBe(5);
    expect(input().selectionEnd).toBe(5);
  });

  it('does not steal focus from another control after Stop', () => {
    const { rerenderPanel } = setup(
      {
        busy: true,
        messages: [{ role: 'user', content: 'Hello' }],
        onStop: vi.fn(() => 'Hello'),
      },
      { outside: true },
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('chat.stop') }));
    const outside = screen.getByRole('textbox', { name: 'outside' });
    outside.focus();
    expect(outside).toHaveFocus();

    rerenderPanel({ busy: false, messages: [] });
    expect(outside).toHaveFocus();
    expect(input()).not.toHaveFocus();
    expect(input()).toHaveValue('Hello');
  });

  it('disables session and send controls while pending but keeps the textarea editable', () => {
    const { props } = setup({
      sessionPending: true,
      sessions: [session('s1', 'First')],
      activeSessionId: 's1',
    });

    expect(sessionSelect()).toBeDisabled();
    expect(screen.getByRole('button', { name: newLabel })).toBeDisabled();
    expect(screen.getByRole('button', { name: deleteLabel })).toBeDisabled();
    expect(screen.getByRole('button', { name: sendLabel })).toBeDisabled();
    expect(input()).toBeEnabled();

    input().focus();
    expect(input()).toHaveFocus();
    fireEvent.change(input(), { target: { value: 'keep me' } });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(props.onSend).not.toHaveBeenCalled();
    expect(input()).toHaveValue('keep me');
  });
});
