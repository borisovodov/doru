import { useEffect, useRef, useState } from 'react';
import type { NewRecord, PlaceRecord } from '@doru/domain';
import { normalizeText } from '@doru/domain';
import { nls } from '../../nls';
import { comparePlacesByLabel, placeLabel } from '../labels';
import { Button } from '../../atoms/button/Button';
import { InlineError } from '../../atoms/feedback/InlineError';
import { Input } from '../../atoms/form/Input';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { AttachExisting } from '../../patterns/attach-existing/AttachExisting';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { Unlink } from 'lucide-react';
import styles from './PlaceSection.module.css';

/** The place operations a draft editor needs. */
export interface PlaceSectionApi {
  addPlace(place: NewRecord<PlaceRecord>): Promise<void>;
}

/**
 * One place link in a fact or marriage status. The section either shows the
 * linked place with open/unlink actions, or offers inline creation and a
 * plain select of existing places. Place creation is a draft operation: the
 * owner editor commits the link when it saves.
 */
export function PlaceSection({
  label,
  placeId,
  places,
  api,
  placesLoaded = true,
  placesError = false,
  onRetryPlaces,
  onCreatePlace,
  onSelect,
  onCreated,
  onOpenPlace,
}: {
  label: string;
  placeId?: string | undefined;
  places: NewRecord<PlaceRecord>[];
  api: PlaceSectionApi;
  /** False while the owner is still loading the place list. */
  placesLoaded?: boolean | undefined;
  /** The owner could not load the place list. */
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
  /** Stages a new place in a draft instead of committing it immediately. */
  onCreatePlace?: ((place: NewRecord<PlaceRecord>) => void) | undefined;
  onSelect: (placeId: string | undefined) => void;
  onCreated?: ((place: NewRecord<PlaceRecord>) => void) | undefined;
  onOpenPlace?: ((placeId: string) => void) | undefined;
}) {
  const [name, setName] = useState('');
  const [createdPlace, setCreatedPlace] = useState<NewRecord<PlaceRecord> | undefined>(undefined);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const placeIdRef = useRef(placeId);
  useEffect(() => {
    placeIdRef.current = placeId;
  }, [placeId]);

  const persisted = placeId !== undefined ? places.find((place) => place.id === placeId) : undefined;
  const linked = persisted ?? (createdPlace?.id === placeId ? createdPlace : undefined);
  const sortedPlaces = [...places].sort(comparePlacesByLabel);
  const nameMissing = placesLoaded && placeId !== undefined && linked === undefined;
  const loadFailed = placesError && linked === undefined;
  const select = (id: string | undefined) => {
    placeIdRef.current = id;
    setError(false);
    onSelect(id);
  };

  const create = async () => {
    const placeText = normalizeText(name, 'place');
    if (placeText === undefined || pending) {
      return;
    }
    setError(false);
    setPending(true);
    const place: NewRecord<PlaceRecord> = {
      id: crypto.randomUUID(),
      place: placeText,
    };
    if (onCreatePlace !== undefined) {
      try {
        onCreatePlace(place);
        setCreatedPlace(place);
        setName('');
      } catch {
        setError(true);
      } finally {
        setPending(false);
      }
      return;
    }
    const startingPlaceId = placeId;
    try {
      await api.addPlace(place);
      setCreatedPlace(place);
      onCreated?.(place);
      if (placeIdRef.current === startingPlaceId) {
        select(place.id);
      }
      setName('');
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles['section']}>
      <h4 className={styles['title']}>{label}</h4>
      {loadFailed ? (
        <div className={styles['loadError']}>
          <InlineError>{nls.t('features.tree.place.loadFailed')}</InlineError>
          {onRetryPlaces !== undefined && (
            <Button variant="secondary" size="sm" onClick={onRetryPlaces}>
              {nls.t('features.tree.retry')}
            </Button>
          )}
        </div>
      ) : linked !== undefined ? (
        <RowList>
          <AttachmentRow
            value={
              onOpenPlace === undefined || persisted === undefined ? (
                <span className={styles['placeName']}>{placeLabel(linked)}</span>
              ) : (
                <Button
                  variant="link"
                  size="sm"
                  className={styles['placeLink']}
                  aria-label={nls.t('features.tree.place.open', placeLabel(linked))}
                  onClick={() => onOpenPlace(linked.id)}
                >
                  <span className={styles['placeName']}>{placeLabel(linked)}</span>
                </Button>
              )
            }
            actions={
              <IconButton
                size="sm"
                label={nls.t('features.tree.place.unlink')}
                icon={<Unlink size={13} aria-hidden="true" />}
                onClick={() => select(undefined)}
              />
            }
          />
        </RowList>
      ) : (
        <>
          {nameMissing ? (
            <RowList>
              <AttachmentRow
                value={nls.t('features.tree.place.notFound')}
                actions={
                  <IconButton
                    size="sm"
                    label={nls.t('features.tree.place.unlink')}
                    icon={<Unlink size={13} aria-hidden="true" />}
                    onClick={() => select(undefined)}
                  />
                }
              />
            </RowList>
          ) : null}
          <div className={styles['createRow']}>
            <Input
              aria-label={nls.t('features.tree.place.newPlace')}
              placeholder={nls.t('features.tree.place.newPlace')}
              value={name}
              disabled={pending}
              onChange={(event) => {
                setError(false);
                setName(event.target.value);
              }}
            />
            <Button
              variant="secondary"
              disabled={normalizeText(name, 'place') === undefined || pending}
              loading={pending}
              onClick={() => void create()}
            >
              {nls.t('features.tree.place.add')}
            </Button>
          </div>
          {!pending && (
            <AttachExisting
              label={nls.t('features.tree.place.attachExisting')}
              actionLabel={nls.t('features.tree.place.attach')}
              options={sortedPlaces.map((place) => ({ id: place.id, label: placeLabel(place) }))}
              onAttach={async (selectedId) => select(selectedId)}
              onError={() => setError(true)}
            />
          )}
        </>
      )}
      {error ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </div>
  );
}
