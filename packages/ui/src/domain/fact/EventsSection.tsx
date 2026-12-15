import { eventTypesForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { FactTypeSection } from './FactTypeSection';
import { ownerKindOf, type FactSectionProps } from './factSection';

/**
 * The events section of a person or family card: compact event rows plus an
 * add menu that creates an event of the chosen type immediately. The full
 * event editor lives in its tab.
 */
export function EventsSection({ owner, facts, ...props }: FactSectionProps) {
  const ownerKind = ownerKindOf(owner);
  return (
    <FactTypeSection
      owner={owner}
      facts={facts}
      {...props}
      typeOptions={eventTypesForOwner(ownerKind)}
      title={nls.t('features.tree.events.title')}
      emptyText={nls.t('features.tree.events.empty')}
      addLabel={nls.t('features.tree.events.add')}
      removeLabel={nls.t('features.tree.events.remove')}
      valueLabel={nls.t('features.tree.events.descriptionField')}
    />
  );
}
