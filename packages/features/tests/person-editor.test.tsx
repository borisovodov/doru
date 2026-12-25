import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { newPersonDraft, personToDraft } from '@doru/ui/domain';
import type { FactRecord, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { PersonEditor, type MediaTargetApi, type PersonEditorApi } from '@doru/features';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function renderEditor(overrides: { onSave?: () => void; onCancel?: () => void } = {}) {
  const draft = newPersonDraft(nls.t('features.tree.person.newPerson'));
  const onChange = vi.fn();
  const api = stubApi<PersonEditorApi>({
    getFamilies: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });

  renderUi(
    <PersonEditor
      draft={draft}
      persons={[]}
      places={[]}
      factCounts={new Map()}
      onChange={onChange}
      onSave={overrides.onSave ?? vi.fn()}
      onCancel={overrides.onCancel}
      api={api}
      mediaApi={mediaApi}
    />,
  );

  return { draft, onChange };
}

function savedEditor(options: { photo?: string; facts?: FactRecord[]; families?: NewRecord<FamilyRecord>[] } = {}) {
  const person: NewRecord<PersonRecord> = {
    id: 'person-1',
    sex: 'F',
    names: [
      {
        id: 'name-1',
        givenName: 'Ada',
      },
    ],
    facts: [{ id: 'fact-1', personId: 'person-1', type: 'BIRT' }],
  };
  const api = stubApi<PersonEditorApi>({
    getFamilies: async () => options.families ?? [],
    getFacts: async () => options.facts ?? person.facts,
    getAddresses: async () => [],
    getNotes: async () => [],
    getCitations: async () => [],
    getSources: async () => [],
    getMedia: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
    getContacts: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });
  const draft = personToDraft(person);
  const element = (persons: NewRecord<PersonRecord>[]) => (
    <PersonEditor
      draft={draft}
      persons={persons}
      places={[]}
      factCounts={new Map()}
      photo={options.photo}
      onChange={vi.fn()}
      onSave={vi.fn()}
      api={api}
      mediaApi={mediaApi}
    />
  );
  return { person, element };
}

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('PersonEditor', () => {
  it('orders sections with contacts, media, notes, sources and tasks in canonical order', async () => {
    const { person, element } = savedEditor();
    renderUi(element([person]));

    await screen.findByRole('region', { name: nls.t('features.tree.events.title') });
    expect(sectionNames()).toEqual([
      nls.t('features.personEditor.title'),
      nls.t('features.tree.details'),
      nls.t('features.tree.events.title'),
      nls.t('features.tree.facts.title'),
      nls.t('features.tree.contacts.title'),
      nls.t('features.tree.media.title'),
      nls.t('features.tree.notes.title'),
      nls.t('features.tree.sources.citationsTitle'),
      nls.t('features.tasks.title'),
    ]);
  });

  it('renders a new person and wires the header actions', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    renderEditor({ onSave, onCancel });

    expect(screen.getByLabelText(nls.t('features.personEditor.title'))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: nls.t('features.tree.person.newPerson') })).toBeInTheDocument();
    const details = screen.getByRole('region', { name: nls.t('features.tree.details') });
    expect(within(details).getByLabelText(nls.t('features.tree.field.sex'))).toBeInTheDocument();
    // A new person has no saved-record attachment sections yet.
    expect(screen.queryByRole('heading', { name: nls.t('features.tree.media.title') })).not.toBeInTheDocument();
    const nameInput = screen.getByDisplayValue(nls.t('features.tree.person.newPerson'));
    expect(within(details).getByDisplayValue(nls.t('features.tree.person.newPerson'))).toBe(nameInput);
    expect(nameInput).toHaveFocus();
    expect((nameInput as HTMLInputElement).selectionStart).toBe(0);
    expect((nameInput as HTMLInputElement).selectionEnd).toBe(nls.t('features.tree.person.newPerson').length);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.back') }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('reports a changed sex through onChange', () => {
    const { onChange } = renderEditor();

    fireEvent.change(screen.getByLabelText(nls.t('features.tree.field.sex')), { target: { value: 'F' } });

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sex: 'F' }));
  });

  it('lists sex options as Female, Male, Unknown, Intersex', () => {
    renderEditor();

    const select = screen.getByLabelText<HTMLSelectElement>(nls.t('features.tree.field.sex'));

    expect([...select.options].map((option) => option.value)).toEqual(['F', 'M', 'U', 'X']);
    expect([...select.options].map((option) => option.textContent)).toEqual([
      nls.t('features.tree.sex.F'),
      nls.t('features.tree.sex.M'),
      nls.t('features.tree.sex.U'),
      nls.t('features.tree.sex.X'),
    ]);
  });

  it('shows the life span from facts and no separate date fields', () => {
    const dated: NewRecord<PersonRecord> = {
      id: 'person-1',
      sex: 'F',
      names: [{ id: 'name-1', givenName: 'Ada' }],
      facts: [
        { id: 'birth', personId: 'person-1', type: 'BIRT', date: { kind: 'exact', component: { year: 1923 } } },
        { id: 'death', personId: 'person-1', type: 'DEAT', date: { kind: 'exact', component: { year: 1990 } } },
      ],
    };
    const { element } = savedEditor();

    renderUi(element([dated]));

    expect(screen.getByText('1923 – 1990 (67)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Birth date')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Death date')).not.toBeInTheDocument();
  });

  it('shows facts loaded by the editor when the tree snapshot has none', async () => {
    const facts: FactRecord[] = [
      { id: 'birth', personId: 'person-1', type: 'BIRT', date: { kind: 'exact', component: { year: 1923 } } },
      { id: 'death', personId: 'person-1', type: 'DEAT', date: { kind: 'exact', component: { year: 1990 } } },
    ];
    const { person, element } = savedEditor({ facts });

    renderUi(element([person]));

    expect(await screen.findByText('1923 – 1990 (67)')).toBeInTheDocument();
  });

  it('hides the Families section on the person card', async () => {
    const family: NewRecord<FamilyRecord> = { id: 'family-1', partners: ['person-1'], children: [] };
    const { person, element } = savedEditor({ families: [family] });
    renderUi(element([person]));

    await screen.findByRole('region', { name: nls.t('features.tree.events.title') });
    expect(screen.queryByRole('heading', { name: nls.t('features.tree.families.title') })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.families.addParents') })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('features.tree.families.addPartner') })).not.toBeInTheDocument();
  });

  it('renders the main photo in the header when one is linked', () => {
    const photo = 'doru-media://local/?path=%2Fmedia%2Fada.jpg';
    const { person, element } = savedEditor({ photo });

    const { container } = renderUi(element([person]));

    expect(container.querySelector('img')?.getAttribute('src')).toBe(photo);
  });

  it('splits events and attributes into separate sections', async () => {
    const facts: FactRecord[] = [
      { id: 'fact-birth', personId: 'person-1', type: 'BIRT' },
      { id: 'fact-occupation', personId: 'person-1', type: 'OCCU', value: 'Teacher' },
      // A person-level negation of a family event stays with the events.
      { id: 'fact-no-marr', personId: 'person-1', type: 'MARR', negation: true },
    ];
    const { person, element } = savedEditor({ facts });
    renderUi(element([person]));

    const events = screen.getByRole('region', { name: nls.t('features.tree.events.title') });
    const factsRegion = screen.getByRole('region', { name: nls.t('features.tree.facts.title') });
    await waitFor(() => expect(within(events).getAllByRole('listitem')).toHaveLength(2));

    const eventText = within(events)
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(eventText.some((text) => text.includes(nls.t('features.tree.fact.type.BIRT')))).toBe(true);
    expect(eventText.some((text) => text.includes(nls.t('features.tree.fact.type.MARR')))).toBe(true);

    const factText = within(factsRegion)
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(factText).toHaveLength(1);
    expect(factText[0]).toContain(nls.t('features.tree.fact.type.OCCU'));
  });
});
