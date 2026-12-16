import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { FactRecord, PlaceRecord, NewRecord } from '@doru/domain';
import { FactFields, factToDraft, factTypeLabel, type FactDraft } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const placeApi = { addPlace: async (_place: NewRecord<PlaceRecord>) => undefined };

function makeFact(overrides: Partial<FactRecord> = {}): FactRecord {
  return { id: 'F1', personId: 'person-1', type: 'BIRT', ...overrides };
}

function Harness({
  fact,
  onChange,
  onSaveSoon,
  placesError,
  onRetryPlaces,
}: {
  fact: FactRecord;
  onChange: (draft: FactDraft) => void;
  onSaveSoon?: (() => void) | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
}) {
  const [draft, setDraft] = useState<FactDraft>(() => factToDraft(fact));
  return (
    <FactFields
      draft={draft}
      onChange={(next) => {
        setDraft((current) => {
          const value = typeof next === 'function' ? next(current) : next;
          onChange(value);
          return value;
        });
      }}
      persons={[]}
      families={[]}
      places={[]}
      placeApi={placeApi}
      placesError={placesError}
      onRetryPlaces={onRetryPlaces}
      onSaveSoon={onSaveSoon}
    />
  );
}

function renderFields(fact: FactRecord, overrides: Omit<Parameters<typeof Harness>[0], 'fact' | 'onChange'> = {}) {
  const onChange = vi.fn((_draft: FactDraft) => undefined);
  renderUi(<Harness fact={fact} onChange={onChange} {...overrides} />);
  return { onChange };
}

describe('FactFields', () => {
  it('renders the standard labeled fields with a fixed type label', () => {
    renderFields(makeFact());
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    expect(screen.getByText(factTypeLabel('BIRT'))).toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tree.fact.value')).tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText(nls.t('features.tree.fact.dateField'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.field.place'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.cause'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.agency'))).toBeTruthy();
    expect(screen.getByText(nls.t('features.tree.fact.religiousAffiliation'))).toBeTruthy();
  });

  it('updates the value and keeps the owner', () => {
    const { onChange } = renderFields(makeFact());
    fireEvent.change(screen.getByLabelText(nls.t('features.tree.fact.value')), {
      target: { value: '1850 census' },
    });
    expect(screen.getByLabelText(nls.t('features.tree.fact.value'))).toHaveValue('1850 census');
    expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
      personId: 'person-1',
      familyId: undefined,
      value: '1850 census',
    });
  });

  it('shows the fact type without a control that could change it', () => {
    renderFields(makeFact({ type: 'ADOP', eventFamilyId: 'F1', adoptedBy: 'HUSB' }));
    expect(screen.getByText(factTypeLabel('ADOP'))).toBeInTheDocument();
    expect(screen.queryByLabelText(nls.t('features.tree.fact.typeField'))).toBeNull();
    expect(screen.queryByRole('combobox', { name: nls.t('features.tree.fact.typeField') })).toBeNull();
  });

  it('locks a person-level negated family event negation so the type cannot change', () => {
    renderFields(makeFact({ type: 'MARR', negation: true }));
    expect(screen.getByText(factTypeLabel('MARR'))).toBeInTheDocument();
    const negation = screen.getByLabelText(nls.t('features.tree.fact.negation'));
    expect(negation).toBeChecked();
    expect(negation).toBeDisabled();
  });

  it('toggles negation on an event whose positive type is valid', () => {
    const { onChange } = renderFields(makeFact({ type: 'DEAT', negation: true }));
    const negation = screen.getByLabelText(nls.t('features.tree.fact.negation'));
    expect(negation).toBeEnabled();
    fireEvent.click(negation);
    expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({ type: 'DEAT', negation: false });
  });

  it('offers a retry when the place list failed', () => {
    const onRetryPlaces = vi.fn();
    renderFields(makeFact({ placeId: 'PL1' }), { placesError: true, onRetryPlaces });
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    expect(onRetryPlaces).toHaveBeenCalledTimes(1);
  });
});
