import { describe, expect, it } from 'vitest';
import {
  ATTACHMENT_TARGET_TYPES,
  CITATION_TARGET_TYPES,
  CONTACT_TARGET_TYPES,
  MEDIA_LINK_TARGET_TYPES,
  NOTE_TARGET_TYPES,
  TASK_LINK_TARGET_TYPES,
  isAttachmentTargetAllowed,
  type AttachmentTargetKind,
} from '../src';

/**
 * The complete target vocabulary, written out in the test so the policy test
 * cannot be satisfied by deriving the expected list from the implementation.
 */
const ALL_TARGET_TYPES = [
  'person',
  'family',
  'fact',
  'source',
  'citation',
  'media',
  'place',
  'repository',
  'task',
] as const;

const FAMILIES: Array<[AttachmentTargetKind, readonly string[]]> = [
  ['note', NOTE_TARGET_TYPES],
  ['citation', CITATION_TARGET_TYPES],
  ['mediaLink', MEDIA_LINK_TARGET_TYPES],
  ['contact', CONTACT_TARGET_TYPES],
  ['taskLink', TASK_LINK_TARGET_TYPES],
];

describe('attachment target policy', () => {
  it.each(FAMILIES)('has no duplicate target types in %s', (_kind, types) => {
    expect(new Set(types).size).toBe(types.length);
  });

  it('covers every target type across the families and nothing else', () => {
    const covered = new Set(Object.values(ATTACHMENT_TARGET_TYPES).flat());
    expect([...covered].sort()).toEqual([...ALL_TARGET_TYPES].sort());
  });

  it.each([
    ['note', 'person', true],
    ['note', 'family_partner', false],
    ['note', 'family_child', false],
    ['note', 'name', false],
    ['note', 'task', true],
    ['note', 'citation', true],
    ['note', 'repository', true],
    ['note', 'address', false],
    ['citation', 'address', false],
    ['mediaLink', 'address', false],
    ['taskLink', 'address', false],
    ['note', 'media_link', false],
    ['note', 'note', false],
    ['citation', 'media', true],
    ['citation', 'family_partner', false],
    ['citation', 'family_child', false],
    ['citation', 'name', false],
    ['citation', 'repository', false],
    ['citation', 'citation', false],
    ['citation', 'media_link', false],
    ['citation', 'source', false],
    ['citation', 'task', false],
    ['citation', 'note', false],
    ['mediaLink', 'task', true],
    ['mediaLink', 'family_partner', false],
    ['mediaLink', 'family_child', false],
    ['mediaLink', 'name', false],
    ['mediaLink', 'repository', false],
    ['mediaLink', 'citation', false],
    ['mediaLink', 'media', false],
    ['mediaLink', 'media_link', false],
    ['mediaLink', 'note', false],
    ['contact', 'person', true],
    ['contact', 'fact', true],
    ['contact', 'repository', true],
    ['contact', 'address', false],
    ['contact', 'name', false],
    ['contact', 'task', false],
    ['contact', 'family', false],
    ['taskLink', 'source', true],
    ['taskLink', 'family_partner', false],
    ['taskLink', 'family_child', false],
    ['taskLink', 'name', false],
    ['taskLink', 'repository', false],
    ['taskLink', 'citation', false],
    ['taskLink', 'task', false],
    ['taskLink', 'media_link', false],
  ] satisfies Array<[AttachmentTargetKind, string, boolean]>)('allows %s → %s: %s', (kind, targetType, allowed) => {
    expect(isAttachmentTargetAllowed(kind, targetType)).toBe(allowed);
  });
});
