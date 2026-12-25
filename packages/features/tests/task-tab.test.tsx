import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { TaskRecord, NewRecord } from '@doru/domain';
import { TaskTab } from '@doru/features/task';
import type { MediaWithPath } from '@doru/ui/domain';
import type { TaskEditorApi } from '../src/person';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function apiStub(overrides: Partial<TaskEditorApi> = {}): TaskEditorApi {
  return stubApi<TaskEditorApi>({
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getSources: async () => [],
    ...overrides,
  });
}

const emptyTargetData = {
  persons: [],
  families: [],
  sources: [],
  places: [],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
};

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

function taskElement(
  entityId: string,
  tasks: NewRecord<TaskRecord>[],
  api: TaskEditorApi,
  media: MediaWithPath[] = [],
) {
  return (
    <TaskTab
      entityId={entityId}
      tasks={tasks}
      {...emptyTargetData}
      media={media}
      api={api}
      onClose={vi.fn()}
      onOpenMedia={vi.fn()}
      onCreated={vi.fn()}
    />
  );
}

describe('TaskTab', () => {
  it('does not offer source, contact, or task attachments', () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    renderUi(taskElement(task.id, [task], apiStub()));

    expect(screen.queryByText(nls.t('features.tree.sources.citationsTitle'))).not.toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tree.contacts.title'))).not.toBeInTheDocument();
    expect(screen.queryByText(nls.t('features.tasks.title'))).not.toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.notes.title'))).toBeInTheDocument();
    expect(screen.getByText(nls.t('features.tree.media.title'))).toBeInTheDocument();
  });

  it('orders media before notes, then Related to', () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    renderUi(taskElement(task.id, [task], apiStub()));

    expect(sectionNames()).toEqual([
      nls.t('features.tree.details'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tasks.target'),
    ]);
  });

  it('omits media and notes until a new task has been saved', () => {
    renderUi(taskElement('new:1', [], apiStub()));

    expect(sectionNames()).toEqual([nls.t('features.tree.details'), nls.t('features.tasks.target')]);
  });

  it('shows only media linked to the task', async () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    const media: MediaWithPath[] = [
      {
        id: 'M1',
        title: 'Task photo',
        path: 'https://example.com/task.jpg',
        absolutePath: '',
        links: [{ id: 'L1', mediaId: 'M1', targetType: 'task', targetId: 'T1' }],
      },
      {
        id: 'M2',
        title: 'Person photo',
        path: 'https://example.com/person.jpg',
        absolutePath: '',
        links: [{ id: 'L2', mediaId: 'M2', targetType: 'person', targetId: 'P1' }],
      },
    ];
    renderUi(taskElement(task.id, [task], apiStub({ getMediaFor: async () => [media[0]!] }), media));

    expect(await screen.findByText('Task photo')).toBeInTheDocument();
    expect(screen.queryByText('Person photo')).not.toBeInTheDocument();
  });

  it('refreshes task media tiles after detach even when the tree snapshot is unchanged', async () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    const linked: MediaWithPath = {
      id: 'M1',
      title: 'Task photo',
      path: 'https://example.com/task.jpg',
      absolutePath: '',
      links: [{ id: 'L1', mediaId: 'M1', targetType: 'task', targetId: 'T1' }],
    };
    const media = [linked];
    const detachMedia = vi.fn(async () => undefined);
    const getMediaFor = vi
      .fn<() => Promise<MediaWithPath[]>>()
      .mockResolvedValueOnce([linked])
      .mockResolvedValueOnce([]);
    renderUi(taskElement(task.id, [task], apiStub({ detachMedia, getMediaFor }), media));

    expect(await screen.findByText('Task photo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.media.detach') }));

    await waitFor(() => expect(detachMedia).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText('Task photo')).not.toBeInTheDocument());
    expect(getMediaFor).toHaveBeenCalledWith('task', 'T1');
    expect(screen.getByText(nls.t('features.tree.media.empty'))).toBeInTheDocument();
  });

  it('renders Related to after every attachment section', () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    renderUi(taskElement(task.id, [task], apiStub()));

    const regions = screen.getAllByRole('region');
    expect(regions[regions.length - 1]).toHaveAccessibleName(nls.t('features.tasks.target'));
  });

  it('runs one create request for repeated clicks', async () => {
    let finishCreate!: () => void;
    const addTask = vi.fn(
      (_task: NewRecord<TaskRecord>) =>
        new Promise<void>((resolve) => {
          finishCreate = resolve;
        }),
    );
    const api = apiStub({ addTask });
    renderUi(taskElement('new:1', [], api));

    fireEvent.change(screen.getByPlaceholderText(nls.t('features.tasks.text')), {
      target: { value: 'Write a report' },
    });
    const create = screen.getByRole('button', { name: nls.t('features.tree.create') });
    fireEvent.click(create);
    fireEvent.click(create);
    expect(addTask).toHaveBeenCalledTimes(1);
    await act(async () => finishCreate());
  });

  it('keeps a refreshed status when only the text is edited', async () => {
    const openTask: NewRecord<TaskRecord> = { id: 'T1', text: 'Old text', status: 'open', targets: [] };
    const closedTask: NewRecord<TaskRecord> = { ...openTask, status: 'closed' };
    const updateTask = vi.fn(async (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) => undefined);
    const api = apiStub({ updateTask });
    const view = renderUi(taskElement(openTask.id, [openTask], api));

    view.rerender(taskElement(closedTask.id, [closedTask], api));

    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));
    fireEvent.change(text, { target: { value: 'New text' } });
    fireEvent.blur(text, { relatedTarget: document.body });

    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(1));
    const after = updateTask.mock.calls[0]?.[1];
    expect(after?.text).toBe('New text');
    expect(after?.status).toBe('closed');
  });

  it('shows a validation error and skips the write when the required text is cleared', async () => {
    const task: NewRecord<TaskRecord> = { id: 'T1', text: 'Find the record', targets: [] };
    const updateTask = vi.fn(async (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) => undefined);
    const api = apiStub({ updateTask });
    renderUi(taskElement(task.id, [task], api));

    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));
    fireEvent.change(text, { target: { value: '   ' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(text, { relatedTarget: document.body });

    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();
    expect(text).toHaveAttribute('aria-invalid', 'true');
    await act(async () => undefined);
    expect(updateTask).not.toHaveBeenCalled();
    expect(screen.queryByText(nls.t('features.tree.autosaveFailed'))).not.toBeInTheDocument();

    fireEvent.change(text, { target: { value: 'Find the record' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    expect(text).not.toHaveAttribute('aria-invalid');

    fireEvent.change(text, { target: { value: '   ' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(text, { relatedTarget: document.body });
    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();
  });

  it('keeps a post-submission status reversal', async () => {
    const openTask: NewRecord<TaskRecord> = { id: 'T1', text: 'Old text', status: 'open', targets: [] };
    const closedTask: NewRecord<TaskRecord> = { ...openTask, status: 'closed' };
    let finishSave!: () => void;
    const updateTask = vi.fn(
      (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const api = apiStub({ updateTask });
    const view = renderUi(taskElement(openTask.id, [openTask], api));

    const status = screen.getByLabelText(nls.t('features.tasks.status'));
    fireEvent.change(status, { target: { value: 'closed' } });
    fireEvent.blur(status, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(1));

    fireEvent.change(status, { target: { value: 'open' } });
    await act(async () => finishSave());
    view.rerender(taskElement(closedTask.id, [closedTask], api));

    await waitFor(() => expect(status).toHaveValue('open'));
  });

  it('keeps a newer persisted baseline when an older save completes', async () => {
    const openTask: NewRecord<TaskRecord> = { id: 'T1', text: 'Old text', status: 'open', targets: [] };
    const waitingTask: NewRecord<TaskRecord> = { ...openTask, status: 'waiting' };
    let finishSave!: () => void;
    const updateTask = vi.fn(
      (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const api = apiStub({ updateTask });
    const view = renderUi(taskElement(openTask.id, [openTask], api));

    const status = screen.getByLabelText(nls.t('features.tasks.status'));
    fireEvent.change(status, { target: { value: 'closed' } });
    fireEvent.blur(status, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(1));

    view.rerender(taskElement(waitingTask.id, [waitingTask], api));
    await act(async () => finishSave());

    fireEvent.blur(status, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(2));
    const after = updateTask.mock.calls[1]?.[1];
    expect(after?.status).toBe('closed');
  });

  it('advances the baseline after a fresh pre-write refresh', async () => {
    const openTask: NewRecord<TaskRecord> = { id: 'T1', text: 'Old', status: 'open', targets: [] };
    let finishSave!: () => void;
    const updateTask = vi.fn(
      (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const api = apiStub({ updateTask });
    const view = renderUi(taskElement(openTask.id, [openTask], api));

    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));
    fireEvent.change(text, { target: { value: 'New' } });
    fireEvent.blur(text, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(1));

    view.rerender(taskElement(openTask.id, [{ ...openTask }], api));
    await act(async () => finishSave());

    fireEvent.change(text, { target: { value: 'Old' } });
    fireEvent.blur(text, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(2));
    expect(updateTask.mock.calls[1]?.[1]).toMatchObject({ text: 'Old' });
  });

  it('keeps a target added while a field save is pending', async () => {
    const task: NewRecord<TaskRecord> = {
      id: 'T1',
      text: 'Old text',
      status: 'open',
      targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
    };
    const refreshed: NewRecord<TaskRecord> = {
      ...task,
      targets: [...task.targets, { id: 'TL2', taskId: 'T1', targetType: 'person', targetId: 'P2' }],
    };
    let finishSave!: () => void;
    const updateTask = vi.fn(
      (_before: NewRecord<TaskRecord>, _after: NewRecord<TaskRecord>) =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const api = apiStub({ updateTask });
    const view = renderUi(taskElement(task.id, [task], api));

    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));
    fireEvent.change(text, { target: { value: 'New text' } });
    fireEvent.blur(text, { relatedTarget: document.body });
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(1));

    view.rerender(taskElement(task.id, [refreshed], api));
    await act(async () => finishSave());

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: nls.t('features.targets.remove') })).toHaveLength(2),
    );
  });

  it('shows a creation error when adding a task fails', async () => {
    const addTask = vi.fn(async () => {
      throw new Error('disk full');
    });
    const api = apiStub({ addTask });
    renderUi(taskElement('new:1', [], api));

    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));
    fireEvent.change(text, { target: { value: 'Write a report' } });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));
    await waitFor(() => expect(addTask).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();

    fireEvent.change(text, { target: { value: 'Write a new report' } });
    expect(screen.queryByText(nls.t('features.tree.autosaveFailed'))).not.toBeInTheDocument();
  });

  it('shows an error when unlinking an existing task target fails', async () => {
    const task: NewRecord<TaskRecord> = {
      id: 'T1',
      text: 'Find the record',
      targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
    };
    const deleteTaskLink = vi.fn(async () => {
      throw new Error('disk full');
    });
    const api = apiStub({ deleteTaskLink });
    renderUi(taskElement(task.id, [task], api));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));
    await waitFor(() => expect(deleteTaskLink).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
  });
});
