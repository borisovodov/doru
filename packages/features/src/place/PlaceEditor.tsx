import type { ReactNode } from 'react';
import { MapPin } from 'lucide-react';
import { normalizeText } from '@doru/domain';
import { PLACE_COORDINATES_VISIBLE } from '@doru/platform';
import { Button, EntityViewCard, Field, FieldGrid, Input, SectionCard, useAutoFocusSelect } from '@doru/ui';
import { entityUnnamedLabel } from '@doru/ui/domain';
import { nls } from '../nls';
import {
  placeDraftContentMissing,
  placeDraftCoordinatesIncomplete,
  placeDraftLatitudeInvalid,
  placeDraftLongitudeInvalid,
  placeDraftName,
  placeDraftValid,
  type PlaceDraft,
} from './placeDraft';

/** The full place form: the full place text, four optional structured fields
 *  and coordinates. Imported places start with the complete string in Place. */
export function PlaceEditor({
  draft,
  onChange,
  saved,
  onSave,
  notice,
  coordinatesVisible = PLACE_COORDINATES_VISIBLE,
}: {
  draft: PlaceDraft;
  onChange: (draft: PlaceDraft) => void;
  saved: boolean;
  onSave: () => void;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
  /** Coordinate visibility, injectable for tests; defaults to the build flag. */
  coordinatesVisible?: boolean;
}) {
  const set = (patch: Partial<PlaceDraft>) => onChange({ ...draft, ...patch });
  const nameInputRef = useAutoFocusSelect<HTMLInputElement>(!saved);
  const name = placeDraftName(draft);
  const displayTitle = name !== '' ? name : saved ? entityUnnamedLabel('place') : nls.t('features.tree.place.newPlace');
  const latitudeText = normalizeText(draft.latitude, 'latitude') ?? '';
  const longitudeText = normalizeText(draft.longitude, 'longitude') ?? '';
  const subtitle = coordinatesVisible ? [latitudeText, longitudeText].filter((part) => part !== '').join(', ') : '';
  const contentMissing = placeDraftContentMissing(draft);
  const coordinatesIncomplete = placeDraftCoordinatesIncomplete(draft);
  const latitudeInvalid = placeDraftLatitudeInvalid(draft);
  const longitudeInvalid = placeDraftLongitudeInvalid(draft);
  const contentError = contentMissing ? nls.t('features.tree.place.contentRequired') : undefined;
  const coordinatesError = coordinatesIncomplete ? nls.t('features.tree.place.coordinatesPair') : undefined;
  const latitudeError = latitudeInvalid
    ? nls.t('features.tree.place.latitudeInvalid')
    : coordinatesIncomplete && latitudeText === ''
      ? coordinatesError
      : undefined;
  const longitudeError = longitudeInvalid
    ? nls.t('features.tree.place.longitudeInvalid')
    : coordinatesIncomplete && longitudeText === ''
      ? coordinatesError
      : undefined;

  return (
    <>
      <EntityViewCard
        media={<MapPin size={20} aria-hidden="true" />}
        title={displayTitle}
        subtitle={subtitle !== '' ? subtitle : null}
        actions={
          saved ? undefined : (
            <Button
              variant="primary"
              size="sm"
              data-autosave-skip="true"
              disabled={!placeDraftValid(draft, coordinatesVisible)}
              onClick={onSave}
            >
              {nls.t('features.tree.create')}
            </Button>
          )
        }
      />
      {notice}

      <SectionCard title={nls.t('features.tree.place.section')}>
        <Field
          label={nls.t('features.tree.field.place')}
          {...(contentError !== undefined ? { error: contentError } : {})}
        >
          <Input
            ref={nameInputRef}
            invalid={contentError !== undefined}
            value={draft.place}
            onChange={(event) => set({ place: event.target.value })}
          />
        </Field>
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.field.municipality')}>
            <Input value={draft.municipality} onChange={(event) => set({ municipality: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.field.county')}>
            <Input value={draft.county} onChange={(event) => set({ county: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.field.state')}>
            <Input value={draft.state} onChange={(event) => set({ state: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.field.country')}>
            <Input value={draft.country} onChange={(event) => set({ country: event.target.value })} />
          </Field>
        </FieldGrid>
      </SectionCard>

      {coordinatesVisible && (
        <SectionCard title={nls.t('features.tree.place.coordinates')}>
          <FieldGrid columns={2}>
            <Field
              label={nls.t('features.tree.place.latitude')}
              {...(latitudeError !== undefined ? { error: latitudeError } : {})}
            >
              <Input
                invalid={latitudeError !== undefined}
                value={draft.latitude}
                onChange={(event) => set({ latitude: event.target.value })}
              />
            </Field>
            <Field
              label={nls.t('features.tree.place.longitude')}
              {...(longitudeError !== undefined ? { error: longitudeError } : {})}
            >
              <Input
                invalid={longitudeError !== undefined}
                value={draft.longitude}
                onChange={(event) => set({ longitude: event.target.value })}
              />
            </Field>
          </FieldGrid>
        </SectionCard>
      )}
    </>
  );
}
