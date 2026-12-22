/**
 * Temporary feature switches.
 *
 * GEDCOM import and export stay implemented; while the tree schema and the
 * record cards are being reworked, their UI surfaces (menu items, shortcuts,
 * the file-picker filter and the shortcut hints) are hidden. Flip the flag
 * back to `true` to restore them.
 */
export const GEDCOM_INTEROP_VISIBLE: boolean = false;

/**
 * The Search sidebar stays implemented; until the search layer is ready, its
 * UI surfaces (the activity-bar entry, the keyboard shortcut and the shortcut
 * hint) are hidden. Flip the flag back to `true` to restore them.
 */
export const SEARCH_VISIBLE: boolean = false;

/**
 * Visibility switch for the place-coordinate editor section and header
 * values. The domain invariant (both coordinates valid, or both absent) is
 * independent of this flag: imported, stored and exported coordinates always
 * obey it, hidden fields never block saving, and a valid stored pair survives
 * edits to the other place fields. Flipping the flag to `true` needs no data
 * migration.
 */
export const PLACE_COORDINATES_VISIBLE: boolean = false;

/**
 * The Families section of the person editor stays implemented; while its
 * layout is being reworked, the section is hidden. The Families view, the
 * family editor and the tree canvas keep working unchanged. Flip the flag
 * back to `true` to restore the section.
 */
export const PERSON_FAMILIES_VISIBLE: boolean = false;
