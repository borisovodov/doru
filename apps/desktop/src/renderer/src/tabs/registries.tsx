import { nls } from '@doru/workbench';
import { RepositoryTab } from '@doru/features/registries';
import { ENTITY_TAB_PREFIX, entityTabId, type TabDescriptor } from './types';

const repositoryPrefix = ENTITY_TAB_PREFIX.repository;

export const repositoryTab: TabDescriptor = {
  kind: 'repository',
  prefix: repositoryPrefix,
  newId: () => `new:${crypto.randomUUID()}`,
  label: (id, context) => {
    const repositoryId = id.slice(repositoryPrefix.length);
    if (repositoryId.startsWith('new:')) {
      return nls.t('features.tree.repository.newRepository');
    }
    const repository = context.repositories.find((entry) => entry.id === repositoryId);
    return repository?.name || '—';
  },
  render: (id, context) => (
    <RepositoryTab
      entityId={id.slice(repositoryPrefix.length)}
      repositories={context.tree.repositories}
      addresses={context.tree.addresses}
      api={{ ...context.tree.registriesApi, openTask: context.tabs.open.task }}
      sources={context.tree.sources}
      media={context.tree.media}
      mediaApi={context.tree.mediaApi}
      onOpenSource={context.tabs.open.source}
      onOpenMedia={context.tabs.open.media}
      onClose={() => context.tabs.closeTab(id)}
      onCreated={(realId) => context.tabs.replaceTab(id, entityTabId('repository', realId))}
    />
  ),
};
