import { describe, expect, it, vi } from 'vitest';
import type {
  AddressRecord,
  ContactRecord,
  MediaLinkRecord,
  NoteRecord,
  PersonRecord,
  RepositoryRecord,
  SourceRecord,
  NewRecord,
} from '@doru/domain';
import { OpQueue } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

function makeService() {
  const fixture = makeRepo();
  const service = new GenealogyService(fixture.repo, new OpQueue());
  return { fixture, service };
}

const note = (overrides: Partial<NoteRecord> = {}): NewRecord<NoteRecord> => ({
  id: 'N1',
  text: 'Look for the marriage record',
  targetType: 'person',
  targetId: 'P1',
  ...overrides,
});

const source = (overrides: Partial<SourceRecord> = {}): NewRecord<SourceRecord> => ({
  id: 'S1',
  title: 'Parish register',
  ...overrides,
});

const mediaLink = (overrides: Partial<MediaLinkRecord> = {}): NewRecord<MediaLinkRecord> => ({
  id: 'ML1',
  mediaId: 'M1',
  targetType: 'person',
  targetId: 'P1',
  ...overrides,
});

const contact = (overrides: Partial<ContactRecord> = {}): NewRecord<ContactRecord> => ({
  id: 'CT1',
  targetType: 'person',
  targetId: 'P1',
  kind: 'email',
  value: 'ivan@example.org',
  ...overrides,
});

const repository = (overrides: Partial<RepositoryRecord> = {}): NewRecord<RepositoryRecord> => ({
  id: 'RP1',
  name: 'State Archive',
  ...overrides,
});

const address = (overrides: Partial<AddressRecord> = {}): NewRecord<AddressRecord> => ({
  id: 'AD1',
  address: '12 Archive Lane',
  city: 'Moscow',
  ...overrides,
});

describe('GenealogyService attachments', () => {
  it('adds, updates and deletes notes with undo', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addNote(note());
      expect(fixture.repo.listNotes().map((entry) => entry.id)).toEqual(['N1']);
      expect(fixture.repo.listNotesFor('person', 'P1').map((entry) => entry.id)).toEqual(['N1']);

      const after = note({ text: 'Edited text' });
      service.updateNote(note(), after);
      expect(fixture.repo.getNote('N1')?.text).toBe('Edited text');

      service.deleteNote(after);
      expect(fixture.repo.getNote('N1')).toBeUndefined();
      service.undo();
      expect(fixture.repo.getNote('N1')?.text).toBe('Edited text');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('ignores a stale note update after the note is deleted', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addNote(note());
      const stored = fixture.repo.getNote('N1')!;
      service.deleteNote(stored);

      expect(() => service.updateNote(stored, { ...stored, text: 'stale edit' })).not.toThrow();
      expect(fixture.repo.getNote('N1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('stamps note creation and edits, and keeps the owning target', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      vi.useFakeTimers();
      vi.setSystemTime(1_700_000_000_000);
      service.addNote(note());
      expect(fixture.repo.getNote('N1')).toMatchObject({
        targetType: 'person',
        targetId: 'P1',
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_000_000,
      });

      vi.setSystemTime(1_700_000_100_000);
      const stored = fixture.repo.getNote('N1')!;
      service.updateNote(stored, { ...stored, text: 'Edited note', targetType: 'family', targetId: 'F1' });
      expect(fixture.repo.getNote('N1')).toMatchObject({
        text: 'Edited note',
        targetType: 'person',
        targetId: 'P1',
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_100_000,
      });
    } finally {
      vi.useRealTimers();
      cleanupRepo(fixture);
    }
  });

  it('requires a target for a note', () => {
    const { service } = makeService();
    expect(() => service.addNote({ id: 'N1', text: 'orphan', targetType: '', targetId: '' })).toThrow(
      'targetType is required.',
    );
  });

  it('refuses to attach notes and citations to a name', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [{ id: 'N1', givenName: 'Ivan' }], sex: 'U', facts: [] });
      fixture.repo.insertSource(source());

      expect(() => service.addNote(note({ targetType: 'name', targetId: 'N1' }))).toThrow(
        'A note cannot target a name.',
      );
      expect(() => service.addSource(source(), 'name', 'N1')).toThrow('A citation cannot target a name.');
      expect(fixture.repo.listNotesFor('name', 'N1')).toEqual([]);
      expect(fixture.repo.listCitationRecordsFor('name', 'N1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses every attachment family on removed family link targets', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1'], children: ['P2'] });
      const family = fixture.repo.getFamily('F1')!;
      service.addTask({ id: 'T1', text: 'Check the link', targets: [] });
      service.addMedia({ id: 'M1', path: 'media/scan.jpg', title: 'Scan' });

      for (const [targetType, targetId] of [
        ['family_partner', family.partnerLinks![0]!.id],
        ['family_child', family.childLinks![0]!.id],
      ] as const) {
        expect(() => service.addNote(note({ targetType, targetId }))).toThrow(`A note cannot target a ${targetType}.`);
        expect(() => service.addSource(source(), targetType, targetId)).toThrow(
          `A citation cannot target a ${targetType}.`,
        );
        expect(() => service.addMedia({ id: 'M2', path: 'media/copy.jpg', targetType, targetId })).toThrow(
          `A mediaLink cannot target a ${targetType}.`,
        );
        expect(() => service.attachMedia({ id: 'ML1', mediaId: 'M1', targetType, targetId })).toThrow(
          `A mediaLink cannot target a ${targetType}.`,
        );
        expect(() => service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType, targetId })).toThrow(
          `A taskLink cannot target a ${targetType}.`,
        );
        expect(fixture.repo.listNotesFor(targetType, targetId)).toEqual([]);
        expect(fixture.repo.listCitationRecordsFor(targetType, targetId)).toEqual([]);
        expect(fixture.repo.listMediaLinksFor(targetType, targetId)).toEqual([]);
        expect(fixture.repo.listTaskLinksFor(targetType, targetId)).toEqual([]);
      }
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores attachments on facts when a person is deleted', () => {
    const { fixture, service } = makeService();
    try {
      const person: NewRecord<PersonRecord> = {
        id: 'P1',
        sex: 'U' as const,
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
          },
        ],
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      };
      service.addPerson(person);
      fixture.repo.insertSource({ id: 'S1', title: 'Parish register' });
      fixture.repo.insertNote({
        id: 'NN1',
        text: 'fact note',
        targetType: 'fact',
        targetId: 'F1',
      });
      fixture.repo.addSourceCitation('S1', 'fact', 'F1');

      const stored = fixture.repo.getPerson('P1')!;
      service.deletePerson(stored);
      expect(fixture.repo.getNote('NN1')).toBeUndefined();
      expect(fixture.repo.listCitationRecordsFor('fact', 'F1')).toEqual([]);

      service.undo();
      expect(fixture.repo.getNote('NN1')?.text).toBe('fact note');
      expect(fixture.repo.listCitationRecordsFor('fact', 'F1')).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses to cite a task or another source', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addTask({ id: 'T1', text: 'Find the record', targets: [] });
      fixture.repo.insertSource(source());

      expect(() => service.addSource(source({ id: 'S2' }), 'task', 'T1')).toThrow('A citation cannot target a task.');
      expect(fixture.repo.listCitationsFor('task', 'T1')).toEqual([]);
      expect(() => service.addSource(source({ id: 'S2' }), 'source', 'S1')).toThrow(
        'A citation cannot target a source.',
      );
      expect(fixture.repo.listCitationsFor('source', 'S1')).toEqual([]);

      service.addSource(source({ id: 'S2' }));
      expect(() => service.attachSource('S1', 'task', 'T1')).toThrow('A citation cannot target a task.');
      expect(() => service.attachSource('S1', 'source', 'S2')).toThrow('A citation cannot target a source.');
      expect(fixture.repo.listCitationsFor('task', 'T1')).toEqual([]);
      expect(fixture.repo.listCitationsFor('source', 'S2')).toEqual([]);

      service.attachSource('S1', 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');
      expect(() => service.updateCitation(citation!, { ...citation!, targetType: 'task', targetId: 'T1' })).toThrow(
        'A citation cannot target a task.',
      );
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')).toEqual([citation]);
      expect(fixture.repo.listCitationsFor('task', 'T1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('enforces the task link target policy', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addTask({ id: 'T1', text: 'Find the record', targets: [] });

      expect(() =>
        service.addTask({
          id: 'T2',
          text: 'Another task',
          targets: [{ id: 'TL1', taskId: 'T2', targetType: 'task', targetId: 'T1' }],
        }),
      ).toThrow('A taskLink cannot target a task.');
      expect(() => service.addTaskLink({ id: 'TL3', taskId: 'T1', targetType: 'media_link', targetId: 'ML1' })).toThrow(
        'A taskLink cannot target a media_link.',
      );
      expect(() => service.addTaskLink({ id: 'TL_NAME', taskId: 'T1', targetType: 'name', targetId: 'N1' })).toThrow(
        'A taskLink cannot target a name.',
      );
      expect(fixture.repo.listTaskLinksFor('task', 'T1')).toEqual([]);
      expect(fixture.repo.listTaskLinksFor('media_link', 'ML1')).toEqual([]);
      expect(fixture.repo.listTaskLinksFor('name', 'N1')).toEqual([]);

      service.addSource({ id: 'S1', title: 'Source' });
      service.addTaskLink({ id: 'TL4', taskId: 'T1', targetType: 'person', targetId: 'P1' });
      service.addTaskLink({ id: 'TL5', taskId: 'T1', targetType: 'source', targetId: 'S1' });
      const stored = fixture.repo.getTask('T1')!;
      expect(() =>
        service.updateTask(stored, {
          ...stored,
          targets: [...stored.targets, { id: 'TL6', taskId: 'T1', targetType: 'task', targetId: 'T1' }],
        }),
      ).toThrow('A taskLink cannot target a task.');
      expect(fixture.repo.listTaskLinksFor('task', 'T1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses media and task links on citations while keeping notes', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addSource(source(), 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');

      expect(() =>
        service.attachMedia({ id: 'ML_CIT', mediaId: 'M1', targetType: 'citation', targetId: citation!.id }),
      ).toThrow('A mediaLink cannot target a citation.');
      expect(() =>
        service.addMedia({
          id: 'M_CIT',
          path: 'media/page.jpg',
          title: 'Page',
          targetType: 'citation',
          targetId: citation!.id,
        }),
      ).toThrow('A mediaLink cannot target a citation.');
      expect(fixture.repo.listMediaLinksFor('citation', citation!.id)).toEqual([]);

      service.addTask({ id: 'T1', text: 'Check the page', targets: [] });
      expect(() =>
        service.addTaskLink({ id: 'TL_CIT', taskId: 'T1', targetType: 'citation', targetId: citation!.id }),
      ).toThrow('A taskLink cannot target a citation.');
      expect(fixture.repo.listTaskLinksFor('citation', citation!.id)).toEqual([]);

      service.addNote({
        id: 'N_CIT',
        text: 'Page number verified',
        targetType: 'citation',
        targetId: citation!.id,
      });
      expect(fixture.repo.listNotesFor('citation', citation!.id).map((entry) => entry.text)).toEqual([
        'Page number verified',
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('enforces note and media link target policies', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      expect(() => service.addNote(note({ targetType: 'media_link', targetId: 'ML1' }))).toThrow(
        'A note cannot target a media_link.',
      );
      service.addNote(note());

      service.addMedia({ id: 'M1', path: 'media/scan.jpg', title: 'Scan' });
      expect(() =>
        service.addMedia({
          id: 'M2',
          path: 'media/copy.jpg',
          title: 'Copy',
          targetType: 'media_link',
          targetId: 'ML1',
        }),
      ).toThrow('A mediaLink cannot target a media_link.');
      expect(() =>
        service.attachMedia({ id: 'ML2', mediaId: 'M1', targetType: 'media_link', targetId: 'ML1' }),
      ).toThrow('A mediaLink cannot target a media_link.');
      expect(() => service.attachMedia({ id: 'ML_NAME', mediaId: 'M1', targetType: 'name', targetId: 'N1' })).toThrow(
        'A mediaLink cannot target a name.',
      );
      expect(() => service.attachMediaToTargets('M1', [{ targetType: 'media_link', targetId: 'ML1' }])).toThrow(
        'A mediaLink cannot target a media_link.',
      );
      expect(fixture.repo.listMediaLinksFor('media_link', 'ML1')).toEqual([]);
      expect(fixture.repo.listNotesFor('media_link', 'ML1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses citations and every other target link on a note', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addNote(note());
      service.addSource(source());

      expect(() => service.attachSource('S1', 'note', 'N1')).toThrow('A citation cannot target a note.');
      expect(() => service.addSource(source({ id: 'S2' }), 'note', 'N1')).toThrow('A citation cannot target a note.');
      expect(() => service.attachSourceToTargets('S1', [{ targetType: 'note', targetId: 'N1' }])).toThrow(
        'A citation cannot target a note.',
      );
      expect(fixture.repo.listCitationRecordsFor('note', 'N1')).toEqual([]);

      service.attachSource('S1', 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');
      expect(() => service.updateCitation(citation!, { ...citation!, targetType: 'note', targetId: 'N1' })).toThrow(
        'A citation cannot target a note.',
      );
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')).toEqual([citation]);

      service.addTask({ id: 'T1', text: 'Find the record', targets: [] });
      expect(() => service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType: 'note', targetId: 'N1' })).toThrow(
        'A taskLink cannot target a note.',
      );
      expect(() =>
        service.addTask({
          id: 'T2',
          text: 'Another task',
          targets: [{ id: 'TL2', taskId: 'T2', targetType: 'note', targetId: 'N1' }],
        }),
      ).toThrow('A taskLink cannot target a note.');

      expect(() => service.addNote(note({ id: 'N2', targetType: 'note', targetId: 'N1' }))).toThrow(
        'A note cannot target a note.',
      );

      service.addMedia({ id: 'M1', path: 'media/scan.jpg', links: [] });
      expect(() => service.attachMedia({ id: 'ML1', mediaId: 'M1', targetType: 'note', targetId: 'N1' })).toThrow(
        'A mediaLink cannot target a note.',
      );
      expect(() => service.attachMediaToTargets('M1', [{ targetType: 'note', targetId: 'N1' }])).toThrow(
        'A mediaLink cannot target a note.',
      );

      // The failed attempts left no rows behind.
      expect(fixture.repo.listCitationRecordsFor('note', 'N1')).toEqual([]);
      expect(fixture.repo.listTaskLinksFor('note', 'N1')).toEqual([]);
      expect(fixture.repo.listMediaLinksFor('note', 'N1')).toEqual([]);
      expect(fixture.repo.listNotesFor('note', 'N1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses repository targets outside notes and contacts and non-standard quality', () => {
    const { fixture, service } = makeService();
    try {
      service.addRepository({ id: 'R1', name: 'State Archive' });
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addSource(source());
      service.addMedia({ id: 'M1', path: 'media/scan.jpg', links: [] });
      service.addTask({ id: 'T1', text: 'Check the archive', targets: [] });

      expect(() => service.attachSource('S1', 'repository', 'R1')).toThrow('A citation cannot target a repository.');
      expect(() => service.attachMedia({ id: 'ML1', mediaId: 'M1', targetType: 'repository', targetId: 'R1' })).toThrow(
        'A mediaLink cannot target a repository.',
      );
      expect(() => service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType: 'repository', targetId: 'R1' })).toThrow(
        'A taskLink cannot target a repository.',
      );
      expect(() =>
        service.addTask({
          id: 'T2',
          text: 'Another task',
          targets: [{ id: 'TL2', taskId: 'T2', targetType: 'repository', targetId: 'R1' }],
        }),
      ).toThrow('A taskLink cannot target a repository.');

      expect(() => service.addSource(source({ id: 'S2' }), 'person', 'P1', { quality: 4 as never })).toThrow(
        'Citation quality must be one of 0, 1, 2, 3; got 4.',
      );
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('adds sources with and without a citation, updates and deletes them', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addSource(source(), 'person', 'P1', { page: 'p. 12', quality: 3, text: 'entry 14' });
      expect(fixture.repo.listSources().map((entry) => entry.id)).toEqual(['S1']);
      expect(fixture.repo.listCitationsFor('person', 'P1').map((entry) => entry.source.id)).toEqual(['S1']);
      expect(fixture.repo.listCitationsFor('person', 'P1').map((entry) => entry.id)).toHaveLength(1);
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')[0]).toMatchObject({
        page: 'p. 12',
        quality: 3,
        text: 'entry 14',
      });

      service.addSource(source({ id: 'S2' }));
      expect(fixture.repo.listSources()).toHaveLength(2);
      expect(fixture.repo.listAllCitations()).toHaveLength(1);

      const after = source({ author: 'Ivan Petrov' });
      service.updateSource(source(), after);
      expect(fixture.repo.getSource('S1')?.author).toBe('Ivan Petrov');

      service.deleteSource(after);
      expect(fixture.repo.getSource('S1')).toBeUndefined();
      expect(fixture.repo.listAllCitations()).toHaveLength(0);
      service.undo();
      expect(fixture.repo.getSource('S1')?.author).toBe('Ivan Petrov');
      // Undoing the delete restores the source and its citations — one
      // undo step, no losses.
      expect(fixture.repo.listAllCitations().map((entry) => entry.sourceId)).toEqual(['S1']);
      expect(fixture.repo.listCitationsFor('person', 'P1').map((entry) => entry.source.id)).toEqual(['S1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('attaches, updates and detaches citations with undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      fixture.repo.insertSource(source());
      service.attachSource('S1', 'person', 'P1', { page: 'f. 3', quality: 2 });
      expect(fixture.repo.listCitationsFor('person', 'P1').map((entry) => entry.source.id)).toEqual(['S1']);
      expect(fixture.repo.listCitationRecordsFor('person', 'P1').map((entry) => entry.id)).toHaveLength(1);
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')[0]).toMatchObject({ page: 'f. 3', quality: 2 });

      const [created] = fixture.repo.listCitationRecordsFor('person', 'P1');
      const after = { ...created!, targetId: 'P2' };
      service.updateCitation(created!, after);
      const [updated] = fixture.repo.listCitationRecordsFor('person', 'P2');
      expect(updated).toMatchObject({ id: created!.id, targetId: 'P2', createdAt: created!.createdAt });
      expect(updated!.updatedAt).toBeGreaterThanOrEqual(created!.updatedAt);

      service.detachCitation(created!.id);
      expect(fixture.repo.listCitationRecordsFor('person', 'P2')).toEqual([]);
      service.undo();
      expect(fixture.repo.listCitationRecordsFor('person', 'P2')).toEqual([updated]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('allows several citations from one source on one target but does not duplicate a media link', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      fixture.repo.insertSource(source());
      service.attachSource('S1', 'person', 'P1', { page: 'p. 1' });
      service.attachSource('S1', 'person', 'P1', { page: 'p. 2', text: 'other extract' });
      expect(
        fixture.repo
          .listCitationRecordsFor('person', 'P1')
          .map((citation) => citation.page)
          .sort(),
      ).toEqual(['p. 1', 'p. 2']);
      service.attachSourceToTargets('S1', [{ targetType: 'person', targetId: 'P1' }]);
      expect(fixture.repo.listCitationRecordsFor('person', 'P1')).toHaveLength(3);

      service.addMedia({ id: 'M1', path: 'media/photo.jpg', title: 'Portrait', targetType: 'person', targetId: 'P1' });
      service.attachMedia(mediaLink({ mediaId: 'M1' }));
      expect(fixture.repo.getMedia('M1')?.links).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('attaches and detaches media links with undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/photo.jpg', title: 'Portrait', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/second.jpg', title: 'Second' });
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(1);

      service.attachMedia(mediaLink({ mediaId: 'M2' }));
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(2);

      service.detachMedia(mediaLink({ mediaId: 'M2' }));
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(1);
      service.undo();
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(2);

      service.deleteMedia({
        id: 'M1',
        path: 'media/photo.jpg',
        title: 'Portrait',
        targetType: 'person',
        targetId: 'P1',
      });
      expect(fixture.repo.listMediaFor('person', 'P1').map((entry) => entry.id)).toEqual(['M2']);
      service.undo();
      // The service snapshots the full current record, so both links are
      // restored by one undo.
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(2);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('updates media records and link metadata with undo', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/photo.jpg', title: 'Portrait', targetType: 'person', targetId: 'P1' });
      const before = fixture.repo.getMedia('M1')!;
      const after = { ...before, title: 'Wedding portrait' };
      service.updateMedia(before, after);
      expect(fixture.repo.getMedia('M1')?.title).toBe('Wedding portrait');
      service.undo();
      expect(fixture.repo.getMedia('M1')?.title).toBe('Portrait');

      const beforeLink = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks[0]!.link;
      const afterLink = { ...beforeLink, crop: { top: 1, left: 2, width: 3, height: 4 }, primary: true };
      service.updateMediaLink(beforeLink, afterLink);
      expect(
        fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.link.id === beforeLink.id)
          ?.link,
      ).toMatchObject({ crop: { top: 1, left: 2, width: 3, height: 4 }, primary: true });
      service.undo();
      expect(
        fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.link.id === beforeLink.id)
          ?.link,
      ).toMatchObject({ crop: undefined, primary: true });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores primary flags on both targets when a target move is undone', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P2' });
      const moved = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;

      service.updateMediaLink(moved, { ...moved, targetType: 'person', targetId: 'P2', primary: true });
      expect(
        fixture.repo.listAttachmentsFor('person', 'P2').mediaLinks.find((entry) => entry.media.id === 'M2')?.link
          .primary,
      ).toBeUndefined();

      service.undo();

      expect(fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks[0]?.link.primary).toBe(true);
      expect(
        fixture.repo.listAttachmentsFor('person', 'P2').mediaLinks.find((entry) => entry.media.id === 'M2')?.link
          .primary,
      ).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores the previous primary link when a primary attach is undone', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg' });
      const first = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;
      expect(first.primary).toBe(true);

      service.attachMedia({
        id: 'L2',
        mediaId: 'M2',
        targetType: 'person',
        targetId: 'P1',
        primary: true,
      });
      expect(
        fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M2')?.link
          .primary,
      ).toBe(true);

      service.undo();

      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.find((entry) => entry.media.id === 'M1')?.link.primary).toBe(true);
      expect(restored.find((entry) => entry.media.id === 'M2')).toBeUndefined();
      expect(fixture.repo.getMedia('M2')?.links).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores the previous primary link when a primary switch is undone', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      const first = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;
      const second = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M2')!.link;
      expect(first.primary).toBe(true);

      service.updateMediaLink(second, { ...second, primary: true });
      service.updateMediaLink(first, { ...first, primary: true });
      expect(
        fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M2')?.link
          .primary,
      ).toBeUndefined();

      service.undo();

      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.find((entry) => entry.media.id === 'M1')?.link.primary).toBeUndefined();
      expect(restored.find((entry) => entry.media.id === 'M2')?.link.primary).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a concurrent primary link when a primary switch is undone', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M3', path: 'media/c.jpg', targetType: 'person', targetId: 'P1' });
      const second = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M2')!.link;
      service.updateMediaLink(second, { ...second, primary: true });
      const third = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M3')!.link;
      // Another writer makes M3 primary while the switch is on the undo stack.
      fixture.repo.updateMediaLink({ ...third, primary: true });

      expect(() => service.undo()).not.toThrow();

      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.filter((entry) => entry.link.primary === true).map((entry) => entry.media.id)).toEqual(['M3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps the primary link when a crop-only edit updates an earlier non-primary link', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      const second = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M2')!.link;
      service.updateMediaLink(second, { ...second, primary: true });
      const first = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;
      expect(first.primary).toBeUndefined();

      service.updateMediaLink(first, { ...first, crop: { top: 1 } });

      const afterEdit = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(afterEdit.filter((entry) => entry.link.primary === true).map((entry) => entry.media.id)).toEqual(['M2']);
      service.undo();
      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.filter((entry) => entry.link.primary === true).map((entry) => entry.media.id)).toEqual(['M2']);
      expect(restored.find((entry) => entry.media.id === 'M1')?.link.crop).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves a concurrent primary selection when a media attach is undone', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M3', path: 'media/c.jpg' });
      service.addMedia({ id: 'M4', path: 'media/d.jpg' });
      service.attachMedia({
        id: 'L3',
        mediaId: 'M3',
        targetType: 'person',
        targetId: 'P1',
        primary: true,
      });
      const primaryBefore = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;
      // Another writer removes the original primary and selects a newly linked
      // item, leaving the captured non-primary sibling in place.
      fixture.repo.removeMediaLink(primaryBefore.id);
      fixture.repo.addMediaLink('M4', {
        id: 'L4',
        mediaId: 'M4',
        targetType: 'person',
        targetId: 'P1',
        primary: true,
      });

      service.undo();

      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.filter((entry) => entry.link.primary === true).map((entry) => entry.media.id)).toEqual(['M4']);
      expect(restored.find((entry) => entry.media.id === 'M3')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores a detached link only when the target has no matching media link', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      const link = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks[0]!.link;

      service.detachMedia(link);
      // Another writer attaches the same media to the same target before undo.
      fixture.repo.addMediaLink('M1', {
        id: 'L2',
        mediaId: 'M1',
        targetType: 'person',
        targetId: 'P1',
      });

      expect(() => service.undo()).not.toThrow();
      const links = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(links).toHaveLength(1);
      expect(links[0]?.link.id).toBe('L2');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks redo of a media attach when another writer restored the same link identity', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg' });
      service.attachMedia({ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' });
      service.undo();
      fixture.repo.addMediaLink('M1', {
        id: 'L2',
        mediaId: 'M1',
        targetType: 'person',
        targetId: 'P1',
      });

      expect(service.redo().redoBlocked).toBe(true);
      expect(fixture.repo.listMediaLinksFor('person', 'P1').map((entry) => entry.link.id)).toEqual(['L2']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('dedupes duplicate addMedia links and refuses to move a link onto an already linked target', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      service.addMedia({
        id: 'M1',
        path: 'media/a.jpg',
        links: [
          { id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' },
          { id: 'L2', mediaId: 'M1', targetType: 'person', targetId: 'P1' },
          { id: 'L3', mediaId: 'M1', targetType: 'person', targetId: 'P2' },
        ],
      });
      expect(fixture.repo.listMediaLinksFor('person', 'P1')).toHaveLength(1);
      const link = fixture.repo.listMediaLinksFor('person', 'P1')[0]!.link;
      service.updateMediaLink(link, { ...link, targetType: 'person', targetId: 'P2' });
      expect(fixture.repo.listMediaLinksFor('person', 'P1')).toHaveLength(1);
      expect(fixture.repo.listMediaLinksFor('person', 'P2')).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps concurrent crop edits when a primary switch is undone', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      service.addMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      const second = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M2')!.link;

      service.updateMediaLink(second, { ...second, primary: true });
      const first = fixture.repo
        .listAttachmentsFor('person', 'P1')
        .mediaLinks.find((entry) => entry.media.id === 'M1')!.link;
      // Another writer edits the crop while the primary switch is on the undo
      // stack. Undo must restore the primary flags without clobbering it.
      fixture.repo.updateMediaLinkRow({
        ...first,
        crop: { top: 1, left: 2, width: 3, height: 4 },
      });

      service.undo();

      const restored = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(restored.find((entry) => entry.media.id === 'M1')?.link).toMatchObject({
        primary: true,
        crop: { top: 1, left: 2, width: 3, height: 4 },
      });
      expect(restored.find((entry) => entry.media.id === 'M2')?.link.primary).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps media and its attachments when the last link is detached', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addMedia({ id: 'M1', path: 'media/photo.jpg', title: 'Portrait', targetType: 'person', targetId: 'P1' });
      service.addNote(note({ targetType: 'media', targetId: 'M1' }));
      expect(fixture.repo.getMedia('M1')).toBeDefined();

      const link = fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks[0]!.link;
      service.detachMedia(link);
      expect(fixture.repo.getMedia('M1')).toMatchObject({ id: 'M1', links: [] });
      expect(fixture.repo.listNotesFor('media', 'M1').map((entry) => entry.id)).toEqual(['N1']);

      service.undo();
      expect(fixture.repo.listAttachmentsFor('person', 'P1').mediaLinks).toHaveLength(1);
      expect(fixture.repo.listNotesFor('media', 'M1').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('manages contacts', () => {
    const { fixture, service } = makeService();
    try {
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addContact(contact());
      expect(fixture.repo.listContactsFor('person', 'P1')).toMatchObject([contact()]);
      expect(service.listAllContacts()).toMatchObject([contact()]);
      expect(fixture.repo.listContactsFor('person', 'P1')[0]).toMatchObject({
        createdAt: expect.any(Number),
        updatedAt: expect.any(Number),
      });
      const editedContact = contact({ kind: 'phone', value: '+7 495 000-00-00' });
      service.updateContact(contact(), editedContact);
      expect(fixture.repo.listContactsFor('person', 'P1')).toMatchObject([editedContact]);
      expect(service.listAllContacts()).toMatchObject([editedContact]);
      service.undo();
      expect(fixture.repo.listContactsFor('person', 'P1')).toMatchObject([contact()]);
      service.deleteContact(contact());
      expect(fixture.repo.listContactsFor('person', 'P1')).toEqual([]);
      expect(service.listAllContacts()).toEqual([]);
      service.undo();
      expect(fixture.repo.listContactsFor('person', 'P1')).toMatchObject([contact()]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves contact creation and moves its edit instant', () => {
    const { fixture, service } = makeService();
    try {
      vi.useFakeTimers();
      vi.setSystemTime(1000);
      fixture.repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addContact(contact());
      expect(fixture.repo.listContactsFor('person', 'P1')[0]).toMatchObject({
        createdAt: 1000,
        updatedAt: 1000,
      });

      vi.setSystemTime(2000);
      service.updateContact(contact(), contact({ value: 'new@example.org' }));
      expect(fixture.repo.listContactsFor('person', 'P1')[0]).toMatchObject({
        value: 'new@example.org',
        createdAt: 1000,
        updatedAt: 2000,
      });
    } finally {
      vi.useRealTimers();
      cleanupRepo(fixture);
    }
  });

  it('refuses contacts on targets without a GEDCOM contact slot', () => {
    const { fixture, service } = makeService();
    try {
      service.addTask({ id: 'T1', text: 'Find the record', targets: [] });
      expect(() => service.addContact(contact({ targetType: 'task', targetId: 'T1' }))).toThrow(
        'A contact cannot target a task.',
      );
      expect(fixture.repo.listContactsFor('task', 'T1')).toEqual([]);

      expect(() => service.addContact(contact({ id: 'C3', targetType: 'address', targetId: 'A1' }))).toThrow(
        'A contact cannot target',
      );

      const familyContact = contact({ id: 'C2', targetType: 'family', targetId: 'F1' });
      fixture.repo.insertContact(familyContact);
      expect(() => service.updateContact(familyContact, { ...familyContact, value: '+7 495 000-00-00' })).toThrow(
        'A contact cannot target a family.',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('links one source or media record to several targets in one undo step', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      service.addSource(source());
      service.addMedia({ id: 'M1', path: 'media/photo.jpg' });

      service.attachSourceToTargets('S1', [
        { targetType: 'person', targetId: 'P1' },
        { targetType: 'person', targetId: 'P2' },
      ]);
      expect(fixture.repo.listCitationsFor('person', 'P1')).toHaveLength(1);
      expect(fixture.repo.listCitationsFor('person', 'P2')).toHaveLength(1);

      service.attachMediaToTargets('M1', [
        { targetType: 'person', targetId: 'P1' },
        { targetType: 'person', targetId: 'P2' },
      ]);
      expect(fixture.repo.listMediaFor('person', 'P1')).toHaveLength(1);
      expect(fixture.repo.listMediaFor('person', 'P2')).toHaveLength(1);
      expect(fixture.repo.getMedia('M1')?.links).toHaveLength(2);

      service.undo();
      expect(fixture.repo.getMedia('M1')?.links).toEqual([]);
      service.undo();
      expect(fixture.repo.listCitationsFor('person', 'P1')).toEqual([]);
      expect(fixture.repo.listCitationsFor('person', 'P2')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('cleans and restores address attachments on delete', () => {
    const { fixture, service } = makeService();
    try {
      service.addAddress(address());
      service.addRepository({ id: 'RP1', name: 'Archive', addressId: 'AD1' });
      fixture.repo.insertNote(note({ targetType: 'address', targetId: 'AD1' }));
      service.deleteAddress(address());
      expect(fixture.repo.getAddress('AD1')).toBeUndefined();
      expect(fixture.repo.getRepository('RP1')?.addressId).toBeUndefined();
      expect(fixture.repo.listNotesFor('address', 'AD1')).toEqual([]);

      service.undo();
      expect(fixture.repo.getAddress('AD1')).toBeDefined();
      expect(fixture.repo.getRepository('RP1')?.addressId).toBe('AD1');
      expect(fixture.repo.listNotesFor('address', 'AD1').map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes a fact address with the fact and restores it on undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addAddress(address({ id: 'AF1', address: '5 Church Street' }));
      service.addPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT', addressId: 'AF1' }],
      });

      service.deleteFact(fixture.repo.getFact('F1')!);
      expect(fixture.repo.getAddress('AF1')).toBeUndefined();

      service.undo();
      expect(fixture.repo.getFact('F1')?.addressId).toBe('AF1');
      expect(fixture.repo.getAddress('AF1')).toBeDefined();

      service.redo();
      expect(fixture.repo.getFact('F1')).toBeUndefined();
      expect(fixture.repo.getAddress('AF1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes repository addresses with their owner', () => {
    const { fixture, service } = makeService();
    try {
      service.addAddress(address());
      service.addRepository({ id: 'RP1', name: 'Archive', addressId: 'AD1' });
      service.deleteRepository(fixture.repo.getRepository('RP1')!);
      expect(fixture.repo.getAddress('AD1')).toBeUndefined();
      service.undo();
      expect(fixture.repo.getRepository('RP1')?.addressId).toBe('AD1');
      service.redo();
      expect(fixture.repo.getRepository('RP1')).toBeUndefined();
      expect(fixture.repo.getAddress('AD1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes a former fact address when a retained fact is reassigned', () => {
    const { fixture, service } = makeService();
    try {
      service.addAddress(address({ id: 'AF1', address: '5 Church Street' }));
      service.addAddress(address({ id: 'AF2', address: '6 Church Street' }));
      service.addPerson({
        id: 'P1',
        names: [],
        sex: 'U',
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT', addressId: 'AF1' }],
      });
      const before = fixture.repo.getPerson('P1')!;
      service.updatePerson(before, {
        ...before,
        facts: before.facts.map((fact) => ({ ...fact, addressId: 'AF2' })),
      });

      expect(fixture.repo.getFact('F1')?.addressId).toBe('AF2');
      expect(fixture.repo.getAddress('AF1')).toBeUndefined();
      expect(fixture.repo.getAddress('AF2')).toBeDefined();

      service.undo();
      expect(fixture.repo.getFact('F1')?.addressId).toBe('AF1');
      expect(fixture.repo.getAddress('AF1')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('manages repositories and addresses', () => {
    const { fixture, service } = makeService();
    try {
      service.addRepository(repository());
      expect(fixture.repo.listRepositories()).toMatchObject([repository()]);
      const afterRepo = repository({ name: 'City Archive' });
      service.updateRepository(repository(), afterRepo);
      expect(fixture.repo.getRepository('RP1')?.name).toBe('City Archive');
      service.deleteRepository(afterRepo);
      expect(fixture.repo.listRepositories()).toEqual([]);
      service.undo();
      expect(fixture.repo.listRepositories()).toMatchObject([afterRepo]);

      service.addAddress(address());
      expect(fixture.repo.getAddress('AD1')).toMatchObject(address());
      expect(fixture.repo.listAddresses()).toMatchObject([address()]);
      expect(service.listAddresses()).toMatchObject([address()]);
      const afterAddress = address({ city: 'Berlin' });
      service.updateAddress(address(), afterAddress);
      expect(fixture.repo.getAddress('AD1')?.city).toBe('Berlin');
      service.deleteAddress(afterAddress);
      expect(fixture.repo.getAddress('AD1')).toBeUndefined();
      service.undo();
      expect(fixture.repo.getAddress('AD1')?.city).toBe('Berlin');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores repository consumers on undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addRepository(repository());
      service.addSource(
        source({
          repositoryId: 'RP1',
        }),
      );

      service.deleteRepository(repository());
      expect(fixture.repo.getSource('S1')?.repositoryId).toBeUndefined();
      service.undo();
      expect(fixture.repo.getSource('S1')?.repositoryId).toBe('RP1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores citation attachments on detach undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addSource(source());
      const person = fixture.repo.getPerson('P1');
      if (person === undefined) {
        service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      }
      service.attachSource('S1', 'person', 'P1');
      const [citation] = fixture.repo.listCitationRecordsFor('person', 'P1');
      service.addNote({ ...note(), targetType: 'citation', targetId: citation!.id });
      expect(fixture.repo.listNotesFor('citation', citation!.id).map((entry) => entry.id)).toEqual(['N1']);

      service.detachCitation(citation!.id);
      expect(fixture.repo.listNotesFor('citation', citation!.id)).toEqual([]);
      service.undo();
      expect(fixture.repo.getCitation(citation!.id)).toBeDefined();
      expect(fixture.repo.listNotesFor('citation', citation!.id).map((entry) => entry.id)).toEqual(['N1']);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
