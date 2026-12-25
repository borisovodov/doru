import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { PersonTab } from '@doru/features/person';
import type { FactRecord, PersonRecord, NewRecord } from '@doru/domain';
import type { MediaTargetApi, PersonEditorApi } from '@doru/features/person';
import { nls } from '../src/nls';
import { renderUi, stubApi } from '../../../test/ui/harness';

function renderTab(
  overrides: {
    entityId?: string;
    persons?: NewRecord<PersonRecord>[];
    photo?: string;
    onClose?: () => void;
    onCreated?: (realId: string) => void;
    focusPersonId?: string | null;
    onFocusPerson?: (personId: string) => void;
    updatePerson?: (before: NewRecord<PersonRecord>, after: NewRecord<PersonRecord>) => Promise<void>;
  } = {},
) {
  const addPerson = vi.fn(async (_person: NewRecord<PersonRecord>) => {});
  const updatePerson = vi.fn(
    overrides.updatePerson ?? (async (_before: NewRecord<PersonRecord>, _after: NewRecord<PersonRecord>) => {}),
  );
  const api = stubApi<PersonEditorApi>({
    addPerson,
    updatePerson,
    getFamilies: async () => [],
    getPlaces: async () => [],
    getAddresses: async () => [],
    getNotes: async () => [],
    getCitations: async () => [],
    getContacts: async () => [],
    getTasksFor: async () => [],
    getAllTasks: async () => [],
    getSources: async () => [],
    getFacts: async () => [],
    getMedia: async () => [],
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });
  const mediaApi = stubApi<MediaTargetApi>({
    getMediaFor: async () => [],
    getAllMedia: async () => [],
  });
  const onFocusPerson = overrides.onFocusPerson ?? vi.fn();

  const render = (persons: NewRecord<PersonRecord>[]) => (
    <PersonTab
      entityId={overrides.entityId ?? 'new:1'}
      persons={persons}
      places={[]}
      factCounts={new Map()}
      photo={overrides.photo}
      focusPersonId={overrides.focusPersonId ?? null}
      onFocusPerson={onFocusPerson}
      api={api}
      mediaApi={mediaApi}
      onOpenMedia={vi.fn()}
      onClose={overrides.onClose ?? vi.fn()}
      onCreated={overrides.onCreated ?? vi.fn()}
      onDeletePerson={vi.fn(async () => {})}
    />
  );

  const result = renderUi(render(overrides.persons ?? []));

  return {
    addPerson,
    updatePerson,
    container: result.container,
    onFocusPerson,
    rerender: (persons: NewRecord<PersonRecord>[]) => result.rerender(render(persons)),
  };
}

function addName(label: string): void {
  fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.names.add') }));
  fireEvent.click(screen.getByRole('menuitem', { name: label }));
}

function sectionNames(): string[] {
  return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');
}

describe('PersonTab', () => {
  it('renders the saved person sections in canonical order', async () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    renderTab({ entityId: 'P1', persons: [person] });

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

  it('creates a new person only on Create, not on a field blur', async () => {
    const onCreated = vi.fn();
    const { addPerson } = renderTab({ onCreated });
    const name = screen.getByDisplayValue(nls.t('features.tree.person.newPerson'));

    fireEvent.change(name, { target: { value: 'Ada Lovelace' } });
    fireEvent.blur(name, { relatedTarget: document.body });
    expect(addPerson).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.create') }));

    await waitFor(() => expect(addPerson).toHaveBeenCalledTimes(1));
    const created = addPerson.mock.calls[0]?.[0];
    expect(created?.names[0]).toMatchObject({ givenName: 'Ada Lovelace' });
    expect(created?.names[0]?.type).toBeUndefined();
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledWith(expect.any(String));
  });

  it('shows a save failure and retries it without dropping the draft', async () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [
        {
          id: 'N1',
          givenName: 'Ivan',
          surname: 'Ivanov',
        },
      ],
      sex: 'M',
      facts: [],
    };
    let reject = true;
    const { updatePerson } = renderTab({
      entityId: 'P1',
      persons: [person],
      updatePerson: async () => {
        if (reject) {
          reject = false;
          throw new Error('offline');
        }
      },
    });
    const given = screen.getByDisplayValue('Ivan');
    fireEvent.change(given, { target: { value: 'Ivan Jr' } });
    fireEvent.blur(given, { relatedTarget: document.body });

    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(nls.t('features.tree.autosaveFailed'))).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ivan Jr')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.retry') }));
    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(nls.t('features.tree.autosaveFailed'))).not.toBeInTheDocument());
  });

  it('autosaves an existing person when a field loses focus', async () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [
        {
          id: 'N1',
          givenName: 'Ivan',
          surname: 'Ivanov',
        },
      ],
      sex: 'M',
      facts: [],
    };
    const { updatePerson } = renderTab({ entityId: 'P1', persons: [person] });
    const given = screen.getByDisplayValue('Ivan');

    fireEvent.change(given, { target: { value: 'Ivan Jr' } });
    fireEvent.blur(given, { relatedTarget: document.body });

    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(1));
    expect(updatePerson.mock.calls[0]?.[1]).toMatchObject({
      names: [
        expect.objectContaining({
          givenName: 'Ivan Jr',
        }),
      ],
    });
  });

  it('saves identity fields without touching the stored facts', async () => {
    const facts: FactRecord[] = [
      {
        id: 'B1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact' as const, component: { year: 1923 } },
      },
      {
        id: 'D1',
        personId: 'P1',
        type: 'DEAT',
        date: { kind: 'exact' as const, component: { year: 1990 } },
      },
    ];
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts,
    };
    const { updatePerson } = renderTab({ entityId: 'P1', persons: [person] });
    const given = screen.getByDisplayValue('Ivan');

    fireEvent.change(given, { target: { value: 'Ivan Jr' } });
    fireEvent.blur(given, { relatedTarget: document.body });

    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(1));
    expect(updatePerson.mock.calls[0]?.[1]?.facts).toEqual(facts);
  });

  it('forwards the main photo to the editor header', () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    const photo = 'doru-media://local/?path=%2Fmedia%2Fivan.jpg';

    const { container } = renderTab({ entityId: 'P1', persons: [person], photo });

    expect(container.querySelector('img')?.getAttribute('src')).toBe(photo);
  });

  it('acknowledges a save when canonical name order differs from the draft order', async () => {
    const anna = { id: 'N1', givenName: 'Anna' };
    const maria = { id: 'N2', givenName: 'Maria' };
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [anna, maria],
      sex: 'U',
      facts: [],
    };
    const { updatePerson, rerender } = renderTab({ entityId: 'P1', persons: [person] });

    fireEvent.change(screen.getByDisplayValue('Anna'), { target: { value: 'Zoe' } });
    fireEvent.blur(screen.getByDisplayValue('Zoe'), { relatedTarget: document.body });
    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(1));

    // The store reads names back canonically: untyped Zoe now sorts after Maria.
    const saved: NewRecord<PersonRecord> = { ...person, names: [maria, { ...anna, givenName: 'Zoe' }] };
    rerender([saved]);
    await waitFor(() => expect(screen.getByDisplayValue('Zoe')).toBeInTheDocument());

    // A concurrent writer changes Zoe to Zora. The acknowledged editor must
    // adopt the stored value instead of keeping the submitted Zoe.
    rerender([{ ...saved, names: [maria, { ...anna, givenName: 'Zora' }] }]);
    await waitFor(() => expect(screen.getByDisplayValue('Zora')).toBeInTheDocument());
  });

  it('keeps a just-added empty name when the tree refreshes', async () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    const { rerender } = renderTab({ entityId: 'P1', persons: [person] });

    addName(nls.t('features.tree.names.type.birth'));
    expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))).toHaveLength(2);

    rerender([{ ...person }]);
    await waitFor(() => expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))).toHaveLength(2));
    expect(screen.getByText(nls.t('features.tree.names.type.birth'))).toBeInTheDocument();
  });

  it('keeps a name added while a save is in flight', async () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    let resolveUpdate: () => void = () => undefined;
    const updatePerson = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveUpdate = resolve;
        }),
    );
    renderTab({ entityId: 'P1', persons: [person], updatePerson });

    const given = screen.getByDisplayValue('Ivan');
    fireEvent.change(given, { target: { value: 'Ivan Jr' } });
    fireEvent.blur(given, { relatedTarget: document.body });
    await waitFor(() => expect(updatePerson).toHaveBeenCalledTimes(1));

    addName(nls.t('features.tree.names.type.birth'));
    expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))).toHaveLength(2);

    resolveUpdate();
    await waitFor(() => expect(screen.getAllByLabelText(nls.t('features.tree.field.given'))).toHaveLength(2));
    expect(screen.getByText(nls.t('features.tree.names.type.birth'))).toBeInTheDocument();
  });

  it('closes a new draft without saving', () => {
    const onClose = vi.fn();
    const { addPerson } = renderTab({ onClose });

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.back') }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(addPerson).not.toHaveBeenCalled();
  });

  it('shows a missing-person message for an unknown id', () => {
    renderTab({ entityId: 'missing' });
    expect(screen.getByText(nls.t('features.tree.personNotFound'))).toBeInTheDocument();
  });

  it('offers the focus action in the header for a saved person who is not focused', () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    const onFocusPerson = vi.fn();
    renderTab({ entityId: 'P1', persons: [person], focusPersonId: 'P2', onFocusPerson });

    fireEvent.click(screen.getByRole('button', { name: nls.t('tree.canvas.focusPerson') }));

    expect(onFocusPerson).toHaveBeenCalledWith('P1');
  });

  it('hides the focus action for the focused person', () => {
    const person: NewRecord<PersonRecord> = {
      id: 'P1',
      names: [{ id: 'N1', givenName: 'Ivan', surname: 'Ivanov' }],
      sex: 'M',
      facts: [],
    };
    renderTab({ entityId: 'P1', persons: [person], focusPersonId: 'P1' });

    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.focusPerson') })).not.toBeInTheDocument();
  });

  it('hides the focus action for a new person', () => {
    renderTab({ entityId: 'new:1', persons: [], focusPersonId: null });

    expect(screen.queryByRole('button', { name: nls.t('tree.canvas.focusPerson') })).not.toBeInTheDocument();
  });
});
