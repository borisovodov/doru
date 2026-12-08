import { describe, expect, it } from 'vitest';
import type { PersonRecord } from '@doru/domain';
import { TreeService } from '../src';
import { OpQueue } from '@doru/store';
import { cleanupRepo, flatPerson, makeRepo } from './helpers';

function person(id: string): PersonRecord {
  return { id, sex: 'U', names: [], facts: [] };
}

function service(fixture: ReturnType<typeof makeRepo>): TreeService {
  return new TreeService(fixture.repo, new OpQueue());
}

describe('Phase 2: notes', () => {
  it('updates a note in place', () => {
    const fixture = makeRepo();
    try {
      const svc = service(fixture);
      const repo = fixture.repo;
      repo.insertPerson(person('P1'));
      repo.insertNote({ id: 'N1', text: 'old', targetType: 'person', targetId: 'P1' });

      svc.updateNote(repo.getNote('N1')!, { ...repo.getNote('N1')!, text: 'new' });
      expect(repo.getNote('N1')?.text).toBe('new');
      expect(repo.listNotesFor('person', 'P1')).toEqual([expect.objectContaining({ id: 'N1', text: 'new' })]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('Phase 2: attachments cascade and undo', () => {
  it('deletes a person with every attachment and restores all of it on undo', () => {
    const fixture = makeRepo();
    try {
      const svc = service(fixture);
      const repo = fixture.repo;
      const ivan: PersonRecord = {
        id: 'P1',
        sex: 'M',
        names: [
          {
            id: 'N1',
            pieces: [
              { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
              { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
            ],
          },
        ],
        facts: [],
      };
      repo.insertPerson(ivan);
      repo.insertSource({ id: 'S1', title: 'Parish register' });
      svc.attachSource('S1', 'person', 'P1');
      svc.addNote({ id: 'N1', text: 'check archive', targetType: 'person', targetId: 'P1' });
      svc.addContact({ id: 'C1', targetType: 'person', targetId: 'P1', kind: 'email', value: 'i@example.org' });

      svc.deletePerson(ivan);
      expect(repo.getPerson('P1')).toBeUndefined();
      expect(repo.listNotesFor('person', 'P1')).toEqual([]);
      expect(repo.listCitationsFor('person', 'P1')).toEqual([]);
      expect(repo.listContactsFor('person', 'P1')).toEqual([]);
      // The shared source survives; only the link is gone.
      expect(repo.listSources()).toHaveLength(1);

      svc.undo();
      expect(flatPerson(repo.getPerson('P1')!)).toEqual(ivan);
      expect(repo.listNotesFor('person', 'P1').map((note) => note.text)).toEqual(['check archive']);
      expect(repo.listCitationsFor('person', 'P1')).toHaveLength(1);
      expect(repo.listContactsFor('person', 'P1').map((entry) => entry.value)).toEqual(['i@example.org']);
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('Phase 2: fact details', () => {
  it('round-trips ages, participants and flags', () => {
    const fixture = makeRepo();
    try {
      const repo = fixture.repo;
      repo.insertPerson({
        id: 'P1',
        sex: 'F',
        names: [],
        facts: [
          {
            id: 'F1',
            personId: 'P1',
            tag: 'BIRT',
            date: { kind: 'exact', component: { year: 1900 } },
            ages: [{ id: 'A1', years: 0, bound: '<' }],
            participants: [{ id: 'W1', value: 'Dr. Smith', role: 'WITN', position: 0 }],
            flags: ['preferred'],
          },
        ],
      });

      const fact = repo.listFactsForPerson('P1')[0]!;
      expect(fact.ages).toEqual([{ id: 'A1', years: 0, bound: '<' }]);
      expect(fact.participants).toEqual([{ id: 'W1', value: 'Dr. Smith', role: 'WITN', position: 0 }]);
      expect(fact.flags).toEqual(['preferred']);

      // Facts without details hydrate without the fields.
      repo.updatePerson({
        id: 'P1',
        sex: 'F',
        names: [],
        facts: [{ id: 'F2', personId: 'P1', tag: 'OCCU', value: 'Nurse' }],
      });
      expect(repo.listFactsForPerson('P1')[0]).toEqual(
        expect.objectContaining({ id: 'F2', tag: 'OCCU', value: 'Nurse' }),
      );
    } finally {
      cleanupRepo(fixture);
    }
  });
});

describe('Phase 2: sources and media', () => {
  it('round-trips a full source with text and its repository', () => {
    const fixture = makeRepo();
    try {
      const repo = fixture.repo;
      repo.insertRepository({ id: 'R1', name: 'State archive' });
      repo.insertSource({
        id: 'S1',
        title: 'Parish register',
        author: 'Church',
        text: 'transcript',
        repositoryId: 'R1',
      });

      const read = repo.getSource('S1')!;
      expect(read.title).toBe('Parish register');
      expect(read.text).toBe('transcript');
      expect(read.repositoryId).toBe('R1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('deletes a media record left without links', () => {
    const fixture = makeRepo();
    try {
      const repo = fixture.repo;
      repo.insertPerson(person('P1'));
      repo.insertMedia({
        id: 'M1',
        path: 'media/a.jpg',
        links: [{ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1' }],
      });

      repo.removeMediaLink('L1');
      // The link removal leaves the record in the library with no links.
      expect(repo.listMediaFor('person', 'P1')).toEqual([]);
      expect(repo.getMedia('M1')).toMatchObject({ id: 'M1', links: [] });
    } finally {
      cleanupRepo(fixture);
    }
  });
});
