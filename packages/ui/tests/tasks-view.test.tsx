import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { formatTimestamp } from '../src/domain/format/format';
import { TasksView } from '../src/domain/task/TasksView';
import { renderUi } from '../../../test/ui/harness';

const task = {
  id: 'T1',
  text: 'Find the parish register',
  status: 'open',
  priority: 'high',
  targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
};

const collections = {
  tasks: [task],
  persons: [
    {
      id: 'P1',
      names: [
        {
          id: 'N1',
          givenName: 'Ivan',
          surname: 'Petrov',
        },
      ],
      sex: 'M' as const,
      facts: [],
    },
  ],
  families: [],
  sources: [],
  places: [],
  repositories: [],
  facts: [],
  citations: [],
  media: [],
};

describe('TasksView', () => {
  it('renders task rows with the shared entity row and primary media', () => {
    const { container } = renderUi(
      <TasksView
        {...collections}
        photos={new Map([['T1', 'doru-media://local/?path=%2Fmedia%2Ftask.jpg']])}
        onOpenTask={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Find the parish register/ })).toBeInTheDocument();
    expect(screen.getByText('Ivan Petrov')).toBeInTheDocument();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('doru-media://local/?path=%2Fmedia%2Ftask.jpg');
  });

  it('sorts tasks alphabetically regardless of status', () => {
    renderUi(
      <TasksView
        {...collections}
        tasks={[
          { ...task, id: 'T1', text: 'Zeta', status: 'open' },
          { ...task, id: 'T2', text: 'Alpha', status: 'closed' },
          { ...task, id: 'T3', text: 'Beta', status: 'open' },
        ]}
        onOpenTask={vi.fn()}
      />,
    );

    const rows = screen.getAllByRole('button').map((button) => button.textContent);
    expect(rows[0]).toContain('Alpha');
    expect(rows[1]).toContain('Beta');
    expect(rows[2]).toContain('Zeta');
  });

  it('shows only the priority label, not the reminder date', () => {
    const remindAt = new Date(2026, 10, 22, 18, 30).getTime();
    renderUi(<TasksView {...collections} tasks={[{ ...task, remindAt }]} onOpenTask={vi.fn()} />);

    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.queryByText(formatTimestamp(remindAt))).not.toBeInTheDocument();
  });

  it('sorts related target labels by visible label', () => {
    renderUi(
      <TasksView
        {...collections}
        persons={[
          ...collections.persons,
          { id: 'P2', names: [{ id: 'N2', givenName: 'Anna', surname: 'Petrova' }], sex: 'F', facts: [] },
        ]}
        tasks={[
          {
            ...task,
            targets: [
              { id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' },
              { id: 'TL2', taskId: 'T1', targetType: 'person', targetId: 'P2' },
            ],
          },
        ]}
        onOpenTask={vi.fn()}
      />,
    );

    expect(screen.getByText('Anna Petrova · Ivan Petrov')).toBeInTheDocument();
  });
});
