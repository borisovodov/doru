import { useId } from 'react';
import type { PlaceRecord } from '@doru/core';
import { placeName } from '@doru/core/model';
import { nls } from '../../nls';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import styles from './PlaceField.module.css';

export interface PlaceFieldValue {
  value: string;
  placeId?: string | undefined;
}

export interface PlaceFieldProps {
  label: string;
  value: string;
  placeId?: string | undefined;
  /** When present, offers the known places next to the free-text input. */
  places?: PlaceRecord[] | undefined;
  disabled?: boolean | undefined;
  onChange: (next: PlaceFieldValue) => void;
}

/**
 * A place text with an optional link to a known place. The text stays the
 * source of truth for display; picking an existing place fills the text and
 * sets the id. Editing the text away from the linked place detaches the id.
 */
export function PlaceField({ label, value, placeId, places, disabled = false, onChange }: PlaceFieldProps) {
  const inputId = useId();
  const selected = places?.find((place) => place.id === placeId);
  const selectedName = selected === undefined ? '' : placeName(selected);
  const changeText = (text: string) => {
    onChange({
      value: text,
      placeId: selected !== undefined && text === selectedName ? selected.id : undefined,
    });
  };

  return (
    <div className={styles['placeField']}>
      <label className={styles['label']} htmlFor={inputId}>
        {label}
      </label>
      <div className={styles['row']}>
        <Input
          id={inputId}
          controlSize="sm"
          placeholder={label}
          value={value}
          disabled={disabled}
          onChange={(event) => changeText(event.target.value)}
        />
        {places !== undefined && places.length > 0 && (
          <Select
            controlSize="sm"
            aria-label={nls.t('features.tree.fact.placeLink')}
            value={placeId ?? ''}
            disabled={disabled}
            onChange={(event) => {
              const place = places.find((entry) => entry.id === event.target.value);
              if (place === undefined) {
                onChange({ value, placeId: undefined });
                return;
              }
              onChange({ value: placeName(place), placeId: place.id });
            }}
          >
            <option value="">{nls.t('features.tree.fact.placeLink.none')}</option>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {placeName(place)}
              </option>
            ))}
          </Select>
        )}
      </div>
    </div>
  );
}
