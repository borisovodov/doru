import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { FamilyTab } from '@doru/features/family';
import { emptyChildLinkDraft, emptyFamilyDraft } from '@doru/ui/domain';
import { mergeFamilyDraft } from '../src/family/FamilyTab';
import type { FamilyEditorApi, MediaTargetApi } from '../src/person';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function apiStub(overrides: Partial<FamilyEditorApi> = {}): FamilyEditorApi {
  return stubApi<FamilyEditorApi>({
    getFacts: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getSources: async () => [],
    ...overrides,
  });
}

const base: NewRecord<FamilyRecord> = { id: 'F1', partners: [], children: [] };

const child: NewRecord<PersonRecord> = {
  id: 'P1',
  sex: 'F',
  names: [
    {
      id: 'N1',
      givenName: 'Ada',
    },
  ],
  facts: [],
};

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('FamilyTab sections', () => {
  it('orders events, facts, media, notes, sources and tasks', () => {
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [] });
    renderUi(
      <FamilyTab
        entityId="F1"
        families={[base]}
        api={apiStub()}
        persons={[]}
        factCounts={new Map()}
        sources={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onOpenSource={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(sectionNames()).toEqual([
      nls.t('features.tree.families.title'),
      nls.t('features.tree.families.partners'),
      nls.t('features.tree.families.children'),
      nls.t('features.tree.events.title'),
      nls.t('features.tree.facts.title'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tasks.title'),
    ]);
    expect(screen.queryByRole('region', { name: nls.t('features.tree.contacts.title') })).not.toBeInTheDocument();
  });
});

describe('FamilyTab reconciliation', () => {
  it('merges child links row by row', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [
      { ...emptyChildLinkDraft('P1'), id: 'C1' },
      { ...emptyChildLinkDraft('P2'), id: 'C2' },
    ];
    const current = {
      ...baseDraft,
      childLinks: baseDraft.childLinks.map((row) => (row.id === 'C1' ? { ...row, parent1Relation: 'adopted' } : row)),
    };
    const refreshed = {
      ...baseDraft,
      childLinks: baseDraft.childLinks.map((row) => (row.id === 'C2' ? { ...row, parent2Relation: 'step' } : row)),
    };

    const merged = mergeFamilyDraft(current, baseDraft, refreshed);

    expect(merged.childLinks.find((row) => row.id === 'C1')?.parent1Relation).toBe('adopted');
    expect(merged.childLinks.find((row) => row.id === 'C2')?.parent2Relation).toBe('step');
  });

  it('adopts the refreshed derived order', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [
      { ...emptyChildLinkDraft('P1'), id: 'C1' },
      { ...emptyChildLinkDraft('P2'), id: 'C2' },
    ];
    const refreshed = {
      ...baseDraft,
      childLinks: [baseDraft.childLinks[1]!, baseDraft.childLinks[0]!],
    };

    const merged = mergeFamilyDraft(baseDraft, baseDraft, refreshed);

    expect(merged.childLinks.map((row) => row.id)).toEqual(['C2', 'C1']);
  });

  it('does not restore a pending link removed after submission', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [{ ...emptyChildLinkDraft('P1'), id: 'C1' }];
    const pending = {
      ...baseDraft,
      childLinks: [...baseDraft.childLinks, { ...emptyChildLinkDraft('P2'), id: 'C2' }],
    };
    const current = { ...baseDraft };
    const refreshed = { ...baseDraft, childLinks: pending.childLinks };

    const merged = mergeFamilyDraft(current, baseDraft, refreshed, pending, baseDraft);

    expect(merged.childLinks.map((row) => row.id)).toEqual(['C1']);
  });

  it('merges a synthesized child link with its explicit refreshed row', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [{ ...emptyChildLinkDraft('P1'), id: 'F1#child#P1' }];
    const current = {
      ...baseDraft,
      childLinks: [{ ...baseDraft.childLinks[0]!, parent1Relation: 'adopted' }],
    };
    const refreshed = {
      ...baseDraft,
      childLinks: [{ ...baseDraft.childLinks[0]!, id: 'C1', parent1Relation: 'birth' }],
    };

    const merged = mergeFamilyDraft(current, baseDraft, refreshed);

    expect(merged.childLinks).toHaveLength(1);
    expect(merged.childLinks[0]).toMatchObject({ id: 'C1', childId: 'P1', parent1Relation: 'adopted' });
  });

  it('keeps a pending child relation edit', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [{ ...emptyChildLinkDraft('P1'), id: 'C1' }];
    const current = {
      ...baseDraft,
      childLinks: [{ ...baseDraft.childLinks[0]!, parent1Relation: 'step' }],
    };
    const refreshed = {
      ...baseDraft,
      childLinks: [{ ...baseDraft.childLinks[0]!, parent1Relation: 'birth' }],
    };

    const merged = mergeFamilyDraft(current, baseDraft, refreshed);

    expect(merged.childLinks[0]?.parent1Relation).toBe('step');
  });

  it('saves a child removal without waiting for a blur', async () => {
    const updateFamily = vi.fn(async (_before: NewRecord<FamilyRecord>, _after: NewRecord<FamilyRecord>) => undefined);
    const api = apiStub({ updateFamily });
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [] });
    const record: NewRecord<FamilyRecord> = {
      ...base,
      children: ['P1'],
      childLinks: [{ id: 'C1', childId: 'P1' }],
    };
    renderUi(
      <FamilyTab
        entityId="F1"
        families={[record]}
        api={api}
        persons={[child]}
        factCounts={new Map()}
        sources={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onOpenSource={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.family.removeMember') }));
    await waitFor(() => expect(updateFamily).toHaveBeenCalledTimes(1));
    const after = updateFamily.mock.calls[0]?.[1];
    expect(after?.childLinks).toEqual([]);
  });

  it('opens the person tab from a family member row', () => {
    const onOpenPerson = vi.fn();
    const mediaApi = stubApi<MediaTargetApi>({ getMediaFor: async () => [] });
    const record: NewRecord<FamilyRecord> = {
      ...base,
      children: ['P1'],
      childLinks: [{ id: 'C1', childId: 'P1' }],
    };
    renderUi(
      <FamilyTab
        entityId="F1"
        families={[record]}
        api={apiStub()}
        persons={[child]}
        factCounts={new Map()}
        sources={[]}
        media={[]}
        mediaApi={mediaApi}
        onOpenMedia={vi.fn()}
        onOpenSource={vi.fn()}
        onOpenPerson={onOpenPerson}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.targets.open', 'Ada') }));

    expect(onOpenPerson).toHaveBeenCalledWith(child.id);
  });
  it('keeps a local edit made after an unrelated submission', () => {
    const baseDraft = emptyFamilyDraft();
    baseDraft.childLinks = [{ ...emptyChildLinkDraft('P1'), id: 'C1' }];
    const current = {
      ...baseDraft,
      childLinks: [{ ...baseDraft.childLinks[0]!, parent1Relation: 'step' }],
    };
    const refreshed = { ...baseDraft, childLinks: [] };

    const merged = mergeFamilyDraft(current, baseDraft, refreshed, baseDraft, baseDraft);

    expect(merged.childLinks[0]?.parent1Relation).toBe('step');
  });
});
