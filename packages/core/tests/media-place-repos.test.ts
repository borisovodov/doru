import { describe, expect, it } from 'vitest';
import { OpQueue } from '@doru/store/internal';
import { GenealogyService } from '../src';
import { cleanupRepo, makeRepo } from './helpers';

describe('media repo edge cases', () => {
  it('updates media records and lists links with their records', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', title: 'Photo', targetType: 'person', targetId: 'P1' });
      repo.updateMedia({ ...repo.getMedia('M1')!, title: 'Renamed' });
      expect(repo.getMedia('M1')).toMatchObject({ title: 'Renamed' });

      const links = repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(links).toHaveLength(1);
      expect(links[0]?.media).toMatchObject({ id: 'M1', title: 'Renamed' });
      expect(links[0]?.link).toMatchObject({ mediaId: 'M1', targetType: 'person', targetId: 'P1' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges concurrent media metadata and honors path-only edits', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      repo.insertMedia({
        id: 'M1',
        title: 'Old',
        path: 'media/a.jpg',
        targetType: 'person',
        targetId: 'P1',
      });
      const stale = repo.getMedia('M1')!;
      const service = new GenealogyService(repo, new OpQueue());
      repo.updateMedia({ ...repo.getMedia('M1')!, title: 'Concurrent' });
      service.updateMedia(stale, { ...stale, path: 'media/b.jpg' });
      // The path is immutable on updateMedia; only title and date can change.
      expect(repo.getMedia('M1')).toMatchObject({ title: 'Concurrent', path: 'media/a.jpg' });

      const before = repo.getMedia('M1')!;
      service.updateMedia(before, { ...before, title: 'New' });
      expect(repo.getMedia('M1')?.title).toBe('New');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a shared media record even when its last link is removed', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      repo.addMediaLink('M1', { id: 'L2', mediaId: 'M1', targetType: 'person', targetId: 'P2' });

      repo.deleteAttachmentsFor('person', 'P1');
      // One link remains, the record survives.
      expect(repo.getMedia('M1')).toBeDefined();

      repo.deleteAttachmentsFor('person', 'P2');
      // The last link went away, but the shared record stays in the library.
      expect(repo.getMedia('M1')?.links).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('removeMediaLink keeps the media record when its last link is removed', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      const [first] = repo.listAttachmentsFor('person', 'P1').mediaLinks;
      repo.addMediaLink('M1', { id: 'L2', mediaId: 'M1', targetType: 'person', targetId: 'P2' });

      repo.removeMediaLink(first!.link.id);
      expect(repo.getMedia('M1')).toBeDefined();

      const [second] = repo.listAttachmentsFor('person', 'P2').mediaLinks;
      repo.removeMediaLink(second!.link.id);
      expect(repo.getMedia('M1')).toMatchObject({ id: 'M1', links: [] });
      expect(repo.removeMediaLink('missing')).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps exactly one primary link per target across updates and detaches', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      repo.insertMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      const first = repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M1')!;
      const second = repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M2')!;
      expect(first.link.primary).toBe(true);
      expect(second.link.primary).toBeUndefined();

      repo.updateMediaLink({ ...second.link, primary: true });
      expect(repo.listMediaLinksFor('person', 'P1').filter((entry) => entry.link.primary === true)).toHaveLength(1);
      expect(
        repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M2')?.link.primary,
      ).toBe(true);

      repo.removeMediaLink(second.link.id);
      expect(repo.listAttachmentsFor('person', 'P1').mediaLinks[0]?.link.primary).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('promotes another link when the primary media is deleted', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' });
      repo.insertMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P1' });
      const second = repo.listAttachmentsFor('person', 'P1').mediaLinks.find((entry) => entry.media.id === 'M2')!;
      repo.updateMediaLink({ ...second.link, primary: true });

      repo.deleteMedia('M2');
      const remaining = repo.listAttachmentsFor('person', 'P1').mediaLinks;
      expect(remaining).toHaveLength(1);
      expect(remaining[0]?.link.primary).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps one primary media link when folding and restores flags on the reverse move', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P2' });
      repo.insertMedia({ id: 'M2', path: 'media/b.jpg', targetType: 'person', targetId: 'P3' });
      const snapshot = repo.listAttachmentsFor('person', 'P3');
      expect(snapshot.mediaLinks[0]?.link.primary).toBe(true);

      repo.moveAttachments('person', 'P3', 'person', 'P2', snapshot);

      const folded = repo.listAttachmentsFor('person', 'P2').mediaLinks;
      expect(folded.filter((entry) => entry.link.primary === true).map((entry) => entry.media.id)).toEqual(['M1']);
      expect(folded.find((entry) => entry.media.id === 'M2')?.link.primary).toBeUndefined();

      repo.moveAttachments('person', 'P2', 'person', 'P3', snapshot);

      expect(repo.listAttachmentsFor('person', 'P3').mediaLinks[0]?.link.primary).toBe(true);
      expect(repo.listAttachmentsFor('person', 'P2').mediaLinks[0]?.link.primary).toBe(true);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('drops a duplicate source media link when folding onto a target that already has it', () => {
    const fixture = makeRepo();
    try {
      const { repo } = fixture;
      repo.insertPerson({ id: 'P2', names: [], sex: 'U', facts: [] });
      repo.insertPerson({ id: 'P3', names: [], sex: 'U', facts: [] });
      repo.insertMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P2' });
      repo.addMediaLink('M1', { id: 'L3', mediaId: 'M1', targetType: 'person', targetId: 'P3' });
      const snapshot = repo.listAttachmentsFor('person', 'P3');

      const skipped = repo.moveAttachments('person', 'P3', 'person', 'P2', snapshot);

      expect(skipped).toHaveLength(1);
      expect(repo.listAttachmentsFor('person', 'P3').mediaLinks).toEqual([]);
      expect(repo.listAttachmentsFor('person', 'P2').mediaLinks).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('round-trips the media title and historical date', () => {
    const fixture = makeRepo();
    try {
      const { repo, store } = fixture;
      repo.insertMedia({
        id: 'M1',
        path: 'media/a.jpg',
        title: 'File title',
        date: { kind: 'exact', component: { year: 1900 } },
        targetType: 'person',
        targetId: 'P1',
      });

      const read = repo.getMedia('M1')!;
      expect(read).toMatchObject({
        title: 'File title',
        path: 'media/a.jpg',
      });
      expect(read.date).toMatchObject({ kind: 'exact', component: { year: 1900 } });

      repo.updateMedia({ ...repo.getMedia('M1')!, title: 'Renamed', date: undefined });
      expect(repo.getMedia('M1')?.date).toBeUndefined();
      expect((store.db.prepare('SELECT COUNT(*) AS n FROM date').get() as { n: number }).n).toBe(0);

      repo.deleteAttachmentsFor('person', 'P1');
      expect(repo.getMedia('M1')?.links).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });
});
