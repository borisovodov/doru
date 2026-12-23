import { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import type { NewRecord, PlaceRecord } from '@doru/domain';
import { EntityRow, SideBarList } from '@doru/ui';
import { comparePlacesByLabel, placeLabel } from '@doru/ui/domain';
import './sidebar.css';

/**
 * The Places sidebar: the place entities of the tree, each clickable to
 * open the place tab.
 */
export function SidebarPlaces({
  places,
  onOpenPlace,
  selectedId,
  photos,
}: {
  places: NewRecord<PlaceRecord>[];
  onOpenPlace: (placeId: string) => void;
  selectedId?: string | undefined;
  photos?: ReadonlyMap<string, string> | undefined;
}) {
  const sortedPlaces = useMemo(() => [...places].sort(comparePlacesByLabel), [places]);

  return (
    <SideBarList>
      {sortedPlaces.map((place) => {
        const photo = photos?.get(place.id);
        return (
          <li key={place.id}>
            <EntityRow
              selected={place.id === selectedId}
              icon={<MapPin size={15} aria-hidden="true" />}
              {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
              title={placeLabel(place)}
              onClick={() => onOpenPlace(place.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
