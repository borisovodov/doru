import type { ReactNode } from 'react';
import { MapPin } from 'lucide-react';
import { Button, Checkbox, EntityViewCard, Field, FieldGrid, Input, SectionCard, useAutoFocusSelect } from '@doru/ui';
import { nls } from '../nls';
import { placeDraftName, type PlaceDraft } from './placeDraft';

/** The full place form: the full place text, four optional structured fields
 *  and coordinates. Imported places start with the complete string in Place. */
export function PlaceEditor({
  draft,
  onChange,
  saved,
  onSave,
  notice,
}: {
  draft: PlaceDraft;
  onChange: (draft: PlaceDraft) => void;
  saved: boolean;
  onSave: () => void;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
}) {
  const set = (patch: Partial<PlaceDraft>) => onChange({ ...draft, ...patch });
  const nameInputRef = useAutoFocusSelect<HTMLInputElement>(!saved);
  const name = placeDraftName(draft);
  const displayTitle = name !== '' ? name : saved ? '—' : nls.t('features.tree.place.newPlace');
  const subtitle = [draft.latitude.trim(), draft.longitude.trim()].filter((part) => part !== '').join(', ');

  return (
    <>
      <EntityViewCard
        media={<MapPin size={20} aria-hidden="true" />}
        title={displayTitle}
        subtitle={subtitle !== '' ? subtitle : null}
        actions={
          saved ? undefined : (
            <Button variant="primary" size="sm" data-autosave-skip="true" onClick={onSave}>
              {nls.t('features.tree.create')}
            </Button>
          )
        }
      />
      {notice}

      <SectionCard title={nls.t('features.tree.place.section')}>
        <Field label={nls.t('features.tree.field.place')}>
          <Input ref={nameInputRef} value={draft.place} onChange={(event) => set({ place: event.target.value })} />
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

      <SectionCard title={nls.t('features.tree.place.coordinates')}>
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.place.latitude')}>
            <Input value={draft.latitude} onChange={(event) => set({ latitude: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.place.longitude')}>
            <Input value={draft.longitude} onChange={(event) => set({ longitude: event.target.value })} />
          </Field>
          <Checkbox
            label={nls.t('features.tree.place.verified')}
            checked={draft.verified}
            onChange={(event) => set({ verified: event.target.checked })}
          />
        </FieldGrid>
      </SectionCard>
    </>
  );
}
