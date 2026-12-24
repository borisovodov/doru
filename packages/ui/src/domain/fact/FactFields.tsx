import type { FamilyRecord, NewRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { isEventFactType, isFactTypeForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { DateEditor } from '../date/DateEditor';
import { PlaceSection, type PlaceSectionApi } from '../place/PlaceSection';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { cx } from '../../lib/cx';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { compareFamiliesByLabel, familyLabel } from '../labels';
import type { FactDraft } from './factDraft';
import { factTypeLabel } from './factTypeLabels';
import styles from './FactFields.module.css';

/**
 * The controlled full fact form used by the fact tab. The tab owns the draft
 * and autosave; this component only renders the fields. The fact type is
 * fixed after creation and shown as a label.
 */
export function FactFields({
  draft,
  onChange,
  persons,
  families,
  places,
  placeApi,
  placesLoaded,
  placesError,
  onRetryPlaces,
  onOpenPlace,
  onSaveSoon,
}: {
  draft: FactDraft;
  onChange: (next: FactDraft | ((current: FactDraft) => FactDraft)) => void;
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  places: NewRecord<PlaceRecord>[];
  placeApi: PlaceSectionApi;
  placesLoaded?: boolean | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  /** Requests an immediate autosave after a link change that may not blur. */
  onSaveSoon?: (() => void) | undefined;
}) {
  const set = (patch: Partial<FactDraft>) => onChange((current) => ({ ...current, ...patch }));
  const ownerKind = draft.personId !== undefined ? 'person' : 'family';
  const type = draft.type;
  const personById = new Map(persons.map((person) => [person.id, person]));
  const negationLocked = type !== '' && draft.negation && !isFactTypeForOwner(type, ownerKind);

  return (
    <>
      <div className={styles['kindRow']}>
        <Field className={cx(styles['kindField'])} label={nls.t('features.tree.fact.typeField')}>
          <span>{type === '' ? '' : factTypeLabel(type)}</span>
        </Field>
        {type !== '' && isEventFactType(type) && (
          <Checkbox
            label={nls.t('features.tree.fact.negation')}
            checked={draft.negation}
            disabled={negationLocked}
            onChange={(event) => {
              if (!event.target.checked && !isFactTypeForOwner(type, ownerKind)) {
                return;
              }
              set({ negation: event.target.checked });
              onSaveSoon?.();
            }}
          />
        )}
      </div>

      <Field label={nls.t('features.tree.fact.value')}>
        <Textarea rows={2} value={draft.value} onChange={(event) => set({ value: event.target.value })} />
      </Field>

      {['ADOP', 'BIRT', 'CHR'].includes(type) && (
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.fact.relatedFamily')}>
            <Select value={draft.relatedFamilyId} onChange={(event) => set({ relatedFamilyId: event.target.value })}>
              <option value="">{nls.t('features.tasks.none')}</option>
              {[...families]
                .sort((left, right) => compareFamiliesByLabel(left, right, personById))
                .map((family) => (
                  <option key={family.id} value={family.id}>
                    {familyLabel(family, personById)}
                  </option>
                ))}
            </Select>
          </Field>
          {type === 'ADOP' && (
            <>
              <Field label={nls.t('features.tree.fact.adoptedBy')}>
                <Select
                  value={draft.adoptedBy}
                  disabled={draft.relatedFamilyId === ''}
                  onChange={(event) => set({ adoptedBy: event.target.value })}
                >
                  <option value="">{nls.t('features.tasks.none')}</option>
                  <option value="HUSB">{nls.t('features.tree.fact.adoptedBy.husb')}</option>
                  <option value="WIFE">{nls.t('features.tree.fact.adoptedBy.wife')}</option>
                  <option value="BOTH">{nls.t('features.tree.fact.adoptedBy.both')}</option>
                </Select>
              </Field>
              <Field label={nls.t('features.tree.fact.adoptionPhrase')}>
                <Input
                  value={draft.adoptionPhrase}
                  disabled={draft.relatedFamilyId === ''}
                  onChange={(event) => set({ adoptionPhrase: event.target.value })}
                />
              </Field>
            </>
          )}
        </FieldGrid>
      )}

      <DateEditor label={nls.t('features.tree.fact.dateField')} value={draft.date} onChange={(date) => set({ date })} />
      <PlaceSection
        label={nls.t('features.tree.field.place')}
        placeId={draft.placeId}
        places={places}
        api={placeApi}
        placesLoaded={placesLoaded}
        placesError={placesError}
        onRetryPlaces={onRetryPlaces}
        onCreatePlace={(place) => {
          set({ newPlace: place, placeId: place.id });
          onSaveSoon?.();
        }}
        onSelect={(placeId) => {
          set({ placeId, newPlace: undefined });
          onSaveSoon?.();
        }}
        onOpenPlace={onOpenPlace}
      />
      <FieldGrid columns={2}>
        <Field label={nls.t('features.tree.fact.cause')}>
          <Input value={draft.cause} onChange={(event) => set({ cause: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.fact.agency')}>
          <Input value={draft.agency} onChange={(event) => set({ agency: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.fact.religiousAffiliation')}>
          <Input
            value={draft.religiousAffiliation}
            onChange={(event) => set({ religiousAffiliation: event.target.value })}
          />
        </Field>
      </FieldGrid>
    </>
  );
}
