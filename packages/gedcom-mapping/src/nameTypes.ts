/**
 * The canonical GEDCOM phrase for every Dóru-only name type. GEDCOM has no
 * enum value for them, so 7.0 writes OTHER + PHRASE and 5.5.1 writes the
 * phrase as the user-defined TYPE value.
 */
const NAME_TYPE_PHRASES = {
  adoptive: 'Adoptive',
  'double-barrelled': 'Double-barrelled',
  family: 'Family',
  formal: 'Formal',
  religious: 'Religious',
} as const;

export const NAME_TYPE_OTHER_PHRASES: Readonly<Record<string, string>> = NAME_TYPE_PHRASES;

type OtherNameType = keyof typeof NAME_TYPE_PHRASES;

/** Alternate spellings understood on import, keyed by lower-case phrase. */
const NAME_TYPE_PHRASE_ALIASES: ReadonlyArray<readonly [string, OtherNameType]> = [
  ['adoptive name', 'adoptive'],
  ['adoption', 'adoptive'],
  ['adopted name', 'adoptive'],
  ['double-barrelled name', 'double-barrelled'],
  ['double barrelled', 'double-barrelled'],
  ['double barrelled name', 'double-barrelled'],
  ['family name', 'family'],
  ['formal name', 'formal'],
  ['religious name', 'religious'],
];

/**
 * Lower-case wire phrase → internal type. The canonical phrases are included,
 * so the export phrases and the import aliases cannot drift apart.
 */
export const NAME_TYPE_PHRASE_TO_TYPE: ReadonlyMap<string, string> = new Map([
  ...Object.entries(NAME_TYPE_PHRASES).map(([type, phrase]) => [phrase.toLowerCase(), type] as const),
  ...NAME_TYPE_PHRASE_ALIASES,
]);
