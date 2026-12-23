import type { NewRecord, PersonRecord } from '@doru/domain';
import { Avatar } from '../../atoms/display/Avatar';
import { EntityRow } from '../../patterns/entity-row/EntityRow';
import { SideBarList } from '../../patterns/side-bar-list/SideBarList';
import { initials, lifeSpan } from '../format/format';
import { comparePersonsByLabel, personLabel } from '../labels';

export interface PersonListProps {
  persons: NewRecord<PersonRecord>[];
  onOpen: (personId: string) => void;
  /** The person whose tab is active, highlighted as the current row. */
  selectedId?: string | undefined;
  /** Person id → primary media URL, when the person has a portrait. */
  photos?: ReadonlyMap<string, string> | undefined;
}

/** The People sidebar list. Rows are real buttons with the shared card shell. */
export function PersonList({ persons, onOpen, selectedId, photos }: PersonListProps) {
  const sortedPersons = [...persons].sort(comparePersonsByLabel);
  return (
    <SideBarList>
      {sortedPersons.map((person) => {
        const photo = photos?.get(person.id);
        return (
          <li key={person.id}>
            <EntityRow
              selected={person.id === selectedId}
              iconVariant="plain"
              icon={
                <Avatar
                  initials={initials(person)}
                  tone={person.sex === 'M' ? 'male' : person.sex === 'F' ? 'female' : 'neutral'}
                  size="md"
                  shape="circle"
                  {...(photo !== undefined ? { src: photo } : {})}
                />
              }
              title={personLabel(person)}
              subtitle={lifeSpan(person) !== '' ? lifeSpan(person) : null}
              onClick={() => onOpen(person.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
