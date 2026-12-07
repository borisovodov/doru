import { describe, expect, it } from 'vitest';
import { MEDIA_DIR_NAME, TREE_FILE_EXTENSION } from '../src';

describe('project layout constants', () => {
  it('keeps the tree file extension and media folder name stable', () => {
    expect(TREE_FILE_EXTENSION).toBe('.doru');
    expect(MEDIA_DIR_NAME).toBe('media');
  });
});
