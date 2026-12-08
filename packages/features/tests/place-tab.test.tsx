import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { PlaceTab } from '@doru/features/place';
import type { PlaceEditorApi } from '../src/person';
import { TargetDirectoryProvider, type TaskTargetData } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const place: PlaceRecord = { id: 'PL1', place: 'Moscow' };

const person: PersonRecord = {
  id: 'P1',
  sex: 'U',
  names: [
    {
      id: 'N1',
      pieces: [
        { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
        { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Petrov', position: 1 },
      ],
    },
  ],
  facts: [],
};

const fact: FactRecord = { id: 'FACT1', personId: 'P1', tag: 'BIRT', placeId: 'PL1' };
const family: FamilyRecord = {
  id: 'FAM1',
  partners: ['P1'],
  children: [],
  marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL1' }],
};

function targetDirectory(overrides: Partial<TaskTargetData> = {}): TaskTargetData {
  return {
    persons: [person],
    families: [family],
    sources: [],
    places: [place],
    repositories: [],
    facts: [fact],
    citations: [],
    media: [],
    addresses: [],
    tasks: [],
    ...overrides,
  };
}

function apiStub(overrides: Partial<PlaceEditorApi> = {}): PlaceEditorApi {
  return stubApi<PlaceEditorApi>({
    getNotes: async () => [],
    getContacts: async () => [],
    getCitations: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getPlaces: async () => [place],
    ...overrides,
  });
}

function renderPlace({
  facts = [fact],
  families = [family],
  api = apiStub(),
  directory = targetDirectory(),
}: {
  facts?: FactRecord[];
  families?: FamilyRecord[];
  api?: PlaceEditorApi;
  directory?: TaskTargetData;
} = {}) {
  renderUi(
    <TargetDirectoryProvider data={directory}>
      <PlaceTab
        entityId="PL1"
        places={[place]}
        api={api}
        families={families}
        facts={facts}
        sources={[]}
        media={[]}
        mediaApi={api}
        onOpenMedia={vi.fn()}
        onOpenSource={vi.fn()}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    </TargetDirectoryProvider>,
  );
}

function relatedPicker(): HTMLElement {
  const related = screen.getByRole('region', { name: nls.t('features.tasks.target') });
  return within(related).getByRole('combobox', { name: nls.t('features.tasks.target') });
}

describe('PlaceTab', () => {
  it('edits the five flat place fields', () => {
    renderPlace();

    for (const key of [
      'features.tree.field.place',
      'features.tree.field.municipality',
      'features.tree.field.county',
      'features.tree.field.state',
      'features.tree.field.country',
    ] as const) {
      expect(screen.getByLabelText(nls.t(key))).toBeInTheDocument();
    }
  });

  it('renders Related to after every attachment section', () => {
    renderPlace();

    const regions = screen.getAllByRole('region');
    expect(regions[regions.length - 1]).toHaveAccessibleName(nls.t('features.tasks.target'));
  });

  it('moves a fact into the place from Related to', async () => {
    const otherFact: FactRecord = { id: 'FACT2', personId: 'P1', tag: 'DEAT' };
    const setFactPlace = vi.fn(async (_factId: string, placeId?: string) => placeId);
    renderPlace({
      facts: [fact, otherFact],
      api: apiStub({ setFactPlace }),
      directory: targetDirectory({ facts: [fact, otherFact] }),
    });

    fireEvent.focus(relatedPicker());
    fireEvent.click(screen.getByRole('option', { name: /DEAT/ }));

    await waitFor(() => expect(setFactPlace).toHaveBeenCalledTimes(1));
    expect(setFactPlace).toHaveBeenCalledWith('FACT2', 'PL1', undefined);
  });

  it('clears the place when a fact is removed from Related to', async () => {
    const setFactPlace = vi.fn(async (_factId: string, placeId?: string) => placeId);
    renderPlace({ families: [], api: apiStub({ setFactPlace }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(setFactPlace).toHaveBeenCalledTimes(1));
    expect(setFactPlace).toHaveBeenCalledWith('FACT1', undefined, 'PL1');
  });

  it('clears the place when a marriage status is removed from Related to', async () => {
    const setFamilyMarriageStatusPlace = vi.fn(async (_statusId: string, placeId?: string) => placeId);
    renderPlace({ facts: [], api: apiStub({ setFamilyMarriageStatusPlace }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(setFamilyMarriageStatusPlace).toHaveBeenCalledTimes(1));
    expect(setFamilyMarriageStatusPlace).toHaveBeenCalledWith('MS1', undefined, 'PL1');
  });

  it('passes the current place as the guard when unlinking', async () => {
    const setFamilyMarriageStatusPlace = vi.fn(
      async (_statusId: string, placeId?: string, _expectedPlaceId?: string) => placeId,
    );
    renderPlace({ facts: [], api: apiStub({ setFamilyMarriageStatusPlace }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(setFamilyMarriageStatusPlace).toHaveBeenCalledTimes(1));
    expect(setFamilyMarriageStatusPlace.mock.calls[0]?.[2]).toBe('PL1');
  });

  it('moves a marriage status into the place from Related to', async () => {
    const freeStatus = {
      ...family,
      marriageStatuses: [{ id: 'MS1', status: 'married' }],
    };
    const setFamilyMarriageStatusPlace = vi.fn(async (_statusId: string, placeId?: string) => placeId);
    renderPlace({
      facts: [],
      families: [freeStatus],
      api: apiStub({ setFamilyMarriageStatusPlace }),
      directory: targetDirectory({ families: [freeStatus] }),
    });

    fireEvent.focus(relatedPicker());
    fireEvent.click(screen.getByRole('option', { name: /married/ }));

    await waitFor(() => expect(setFamilyMarriageStatusPlace).toHaveBeenCalledTimes(1));
    expect(setFamilyMarriageStatusPlace).toHaveBeenCalledWith('MS1', 'PL1', undefined);
  });
});
