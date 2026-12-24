import type { MessageKey } from '@doru/platform';
import { nls } from '../../nls';

interface EntityPlaceholderKeys {
  unnamed?: MessageKey;
  missing?: MessageKey;
}

/**
 * The single static map of localized entity placeholders. The localization
 * checker requires literal message keys, so every placeholder key is
 * referenced here once and the typed helpers below read from this map.
 */
export const ENTITY_PLACEHOLDERS = {
  person: { unnamed: 'features.entity.person.unnamed', missing: 'features.entity.person.missing' },
  family: { unnamed: 'features.entity.family.unnamed', missing: 'features.entity.family.missing' },
  place: { unnamed: 'features.entity.place.unnamed', missing: 'features.entity.place.missing' },
  source: { unnamed: 'features.entity.source.unnamed', missing: 'features.entity.source.missing' },
  repository: {
    unnamed: 'features.entity.repository.unnamed',
    missing: 'features.entity.repository.missing',
  },
  media: { unnamed: 'features.entity.media.unnamed', missing: 'features.entity.media.missing' },
  task: { unnamed: 'features.entity.task.unnamed', missing: 'features.entity.task.missing' },
  citation: { missing: 'features.entity.citation.missing' },
  address: { unnamed: 'features.entity.address.unnamed' },
  fact: { missing: 'features.entity.fact.missing' },
} as const satisfies Record<string, EntityPlaceholderKeys>;

export type UnnamedEntityKind = 'person' | 'family' | 'place' | 'source' | 'repository' | 'media' | 'task' | 'address';

export type MissingEntityKind =
  | 'person'
  | 'family'
  | 'place'
  | 'source'
  | 'repository'
  | 'media'
  | 'task'
  | 'citation'
  | 'fact';

/** The localized placeholder for an existing record that has no usable name. */
export function entityUnnamedLabel(kind: UnnamedEntityKind): string {
  return nls.t(ENTITY_PLACEHOLDERS[kind].unnamed);
}

/** The localized placeholder for an unresolved or missing record of a kind. */
export function entityMissingLabel(kind: MissingEntityKind): string {
  return nls.t(ENTITY_PLACEHOLDERS[kind].missing);
}

/**
 * The missing-record placeholder for a dynamically typed target reference.
 * Unknown types fall back to the type name itself rather than exposing an id.
 */
export function targetMissingLabel(type: string): string {
  const entry = (ENTITY_PLACEHOLDERS as Record<string, EntityPlaceholderKeys>)[type];
  if (entry?.missing !== undefined) {
    return nls.t(entry.missing);
  }
  return type;
}
