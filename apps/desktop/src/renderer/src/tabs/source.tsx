import { nls } from '@doru/workbench';
import { sourceLabel } from '@doru/ui/domain';
import { SourceTab } from '@doru/features/source';
import { ENTITY_TAB_PREFIX, entityTabId, newEntityId, type TabDescriptor } from './types';

const prefix = ENTITY_TAB_PREFIX.source;

export const sourceTab: TabDescriptor = {
  kind: 'source',
  prefix,
  newId: newEntityId,
  label: (id, context) => {
    const sourceId = id.slice(prefix.length);
    if (sourceId.startsWith('new:')) {
      return nls.t('features.tree.source.newSource');
    }
    const source = context.sources.find((entry) => entry.id === sourceId);
    return sourceLabel(source);
  },
  render: (id, context) => {
    const sourceId = id.slice(prefix.length);
    const source = context.tree.sources.find((entry) => entry.id === sourceId);
    if (!sourceId.startsWith('new:') && !source) {
      return <p className="person-missing">{nls.t('features.sources.notFound')}</p>;
    }
    return (
      <SourceTab
        entityId={id.slice(prefix.length)}
        sources={context.tree.sources}
        api={{ ...context.tree.sourceApi, openTask: context.tabs.open.task }}
        onCreated={(realId) => context.tabs.replaceTab(id, entityTabId('source', realId))}
        citations={context.tree.citations}
        media={context.tree.media}
        mediaApi={context.tree.mediaApi}
        onOpenMedia={context.tabs.open.media}
        onOpenRepository={context.tabs.open.repository}
        onClose={() => context.tabs.closeTab(id)}
      />
    );
  },
};
