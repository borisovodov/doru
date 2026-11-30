import type { PlaceRecord } from '@doru/core';
import { placeName } from '@doru/core/model';
import { nls } from '../../nls';
import { Field } from '../../atoms/field/Field';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import styles from './PlaceField.module.css';

/**
 * A place text field, optionally linked to a stored place. The text is the
 * source of truth; picking a stored place fills the text with its name and
 * records the link, and editing the text away from that name drops the link.
 */
export function PlaceField({
  label,
  value,
  placeId,
  places,
  onChange,
}: {
  label: string;
  value: string;
  placeId?: string | undefined;
  /** When given, a select of stored places is offered below the text input. */
  places?: PlaceRecord[] | undefined;
  onChange: (value: { value: string; placeId: string | undefined; placeIdSelected: boolean }) => void;
}) {
  const linked = placeId !== undefined ? places?.find((place) => place.id === placeId) : undefined;

  return (
    <div className={styles['placeField']}>
      <Field label={label}>
        <Input
          value={value}
          onChange={(event) => {
            const next = event.target.value;
            const linkedName = linked !== undefined ? placeName(linked) : undefined;
            const keepsLink = linkedName !== undefined && next === linkedName;
            onChange({
              value: next,
              placeId: keepsLink ? placeId : undefined,
              placeIdSelected: keepsLink,
            });
          }}
        />
      </Field>
      {places !== undefined && (
        <Field label={nls.t('features.tree.fact.placeLink')}>
          <Select
            value={placeId ?? ''}
            onChange={(event) => {
              const place = places.find((entry) => entry.id === event.target.value);
              if (place !== undefined) {
                onChange({ value: placeName(place), placeId: place.id, placeIdSelected: true });
              } else {
                onChange({ value, placeId: undefined, placeIdSelected: false });
              }
            }}
          >
            <option value="">{nls.t('features.tree.fact.placeLink.none')}</option>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {placeName(place)}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </div>
  );
}
