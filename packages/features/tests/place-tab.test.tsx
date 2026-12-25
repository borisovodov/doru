import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FactRecord, PersonRecord, PlaceRecord, NewRecord } from '@doru/domain';
import { PlaceTab } from '@doru/features/place';
import type { PlaceEditorApi } from '../src/person';
import { TargetDirectoryProvider, type TaskTargetData } from '@doru/ui/domain';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

const place: NewRecord<PlaceRecord> = { id: 'PL1', place: 'Moscow' };

const person: NewRecord<PersonRecord> = {
  id: 'P1',
  sex: 'U',
  names: [
    {
      id: 'N1',
      givenName: 'Ivan',
      surname: 'Petrov',
    },
  ],
  facts: [],
};

const fact: FactRecord = { id: 'FACT1', personId: 'P1', type: 'BIRT', placeId: 'PL1' };
function targetDirectory(overrides: Partial<TaskTargetData> = {}): TaskTargetData {
  return {
    persons: [person],
    families: [],
    sources: [],
    places: [place],
    repositories: [],
    facts: [fact],
    citations: [],
    media: [],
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
  api = apiStub(),
  directory = targetDirectory(),
}: {
  facts?: FactRecord[];
  api?: PlaceEditorApi;
  directory?: TaskTargetData;
} = {}) {
  renderUi(
    <TargetDirectoryProvider data={directory}>
      <PlaceTab
        entityId="PL1"
        places={[place]}
        api={api}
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

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('PlaceTab', () => {
  it('orders sections with Details and omits forbidden contacts', () => {
    renderPlace();

    expect(sectionNames()).toEqual([
      nls.t('workbench.activityBar.places'),
      nls.t('features.tree.details'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tasks.title'),
      nls.t('features.tasks.target'),
    ]);
    expect(screen.queryByRole('heading', { name: 'Place details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: nls.t('features.tree.contacts.title') })).not.toBeInTheDocument();
  });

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
    const otherFact: FactRecord = { id: 'FACT2', personId: 'P1', type: 'DEAT' };
    const setFactPlace = vi.fn(async (_factId: string, placeId?: string) => placeId);
    renderPlace({
      facts: [fact, otherFact],
      api: apiStub({ setFactPlace }),
      directory: targetDirectory({ facts: [fact, otherFact] }),
    });

    fireEvent.focus(relatedPicker());
    fireEvent.click(screen.getByRole('option', { name: new RegExp(nls.t('features.tree.fact.type.DEAT')) }));

    await waitFor(() => expect(setFactPlace).toHaveBeenCalledTimes(1));
    expect(setFactPlace).toHaveBeenCalledWith('FACT2', 'PL1', undefined);
  });

  it('clears the place when a fact is removed from Related to', async () => {
    const setFactPlace = vi.fn(async (_factId: string, placeId?: string) => placeId);
    renderPlace({ api: apiStub({ setFactPlace }) });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.remove') }));

    await waitFor(() => expect(setFactPlace).toHaveBeenCalledTimes(1));
    expect(setFactPlace).toHaveBeenCalledWith('FACT1', undefined, 'PL1');
  });
});
