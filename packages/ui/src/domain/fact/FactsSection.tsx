import { attributeTypesForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { FactTypeSection } from './FactTypeSection';
import { ownerKindOf, type FactSectionProps } from './factSection';

/**
 * The facts section of a person or family card: compact attribute rows plus an
 * add menu that creates an attribute of the chosen type immediately. The full
 * fact editor lives in its tab.
 */
export function FactsSection({ owner, facts, ...props }: FactSectionProps) {
  const ownerKind = ownerKindOf(owner);
  return (
    <FactTypeSection
      owner={owner}
      facts={facts}
      {...props}
      typeOptions={attributeTypesForOwner(ownerKind)}
      title={nls.t('features.tree.facts.title')}
      emptyText={nls.t('features.tree.facts.empty')}
      addLabel={nls.t('features.tree.facts.add')}
      removeLabel={nls.t('features.tree.facts.remove')}
      valueLabel={nls.t('features.tree.fact.value')}
    />
  );
}
