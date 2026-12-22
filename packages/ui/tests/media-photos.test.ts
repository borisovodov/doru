import { describe, expect, it } from 'vitest';
import { buildTargetPhotos, photosFor } from '../src/domain/media/mediaPhotos';

const link = (targetType: string, targetId: string, primary = false) => ({
  id: `${targetType}-${targetId}`,
  mediaId: 'm',
  targetType,
  targetId,
  primary: primary ? true : undefined,
});

describe('buildTargetPhotos', () => {
  it('keeps one photo per target and prefers the explicit primary link', () => {
    const photos = buildTargetPhotos([
      {
        path: 'media/first.avif',
        absolutePath: '/media/first.avif',
        links: [link('person', 'P1'), link('source', 'S1')],
      },
      { path: 'media/main.avif', absolutePath: '/media/main.avif', links: [link('person', 'P1', true)] },
      { path: 'media/other.avif', absolutePath: '/media/other.avif', links: [link('person', 'P2')] },
    ]);

    expect(photosFor(photos, 'person').get('P1')).toBe('doru-media://local/?path=%2Fmedia%2Fmain.avif');
    expect(photosFor(photos, 'person').get('P2')).toBe('doru-media://local/?path=%2Fmedia%2Fother.avif');
    expect(photosFor(photos, 'source').get('S1')).toBe('doru-media://local/?path=%2Fmedia%2Ffirst.avif');
  });

  it('ignores external media and keeps target types separate', () => {
    const photos = buildTargetPhotos([
      { path: 'media/first.avif', absolutePath: '', links: [link('person', 'P1')] },
      { path: 'media/task.avif', absolutePath: '/media/task.avif', links: [link('task', 'T1')] },
    ]);

    expect(photosFor(photos, 'person').size).toBe(0);
    expect(photosFor(photos, 'task').get('T1')).toBe('doru-media://local/?path=%2Fmedia%2Ftask.avif');
    expect(photosFor(undefined, 'person').size).toBe(0);
  });

  it('does not offer non-image media as a thumbnail', () => {
    const photos = buildTargetPhotos([
      { path: 'media/register.pdf', absolutePath: '/media/register.pdf', links: [link('person', 'P1')] },
    ]);

    expect(photosFor(photos, 'person').size).toBe(0);
  });
});
