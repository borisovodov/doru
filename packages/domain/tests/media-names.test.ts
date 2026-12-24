import { describe, expect, it } from 'vitest';
import {
  isImagePath,
  isIngestMediaPath,
  isRemoteImagePath,
  mediaDisplayName,
  mediaTitleFromPath,
  normalizeMediaUrl,
} from '../src';

describe('media names', () => {
  it('derives a title from a local file name without its extension', () => {
    expect(mediaTitleFromPath('/Users/boris/Pictures/Family Portrait.jpg')).toBe('Family Portrait');
    expect(mediaTitleFromPath('C:\\Photos\\Anna.png')).toBe('Anna');
    expect(mediaTitleFromPath('photos/family-1920.jpeg')).toBe('family-1920');
    expect(mediaTitleFromPath('photos/my.photo.jpg')).toBe('my.photo');
    expect(mediaTitleFromPath('photo')).toBe('photo');
  });

  it('derives a title from a URL path and ignores query and fragment', () => {
    expect(mediaTitleFromPath('https://example.com/photos/Portrait%20of%20Anna.jpg?token=1#crop')).toBe(
      'Portrait of Anna',
    );
    expect(mediaTitleFromPath('file:///Users/me/photo.png')).toBe('photo');
    expect(mediaTitleFromPath('https://example.com/')).toBe('example.com');
    expect(mediaTitleFromPath('https://example.com')).toBe('example.com');
  });

  it('has no title for an empty or malformed path', () => {
    expect(mediaTitleFromPath('')).toBeUndefined();
    expect(mediaTitleFromPath('https://')).toBeUndefined();
  });

  it('returns the stored title as-is and never falls back to the file name or path', () => {
    expect(mediaDisplayName({ title: '  Portrait  ' })).toBe('  Portrait  ');
    expect(mediaDisplayName({ title: '' })).toBeUndefined();
    expect(mediaDisplayName({ title: undefined })).toBeUndefined();
    expect(mediaDisplayName(undefined)).toBeUndefined();
  });

  it('separates ingest formats from displayable image formats', () => {
    expect(isIngestMediaPath('photos/a.jpg')).toBe(true);
    expect(isIngestMediaPath('photos/a.JPEG')).toBe(true);
    expect(isIngestMediaPath('photos/a.avif')).toBe(true);
    expect(isIngestMediaPath('photos/a.png')).toBe(false);
    expect(isIngestMediaPath('photos/a.heic')).toBe(false);
    expect(isIngestMediaPath('photos/a')).toBe(false);
    expect(isIngestMediaPath('/photos/Family#1920.jpg')).toBe(true);

    expect(isImagePath('media/a.avif')).toBe(true);
    expect(isImagePath('media/a.bmp')).toBe(false);
    expect(isImagePath('media/a.png')).toBe(false);
    expect(isImagePath('media/a.jpg')).toBe(false);
    expect(isImagePath('media/a.heic')).toBe(false);
    expect(isImagePath('media/a.tiff')).toBe(false);
    expect(isImagePath('https://example.com/a.avif?token=1')).toBe(true);
    expect(isImagePath('https://example.com/a.jpg?token=1')).toBe(false);
    expect(isImagePath('/photos/Family#1920.jpg')).toBe(false);

    expect(isRemoteImagePath('https://example.com/a.jpg?token=1')).toBe(true);
    expect(isRemoteImagePath('https://example.com/a.png')).toBe(true);
    expect(isRemoteImagePath('https://example.com/a.avif')).toBe(true);
    expect(isRemoteImagePath('https://example.com/a.txt')).toBe(false);
    expect(isRemoteImagePath('media/a.jpg')).toBe(false);
  });

  it('normalizes user-entered media links', () => {
    expect(normalizeMediaUrl('example.com/photo.jpg')).toBe('https://example.com/photo.jpg');
    expect(normalizeMediaUrl('http://example.com/photo.jpg')).toBe('http://example.com/photo.jpg');
    expect(normalizeMediaUrl('//example.com/photo.jpg')).toBe('https://example.com/photo.jpg');
    expect(normalizeMediaUrl('https://example.com/photo.jpg?size=large')).toBe(
      'https://example.com/photo.jpg?size=large',
    );
    expect(normalizeMediaUrl('ftp://example.com/photo.jpg')).toBeUndefined();
    expect(normalizeMediaUrl('file:///tmp/photo.jpg')).toBeUndefined();
    expect(normalizeMediaUrl('  ')).toBeUndefined();
  });
});
