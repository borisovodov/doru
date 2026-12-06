import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/core';
import { PlaceTab } from '@doru/features/place';
import type { PlaceEditorApi } from '../src/person';
import { TargetDirectoryProvider, type TaskTargetData } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const place: PlaceRecord = { id: 'PL1', place: 'Moscow' };

const person: PersonRecord = {
  id: 'P1',
  sex: 'U',
  names: [{ id: 'N1', given: 'Ivan', surname: 'Petrov' }],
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
    getFacts: async () => [fact],
    getFamilies: async () => [family],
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
    const updateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    renderPlace({
      facts: [fact, otherFact],
      api: apiStub({ getFacts: async () => [otherFact], updateFact }),
      directory: targetDirectory({ facts: [fact, otherFact] }),
    });

    fireEvent.focus(relatedPicker());
    fireEvent.click(screen.getByRole('option', { name: /DEAT/ }));

    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(updateFact.mock.calls[0]?.[1]).toMatchObject({ id: 'FACT2', placeId: 'PL1' });
  });

  it('clears the place when a fact is removed from Related to', async () => {
    const updateFact = vi.fn(async (_before: FactRecord, _after: FactRecord) => undefined);
    renderPlace({ families: [], api: apiStub({ updateFact }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(updateFact).toHaveBeenCalledTimes(1));
    expect(updateFact.mock.calls[0]?.[1].placeId).toBeUndefined();
  });

  it('clears the place when a marriage status is removed from Related to', async () => {
    const updateFamily = vi.fn(async (_before: FamilyRecord, _after: FamilyRecord) => undefined);
    renderPlace({ facts: [], api: apiStub({ updateFamily }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(updateFamily).toHaveBeenCalledTimes(1));
    expect(updateFamily.mock.calls[0]?.[1].marriageStatuses?.[0]?.placeId).toBeUndefined();
  });

  it('does not clear a marriage status moved to another place meanwhile', async () => {
    const movedFamily: FamilyRecord = {
      ...family,
      marriageStatuses: [{ id: 'MS1', status: 'married', placeId: 'PL2' }],
    };
    const getFamilies = vi.fn(async () => [movedFamily]);
    const updateFamily = vi.fn(async (_before: FamilyRecord, _after: FamilyRecord) => undefined);
    renderPlace({ facts: [], api: apiStub({ getFamilies, updateFamily }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(getFamilies).toHaveBeenCalledTimes(1));
    expect(updateFamily).not.toHaveBeenCalled();
  });

  it('moves a marriage status into the place from Related to', async () => {
    const freeStatus = {
      ...family,
      marriageStatuses: [{ id: 'MS1', status: 'married' }],
    };
    const getFamilies = vi.fn(async () => [freeStatus]);
    const updateFamily = vi.fn(async (_before: FamilyRecord, _after: FamilyRecord) => undefined);
    renderPlace({
      facts: [],
      families: [freeStatus],
      api: apiStub({ getFamilies, updateFamily }),
      directory: targetDirectory({ families: [freeStatus] }),
    });

    fireEvent.focus(relatedPicker());
    fireEvent.click(screen.getByRole('option', { name: /married/ }));

    await waitFor(() => expect(updateFamily).toHaveBeenCalledTimes(1));
    expect(updateFamily.mock.calls[0]?.[1].marriageStatuses?.[0]?.placeId).toBe('PL1');
  });
});
