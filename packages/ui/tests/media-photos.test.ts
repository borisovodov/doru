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
      { absolutePath: '/media/first.jpg', links: [link('person', 'P1'), link('repository', 'R1')] },
      { absolutePath: '/media/main.jpg', links: [link('person', 'P1', true)] },
      { absolutePath: '/media/other.jpg', links: [link('person', 'P2')] },
    ]);

    expect(photosFor(photos, 'person').get('P1')).toBe('doru-media://local/?path=%2Fmedia%2Fmain.jpg');
    expect(photosFor(photos, 'person').get('P2')).toBe('doru-media://local/?path=%2Fmedia%2Fother.jpg');
    expect(photosFor(photos, 'repository').get('R1')).toBe('doru-media://local/?path=%2Fmedia%2Ffirst.jpg');
  });

  it('ignores external media and keeps target types separate', () => {
    const photos = buildTargetPhotos([
      { absolutePath: '', links: [link('person', 'P1')] },
      { absolutePath: '/media/task.jpg', links: [link('task', 'T1')] },
    ]);

    expect(photosFor(photos, 'person').size).toBe(0);
    expect(photosFor(photos, 'task').get('T1')).toBe('doru-media://local/?path=%2Fmedia%2Ftask.jpg');
    expect(photosFor(undefined, 'person').size).toBe(0);
  });
});
