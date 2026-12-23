import { nls } from '@doru/workbench';
import { taskLabel } from '@doru/ui/domain';
import { TaskTab } from '@doru/features/task';
import { ENTITY_TAB_PREFIX, entityTabId, newEntityId, type TabDescriptor } from './types';

const prefix = ENTITY_TAB_PREFIX.task;

export const taskTab: TabDescriptor = {
  kind: 'task',
  prefix,
  newId: newEntityId,
  label: (id, context) => {
    const taskId = id.slice(prefix.length);
    if (taskId.startsWith('new:')) {
      return nls.t('features.tasks.newTask');
    }
    const task = context.tasks.find((entry) => entry.id === taskId);
    return taskLabel(task);
  },
  render: (id, context) => (
    <TaskTab
      entityId={id.slice(prefix.length)}
      tasks={context.tree.tasks}
      persons={context.tree.persons}
      families={context.tree.families}
      sources={context.tree.sources}
      places={context.tree.places}
      repositories={context.tree.repositories}
      facts={context.tree.facts}
      citations={context.tree.citations}
      media={context.tree.media}
      api={{ ...context.tree.tasksApi, openTask: context.tabs.open.task }}
      onClose={() => context.tabs.closeTab(id)}
      onOpenMedia={context.tabs.open.media}
      onOpenSource={context.tabs.open.source}
      onCreated={(realId) => context.tabs.replaceTab(id, entityTabId('task', realId))}
    />
  ),
};
