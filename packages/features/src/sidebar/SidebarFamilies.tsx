import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { compareFamiliesByPartners, type FactRecord, type FamilyRecord, type PersonRecord } from '@doru/domain';
import { nls } from '../nls';
import { familyLabel, formatDate } from '@doru/ui/domain';
import { EntityRow, SideBarList } from '@doru/ui';
import './sidebar.css';

/**
 * The Families sidebar: one card per family, with the partners, the child
 * count and the marriage date. Clicking opens the first partner.
 */
export function SidebarFamilies({
  families,
  persons,
  facts,
  onOpenFamily,
  selectedId,
  photos,
}: {
  families: FamilyRecord[];
  persons: PersonRecord[];
  facts: FactRecord[];
  onOpenFamily: (familyId: string) => void;
  selectedId?: string | undefined;
  photos?: ReadonlyMap<string, string> | undefined;
}) {
  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);
  const sortedFamilies = useMemo(
    () => [...families].sort((left, right) => compareFamiliesByPartners(left, right, personById)),
    [families, personById],
  );

  return (
    <SideBarList>
      {sortedFamilies.map((family) => {
        const marriage = facts.find((fact) => fact.familyId === family.id && fact.type === 'MARR');
        const details = [
          nls.t('features.sidebar.children', family.children.length),
          marriage?.date ? `⚭ ${formatDate(marriage.date)}` : undefined,
        ].filter((part): part is string => part !== undefined);
        const photo = photos?.get(family.id);
        return (
          <li key={family.id}>
            <EntityRow
              selected={family.id === selectedId}
              icon={<Users size={15} aria-hidden="true" />}
              {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
              title={familyLabel(family, personById)}
              subtitle={details.length > 0 ? details.join(' · ') : null}
              meta={family.children.length > 0 ? family.children.length : null}
              onClick={() => onOpenFamily(family.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
