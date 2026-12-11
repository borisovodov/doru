/**
 * The canonical GEDCOM phrase for every remaining Dóru-only name type.
 * GEDCOM has no enum value for `religious`, so 7.0 writes OTHER + PHRASE and
 * 5.5.1 writes the phrase as the user-defined TYPE value.
 */
const NAME_TYPE_PHRASES = {
  religious: 'Religious',
} as const;

export const NAME_TYPE_OTHER_PHRASES: Readonly<Record<string, string>> = NAME_TYPE_PHRASES;

type OtherNameType = keyof typeof NAME_TYPE_PHRASES;

/** Alternate spellings understood on import, keyed by lower-case phrase. */
const NAME_TYPE_PHRASE_ALIASES: ReadonlyArray<readonly [string, OtherNameType]> = [['religious name', 'religious']];

/**
 * Lower-case wire phrase → internal type. The canonical phrases are included,
 * so the export phrases and the import aliases cannot drift apart.
 */
export const NAME_TYPE_PHRASE_TO_TYPE: ReadonlyMap<string, string> = new Map([
  ...Object.entries(NAME_TYPE_PHRASES).map(([type, phrase]) => [phrase.toLowerCase(), type] as const),
  ...NAME_TYPE_PHRASE_ALIASES,
]);
