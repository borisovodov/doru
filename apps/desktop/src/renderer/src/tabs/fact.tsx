import { entityMissingLabel, factTypeLabel, formatDate } from '@doru/ui/domain';
import { FactTab } from '@doru/features/fact';
import { ENTITY_TAB_PREFIX, type TabDescriptor } from './types';

const prefix = ENTITY_TAB_PREFIX.fact;

export const factTab: TabDescriptor = {
  kind: 'fact',
  prefix,
  label: (id, context) => {
    const factId = id.slice(prefix.length);
    const fact = context.facts.find((entry) => entry.id === factId);
    if (fact === undefined) {
      return entityMissingLabel('fact');
    }
    const type = factTypeLabel(fact.type);
    const detail = fact.value ?? (fact.date !== undefined ? formatDate(fact.date) : '');
    return detail === '' ? type : `${type} · ${detail}`;
  },
  render: (id, context) => (
    <FactTab
      entityId={id.slice(prefix.length)}
      facts={context.tree.facts}
      persons={context.tree.persons}
      families={context.tree.families}
      places={context.tree.places}
      addresses={context.tree.addresses}
      sources={context.tree.sources}
      media={context.tree.media}
      api={{ ...context.tree.api, openTask: context.tabs.open.task }}
      onOpenPlace={context.tabs.open.place}
      onOpenSource={context.tabs.open.source}
      onOpenMedia={context.tabs.open.media}
      onClose={() => context.tabs.closeTab(id)}
    />
  ),
};
