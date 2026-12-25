# Product Decisions

Deliberate decisions about what Dóru is **not** doing, recorded so they are not
re-litigated by future contributors. Deferred work is tracked in GitHub issues.

## Not building

### Multiple trees per project folder

A project is one `.doru` file with exactly one tree. Multiple independent
trees in a single file add complexity without a user need; open several
projects in tabs instead.

### Mobile version

No iOS/Android version for now. The door stays open: `packages/core` and
`packages/platform` must not import Electron or browser APIs, so the service
layer could be reused by a future Capacitor-based client.

### Monetization

None. Dóru is free software under the MIT license — genuinely open source, not
merely source-available: the whole app may be used, modified, and
redistributed for any purpose. If this ever changes, it must not compromise
the local-first guarantee: data stays in the user's files.

### Manual locale switcher

The UI language always follows the operating system. All 17 locales are
shipped and selected automatically; there is no in-app language setting.

### Built-in cross-device sync (CRDT)

No built-in sync engine. Projects are plain files, and keeping them in sync
between machines is the user's job — iCloud Drive, Dropbox, rclone, rsync, a
USB stick, whatever they prefer.

One caveat lives with this decision: the `.doru` file is a SQLite database,
and live-syncing an **open** project with a file-sync tool can copy the file
in a half-written state and corrupt it. Dóru uses a single-file journal mode
(`journal_mode=DELETE`) to keep the file clean, but the safe practice is:
close the project (or the app) and stop any other writers before syncing.
A cleanly closed project with no other writers can be copied safely. After a
crash, open the project once in Dóru so SQLite can roll back any leftover
journal, then close it before copying. If the project cannot be opened, move
the damaged `.doru` file and any leftover journal out of the way before
restoring a backup.

## Settings and data locations

Dóru follows each OS's native conventions for its settings directory (Electron
`userData`): `~/Library/Application Support/Doru` on macOS,
`~/.config/Doru` on Linux, `%APPDATA%\Doru` on Windows. Dev-tool culture
(gh, zed, OpenCode) uses `~/.config` everywhere, but for a GUI app the native
locations are intentional — do not move the macOS settings to `~/.config`.

## GEDCOM header, submission and raw extensions

The project database deliberately does not store the GEDCOM `HEAD`/`SUBN`
metadata or raw extension structures (`extensions`, vendor blocks, unknown
records). The schema models the genealogy domain; export synthesizes a fresh
header. Import reports whole vendor record families in `droppedStructures`;
`HEAD`/`SUBN`, `SCHMA` and raw extension/unknown structures are dropped
without a counter because they are wire metadata rather than tree records.
This is a product decision, not an unfinished mapping: revisit it only when a
concrete feature needs the wire metadata. The same applies to the LDS,
research, census, event-definition, duplicate-candidate, published-site,
group, tree-tag and GenoPro record families listed in
`@doru/gedcom-mapping`.

## GEDCOM round-trip is not an application requirement

`@doru/gedcom` models and serializes the GEDCOM wire format. Same-version
round-trips are required for the structures that package models, except for
the drops documented in `packages/gedcom/README.md` — for example
non-underscore top-level vendor extensions and generic extension records,
which neither target grammar can spell. Cross-version round-trips are lossy
by design. Dóru's `.doru` schema is a separate domain model. Import maps the
GEDCOM data the model represents, and export writes that model back; fields
outside the model are dropped and export synthesizes a fresh header. A
`.ged → .doru → .ged` cycle is therefore not required to be lossless.

Schema and UI decisions should stand on the app's own domain needs. Do not
justify a decision by GEDCOM round-trip fidelity alone: wire-format fidelity
belongs to the format package, not to the application.

## Addresses use the GEDCOM 7 ADDR payload

An address is the full formatted `ADDR` payload as one multiline text, plus the
optional `CITY`/`STAE`/`POST`/`CTRY` pieces for indexing and sorting. The
`ADR1`–`ADR3` structures are deprecated line copies: GEDCOM 7 says they should
not be added to new files, and keeping them beside the payload invites
contradictions. Dóru therefore does not store them and never writes them.

The parser still reads `ADR1`–`ADR3` for old files. When a file has a payload,
it wins; when it has only structured `ADR` lines, import folds them into the address
text. Address lines are not addressable rows: an address is a private field of its
owning repository or fact, stored in a separate table so the columns are not
duplicated across owners. It is not an attachment target. There is no migration
before 1.0.0: the project database changes freely.

A person has no address column. GEDCOM 7 carries a person's address as a `RESI`
attribute with `ADDR`, so Dóru imports a vendor direct `INDI.ADDR` as a
synthetic `RESI` fact. The synthetic fact has no date or place unless the
source supplies them; it is a normal fact that can be edited, sourced and
deleted like any other. Direct `FAM.ADDR` is not standard and is ignored.

## GEDCOM FAMC/FAMS vendor details

The vendor FAMC/FAMS link fields `_HUSB`, `_WIFE`, `MTYP`,
`_PRIMARY`, `_PREF` and `_PLINK` are also intentionally not stored. Corpus
counts showed them in only a handful of files (or not at all). The standard
`PEDI` is normalized into `parent1_relation`/`parent2_relation`; `STAT`,
`PEDI.PHRASE`, `STAT.PHRASE` and the link `PHRASE` fields are not stored.
`STAT=DISPROVEN` child links are not imported at all; the other status values
are ignored. Link notes are stored. `WILL.TEXT` is normalized into a note on
the `WILL` fact and is exported as `NOTE`, not as the vendor `TEXT` tag.

## Family link phrases and proof status are not stored

`FAM.HUSB/WIFE.PHRASE` and `FAM.CHIL.PHRASE` are GEDCOM 7.0-only link
annotations. They are dropped by the tree mapping (the format package still
parses and serializes them): the corpus had 54 `CHIL.PHRASE` lines in 28
files, all test fixtures, and 28/26 partner-phrase files, of which 26/24 were
copies of the `maximal70` fixture. Free-text nuance belongs in a link note.

`INDI.FAMC.STAT` and `STAT.PHRASE` are dropped too. `STAT=DISPROVEN` links
are not imported at all, because showing a disproven claim as a normal child
would be wrong; `CHALLENGED` and `PROVEN` are ignored. The corpus had 105
`STAT` lines in 30 files, 24 of them `DISPROVEN`. Dóru does not expose a
proof-status workflow: the child relation model is intentionally the
MFT-like per-parent pair described below.

## Family vendor attributes are not stored

The `family` row keeps only its identity and aggregate timestamps. It stores
none of the vendor union attributes: the Legacy preferred-family mark, the
GEDCOM-L `_TYPE same-sex` flag, the USM6 union kind, the Heredis/GenoPro union
status, and the FTW beginning/ending marriage statuses are dropped. The
GEDCOM-L `_STAT` marriage-status history is dropped as a table, together with
its dates, places, notes and citations. The GES2000 partner fields (`_NAM`,
`_ZVST`, `_NR`), the non-standard `FAMS` link date, and the child `_PREF` and
`_STAT` multiplicity are dropped too.

The corpus supported the cut: family `_STAT` appeared in 30 files, `_MSTAT`
in 16, `_MEND` in 5, `_UST` in 3, `_TYPE same-sex` in 1, and `_PREF` under
`FAM` in none; GES2000 partner fields and `FAMS.DATE` did not appear at all.
The format package still parses and serializes these structures; only the
tree mapping ignores them.

Partner and child order is derived, not stored. Partners sort by sex, birth
date, canonical name and person id; children by birth date (baptism as the
fallback), canonical name and id. A person's unions sort by the earliest
dated positive family event (a dated `MARR` first), then `created_at`, then
id; parent families use the relation rank (`birth`, `adopted`, `foster`,
`step`) first. This removes the manual reorder and the preferred slot, so the
order can change when the underlying names, dates or sexes change. The first
partner in the derived order is written as `HUSB`, the second as `WIFE`.

`_FREL`/`_MREL` remain the one deliberate vendor exception: they appear in
124 and 117 corpus files respectively and are the only stored relation
fields. Import normalizes their values together with `PEDI` into
`parent1_relation`/`parent2_relation`; a side with no data at all defaults to
`birth`, while `sealing`, `other` and unknown values are dropped. Export
writes the vendor tags in both GEDCOM versions. When the two relations agree,
the matching standard `PEDI` is also written; when they differ, the export
writes `PEDI OTHER` with a summary `PHRASE`.

The relation columns are positional: parent1 is partner slot 0 in the derived
order and parent2 is slot 1. They do not encode father/mother roles. The UI
chooses its wording from the sexes of the current partners: an opposite-sex
pair or a single M/F parent uses father/mother and husband/wife terms; same-sex
and unknown-sex families use partner names for the relation selects and
neutral partner wording. Adding a same-sex partner switches the wording back
to neutral without touching the stored relation slots.

## Event-level vendor fields are not stored

GEDCOM 7's `EVENT_DETAIL` carries `DATE`, `PLAC`, `ADDR`,
`PHON`/`EMAIL`/`FAX`/`WWW`, `AGNC`, `RELI`, `CAUS`, `RESN`, `SDATE`, `ASSO`,
`NOTE`, `SOUR`, `OBJE` and `UID`. It has no slot for the Family Historian
`_FLGS`/`_PRI`, RootsMagic/Legacy `_PPFX`/`_SENT`, Brother's Keeper `_EVN`,
Aldfaer `_LENGTH`/`_WEIGHT`, phpGedView `CEME`, Heredis `_FNA`, MFT7 `_COR` or
MyHeritage `_DESCRIPTION`, and the event-level `QUAY` is a non-standard
position: the standard `QUAY` is a `SOURCE_CITATION` substructure. A scan of
the 2,915-file corpus found zero fact-level `_FLGS`, `_PRI`, `_PPFX`, `_EVN`,
`_LENGTH` or `_WEIGHT`, one file with `CEME`, three with
`_COR`/`_DESCRIPTION`, four with `_FNA`, five with `_SENT` and six with the
event-level `QUAY`.

`@doru/gedcom` still parses and serializes all of them. `@doru/gedcom-mapping`
deliberately drops them, and `fact` stores the standard core except the
`SDATE` sorting hint (see "Sort dates are not stored").
`citation.quality` keeps the standard `SOURCE_CITATION` `QUAY`, and
`place.latitude`/`longitude` keep the standard `PLAC.MAP`.

## Facts use a closed GEDCOM 7 type list

A fact's `type` is one concrete GEDCOM 7 event or attribute tag, and nothing
else. The list lives in `@doru/domain` (`factTypes.ts`): 22 individual events,
10 family events (including the shared `CENS`), 12 individual attributes
(`IDNO` excluded) and 2 family attributes. `CENS`, `NCHI` and `RESI` are valid
on both owners, so the unique set is 43 tags. Person and family facts use
different lists; the fact editor selects from the list for the current owner.

The corpus supported the cut. It has all 46 GEDCOM 7 tags, with no
non-standard old `fact.tag` values, but the old free-text `TYPE` column was a
long tail: 1,552 distinct old `tag · TYPE` pairs, 687 of them used once,
974 used at most three times, 21 with stray leading/trailing spaces, 27
case/whitespace duplicate groups and 6 mojibake values. Generic `EVEN` held
54,200 facts and `FACT` 5,857; `IDNO` held 66. Most of that is vendor custom
data, not a vocabulary the application can present.

Therefore import drops generic `EVEN`/`FACT`, vendor-only facts and the free
text `TYPE` subtype of every standard tag (`MARR civil` becomes `MARR`,
`OCCU Degree` becomes `OCCU`). Tags that the parser already normalizes to a
concrete standard attribute (`_DEG` → `EDUC`, `_DCAUSE` → `DEAT.CAUS`) still
survive with the subtype dropped. The occurrence extension's synthetic `EVEN`
facts, the MagiKey census facts and every other vendor-only fact disappear.
Non-events use the global event list (`EVENT_FACT_TYPES`), not the
owner-specific positive list: a person-level `NO MARR` is kept as a person fact.
The `GenealogyService` write path rejects positive types outside the owner's list
and negations that are not global events.
`IDNO` is dropped because GEDCOM 7 requires a `TYPE` for it and the subtype is
no longer stored; `SSN` remains for social-security numbers.

The parser package is unchanged: `@doru/gedcom` still models `EVEN`, `FACT`,
`IDNO` and `TYPE` for callers that need the wire format. Only the tree
mapping, storage, export and UI are closed. This is a deliberate lossy
projection, not a round-trip guarantee. There are no migrations before 1.0.0:
a `.doru` file written by an older build is refused and must be re-imported.

## Events and facts are separate sections

The person and family cards render events and attributes as two separate
sections. The stored type list already draws the line (`factTypes.ts`): the
Events section lists GEDCOM event tags, while the Facts section lists the
attribute tags (`OCCU`, `EDUC`, `RELI`, `RESI`, …). The split is derived from
`isEventFactType`, not from the owner-specific positive list, so an imported
person-level `NO MARR` stays under Events even though `MARR` is a family
event. `RESI` remains a fact because GEDCOM 7 defines it as an individual
attribute. Both sections' add buttons open a menu of their allowed types;
choosing one creates the fact immediately and opens its auto-saving quick
editor for date and value/description. Every fact type is fixed after
creation: the card row shows only the type and attachment badges, both the
quick editor and the full tab display the type as a label, and a fact never
moves between sections. Place, address, related family, causes and attachments
live in the fact's own tab, which autosaves like the other entity tabs. The
Dead/Alive presets are gone.

## Ages, participants and family witnesses are not stored

GEDCOM 7 `AGE` and event-level `ASSO` structures are parsed by `@doru/gedcom`
but deliberately dropped by `@doru/gedcom-mapping`. The same applies to the
free-text witness/godparent tags (`_WITN`, `_GODP`, `_SHAR`, `_ASSO`) and to
the family-level `_WITN`/`_GODT` witnesses. There is no `fact_age`,
`fact_participant` or `family_witness` table.

The corpus supported the cut: `AGE` appeared in 137 of 2,915 files, but 87% of
the values came from one MyHeritage export where the age is usually derivable
from the birth date; event-level `ASSO` appeared 201 times in 40 files, almost
all parser fixtures, and family-level `_WITN`/`_GODT` did not appear at all.
Record-level `ASSO` had already been removed. The format package keeps full
parse/serialize support for callers that need these structures.

## An event family is a fact column, not a link table

GEDCOM 7 defines `FAMC` under `ADOP`, `BIRT` and `CHR` as 0:1. The corpus has
206 such links under stored events, never more than one per event (the larger
`SLGC` group is not imported because Dóru does not model LDS ordinances).
`fact_event_family` was therefore folded into `fact.event_family_id`,
`fact.adopted_by` and `fact.adoption_phrase`. The reference is
`ON DELETE SET NULL`, so deleting a family keeps the event; the repository
also clears the adoption marker explicitly, and undo restores the three
fields only when no concurrent retarget claimed the event family. Because the
relationship is scalar, a direct fact-editor save writes the draft's event
family even over a concurrent retarget; the person editor keeps an unchanged
field through its merge.

## GEDCOM identifiers are not stored

`@doru/gedcom` parses the standard identifier structures (`REFN`, `UID`,
`EXID`), the 5.5.1-only `AFN`/`RFN`/`RIN` fields and every vendor identity
field, but the tree mapping ignores all of them. Dóru has no identifier
table, no identifier attachment, and no identifier editor; export never
writes `UID`, `EXID`, `REFN`, `AFN`, `RFN`, `RIN` or `_GOV` tags. Record
`xref`s are not stored either: import keeps them only in transient maps for
resolving GEDCOM pointers, and export assigns fresh `@…@` identifiers. The
parser-level model and tests remain in the format package, which is
storage-free by design.

## GEDCOM person aliases are not stored

`@doru/gedcom` parses and serializes the record-level `ALIA` person link, but
the tree mapping ignores it: there is no alias table, no alias editor, and
export never writes `ALIA`. This is deliberate, not a migration gap — Dóru
does not model "same person as" links between person records. AKA names
(`NAME` `TYPE aka`) and record-level text-payload `ALIA` normalized to an AKA
name are unaffected: they remain ordinary names of the same person.

## Names are flat structured fields

A tree name is one top-level `person_name` row with flat fields for the GEDCOM
name parts: `name_prefix` (`NPFX`), `given_name` (the first `GIVN`),
`middle_name` (every further `GIVN`), `surname_prefix` (`SPFX`), `surname`
(`SURN`), `name_suffix` (`NSFX`) and `nickname` (`NICK`), plus the vendor
patronymic (`_PATN`/`_PATR`). The payload is not stored. The display payload
(`NPFX` + `GIVN` + middle `GIVN` + patronymic + `SPFX` + `SURN` + `NSFX`) is
rebuilt from the fields for the UI. The standard GEDCOM `NAME` payload keeps
`NPFX` + `GIVN` + middle `GIVN` + `SPFX` + `SURN` + `NSFX`, with slashes around
the surname; the patronymic is written as a separate `_PATN` child. The GEDCOM
payload is used only as an import fallback when the explicit pieces are absent
or incomplete. Explicit pieces win over a conflicting payload; there is no `full`
field and export never writes `_FULL`.

GEDCOM 7.0 allows a name piece to repeat, but describes the pieces as optional
auxiliary information and does not define how multiple parts differ from one
concatenated part. GEDCOM 5.5.1 allows at most one tag of each kind and
separates multiple values with commas. Dóru therefore stores one string per
kind: multiple pieces of one kind are joined with a space, the first `GIVN`
becomes `given_name`, and every later `GIVN` becomes `middle_name`. 5.5.1
comma-separated values split on import; commas in 7.0 stay literal.

This deliberately drops the 7.0 "preference for splitting" and the piece-level
attachment targets. A name is not an attachment target either: `NOTE`/`SNOTE`
and `SOUR` under `NAME` are dropped on import and never written on export.
There is no `name_piece` table or target type. The official maximal70 sample
normalizes its repeated `GIVN`/`SURN` parts into the same fields.

Import normalizes vendor carriers instead of storing them:

- `SECG`/`_SECG`/`MIDDLE`/`_MIDN` become `middle_name`.
- `_RUFNAME` (and the USM6 `UGNM`) is parsed by `@doru/gedcom` but not stored;
  export does not write `_RUFNAME`.
- `_PATN` and its second vendor spelling `_PATR` become `patronymic`; export
  always writes `_PATN`.
- `TITL` under `NAME` is parsed but not stored; `NPFX` is the standard
  title/prefix field.
- `_MARNM`/`_MARN` and `_AKA`/`_AKAN` become separate `person_name` rows of
  type `married` and `aka`. They stay separate even when they repeat fields of
  an existing name (for example `_MARNM Petrova` under `Anna /Petrova/`).
- `OTHER` + `PHRASE Religious` maps to `religious`, and `PHRASE Professional`
  maps to `professional`. Every other removed or unknown type — `Nickname`,
  `Name Variation`, `Adoptive`, `Double-barrelled`, `Family`, `Formal`,
  arbitrary custom labels — falls back to `aka`; the phrase is not stored, and
  there is no `type_phrase` column.

Export is standard for both versions: `SECG` is never written. The six
GEDCOM 7 enum values are written as their enum codes. `religious` has no enum
value: 5.5.1 writes its phrase as the user-defined `TYPE` value and 7.0 writes
`TYPE OTHER` + `PHRASE Religious`. There is no MFT-specific export profile.

The UI edits the structural fields directly (Name prefix, Given, Middle,
Patronymic, Surname prefix, Surname, Name suffix, Nickname). A new name's type
is chosen when it is added; existing name types are not edited in place. The
editor always shows an untyped default name: the draft adds an empty untyped
row when the person has none, and that row cannot be removed. Empty rows are
never stored. The agent tool payloads (`add_person`, `update_person` and
`add_relative`) take the same flat fields; `update_person` edits existing
names by id in `names` and adds separate typed names in `addNames`, so
small models cannot add an untyped duplicate to "fix" a name. This replaces
the former GEDCOM `pieces` payload as a deliberate pre-1.0 API break, with
no compatibility shim.

Name import ignores the vendor `_PRIM Y` mark: it is parsed by
`@doru/gedcom` but is neither stored nor written on export. Untyped names stay
untyped on import. Names are an unordered set with no stored order and no
primary flag: the canonical order is derived by `@doru/domain` (`sortNames`)
by type rank — `untyped > birth > maiden > married > immigrant > aka >
professional > religious` — then the case-folded payload, then the name id.
Unknown leftover types rank after `religious`, but `defaultName` still prefers
any name with a non-empty payload over an empty one: it returns the first name
in order with a display payload, or the canonically first name when every
payload is empty. Export writes the names in that canonical order with the
default name first. Several untyped names are ordered by payload like every
other tie.

GEDCOM name translations (`TRAN`), phonetic and romanized variants
(`FONE`/`ROMN`), the vendor name language (`_LANG`), the Hebrew-script
name (`_HEB`), the vendor name scalars `_SHON`, `_KB_NAME` and
`_USED`/`_PGVN`, and a `DATE`/`_DATE` under `NAME` are still parsed by
`@doru/gedcom` but dropped by `@doru/gedcom-mapping` on import; export never
writes them. Multiple top-level names (`NAME` rows) and `NAME.TYPE` are
supported; notes, sources and vendor media under `NAME` are parsed but dropped.

`SCHEMA_VERSION` is the only place that names the current schema version.
There are no migrations before 1.0.0: a `.doru` file written with any other
version is refused with a loud error and must be re-imported from GEDCOM. The
verbatim `NAME` payload is not preserved when it disagrees with the fields.

## GEDCOM task repositories, categories, localities, titles, and types

The GEDCOM-L `_TODO` `REPO` slot is parsed by `@doru/gedcom` but ignored on
import: repository is not a task target. A task whose only `_TODO.REPO` link
is dropped this way becomes free-standing and therefore exports as a top-level
`_TODO` record without a repository pointer. The `_CAT`, `_LOCL`, `_TTIL`,
`TYPE`, and `DATA` slots are also parsed but deliberately ignored on import
and not written on export.

Export does not write `_TODO.REPO`. Tasks linked to a person or family are
written under those records; tasks whose remaining targets have no GEDCOM
embedding slot (source, place, …) are omitted.

The `_TODO` `_CAT` category and `_LOCL` locality are dropped: they have no
shared vocabulary, no dictionary table, and no UI contract beyond free-text
fields. A task is classified by its targets, priority, and status instead.
The record-form `_TTIL` title and the GEDCOM-L `TYPE` task kind and `DATA`
solution text are dropped too: Dóru has one task text, no task-type taxonomy,
and no separate task-result field.

The `_TODO._UID` value is parsed by `@doru/gedcom` (it stays on
`TodoRecord.uids`) but is not imported into the tree and is never written on
export: Dóru stores no GEDCOM identifiers at all.

## Tasks are shared across targets

A task is one record with any number of `task_link` rows, not a copy per
target. Deleting a target removes only its link; the task survives as a
free-standing record (and remains visible in the global Tasks view). GEDCOM
cannot express this: `_TODO` is embedded in a record, so a multi-target task is
written under every person/family target on export and a round trip produces
separate tasks. Sources are valid targets (a task can be about checking or
acquiring one), but tasks linked only to targets without a GEDCOM embedding
slot (places, sources, …) are dropped on export.

## Attachment target policy

Every polymorphic link family has one explicit allowed-target set in
`packages/domain/src/targetPolicy.ts`. The service guards, import, operations,
every `canAdd` flag, and the attachment target pickers (`MediaTab`,
`SourceTab`, `TaskTab`) read those sets; there is no global runtime target
list. Entity tabs compose their attachment sections explicitly in JSX, so the
UI decides which sections to omit for an entity that cannot carry them, while
the policy remains the single authority on what the data layer accepts. The
dedicated relationship pickers on Place and Repository keep their own
entity-specific target lists.

| Family | Allowed targets |
|---|---|
| Note | Every target type except `media_link`. A note record is never a target. |
| Citation | Every target type except `source`, `repository`, `task`, `citation`, and `media_link`. |
| Media link | `person`, `family`, `fact`, `source`, `place`, and `task`. |
| Contact | `person`, `fact`, `repository`. |
| Task link | `person`, `family`, `fact`, `source`, `media`, and `place`. |

An address is not an attachment target: it is a private field of its owning
repository or fact and carries no notes, citations, media or tasks of its own.
GEDCOM `ADDR` notes are hoisted onto the owning record on import (like address
contacts); an address is not an attachment target and export writes no
attachments for it.

`name` is not a target type: a `person_name` row belongs to its person, and
GEDCOM `NOTE`/`SNOTE` and `SOUR` under `NAME` are dropped on import and never
written on export.

`family_partner` and `family_child` are not target types either: they are
family link rows, not standalone entities. GEDCOM 7 allows `NOTE`/`SNOTE` on
`INDI.FAMC`/`INDI.FAMS`, but notes on family links are dropped on import and
never written on export. The target policy rejects any attachment pointing at
a name, family link or address, and export writes none.

Consequences: a source has nothing to cite on a task (a task asserts nothing),
a name, a family link and an address carry no attachments, a task card keeps Notes and
Media only, a citation card keeps Notes only (media and tasks attach to the
source), a
repository card keeps only Notes and Contacts as attachment sections (its
address and related-sources picker remain; sources point at it through
`SOUR.REPO`), and a media link carries no attachments at all. Vendor `_SUBM`
links from GEDCOM records are dropped on import and are not offered by the UI.
`GenealogyService` rejects every
disallowed pair with one shared guard, so agents and IPC callers follow the
same matrix as the UI.

A note is a leaf annotation: it is owned by exactly one record and stores its
text, but no attachment may point at it, and a note row has no attachment
panel. GEDCOM shared notes are copied per target on import, so the database
never holds a note shared between records; export writes every note as an
inline `NOTE`. GEDCOM 7 allows `SOUR` inside both `NOTE` and `SNOTE`;
`@doru/gedcom` still parses it, but `@doru/gedcom-mapping` drops it on import
and never writes it on export. Vendor `_SUBM` links on notes are dropped the
same way.

## Notes store text only

A note's content is its text; it has no MIME type, language or translations.
The row also keeps `created_at` and `updated_at` epoch-millisecond instants for
provenance. GEDCOM `NOTE.LANG`/`SNOTE.LANG`, `NOTE.MIME`/`SNOTE.MIME` and
`NOTE.TRAN`/`SNOTE.TRAN` are parsed by `@doru/gedcom` but dropped by
`@doru/gedcom-mapping`: Dóru has one note text and no translation editor.
Citations attached to a note (`NOTE.SOUR` / `SNOTE.SOUR`) are standard
GEDCOM 7 but are dropped too: a note is a leaf annotation and is not a
citation target.

## Notes are copied per target

Shared notes complicate the UI — split-vs-shared edits, attach existing,
detach, delete everywhere — without a matching research need. A note is owned
by exactly one record and its section only adds, edits and deletes that text.
GEDCOM shared notes are copied to every referencing target on import; export
writes inline `NOTE` structures and never emits `SNOTE` records or pointers.
The note-link table and the split/attach/detach operations are gone.

## Contacts belong to their GEDCOM owner

`PHON`, `EMAIL`, `FAX` and `WWW` are not universal record fields. GEDCOM
5.5.x keeps them inside `ADDRESS_STRUCTURE`; 7.0 moves them to event details
and to the `REPO` record. A direct `INDI` contact is a vendor
extension, which Dóru keeps on a person. Dóru therefore accepts contact rows
only for `person`, `fact` and `repository`; every other target has
no import or export path, and a contact there would be dead data.

An address is a postal container, not a contact owner. The parser canonicalizes
5.5.x contacts into the address block, so the importer hoists them onto the
owning person, fact or repository; the 5.5.1 serializer merges them
back into the owner's address block when one exists. This keeps one row per
contact instead of duplicating it on both the address and its owner.

A person has no address row, so direct person contacts have no
`ADDRESS_STRUCTURE` to sit in on 5.5.1 export. They are written as the
existing vendor direct tags (`PHON`, `_EMAIL`, `_URL`, `WWW`) instead. GEDCOM
7 output keeps them at the person where the standard allows direct contact
tags. This is an accepted compromise: GEDCOM 7 fidelity takes priority over
placing every 5.5.1 person contact inside an address.

The website kind is `www` (the GEDCOM tag). `skype` and `jabber` are accepted
vendor handles: on every supported target they are stored and shown but have
no GEDCOM output path. The kind list is deliberately open, so unknown and
future spellings survive a round trip.

## Privacy restrictions are out of scope

Dóru deliberately has no `restriction` table and no Privacy section. GEDCOM
`RESN` and the vendor `_PRIV`/`_PRIVATE` flags are privacy annotations whose
semantics are too ambiguous to store without a designed product feature: the
standard itself warns that `PRIVACY` admits multiple interpretations, and none
of the values change what Dóru displays or exports. `@doru/gedcom` keeps
parsing and serializing the wire structures, but the tree database does not
store them, so an import/export round trip drops them until privacy is designed
deliberately.

## Death is a fact, not a person status

The person row has no vital flag and no per-person status column. Death is
evidence like any other claim: a positive `DEAT` fact means dead, a date-less
negated `DEAT` (`NO DEAT`) means living, and no date-less negation leaves the
summary unknown. A negated `DEAT` with a `DATE` period is a scoped claim — it
only says the person did not die during that period — so it does not make the
summary alive. The summary (`deathStatusOf`) prefers a positive assertion over
a negation and is derived on demand, never stored. Conflicting claims are
allowed evidence, not an error: the summary says dead when a positive exists,
and no warning, dialog or hard validation is shown.

GEDCOM import normalizes the person-level flags into that model. `ISDEAD Y`
ensures a positive `DEAT` exists and `ISDEAD N` a date-less negated one,
adding the claim when absent and never deleting existing facts. A dated
`NO DEAT` does not suppress the person-level flag: the date-less claim is
added beside it. The TNG `_LIVING` attribute (bare, `Y` or `YES`) becomes a
date-less negated `DEAT`; `_LIVING N` and descriptive values stay ordinary
facts. Details and dates on the marker are dropped by this normalization.
The corpus contradictions are deliberately accepted: a person with both
`DEAT` and `_LIVING Y` keeps both claims. The events section offers idempotent
Dead and Alive presets (the Alive preset matches only a date-less negation);
a date-less negated `DEAT` is shown as Alive, while a dated negation keeps
the generic "Did not happen" label next to its date. The person editor has
no separate birth or death fields: a person's `BIRT` and `DEAT` facts carry
the dates, places and sources, and saving the identity form (names, sex)
never creates, edits or removes a fact.

Export writes a bare positive `DEAT` with no value, date or place as `DEAT Y`
in both 7.0 and 5.5.1, so the assertion survives a round trip. A negated
`DEAT` goes through the normal `NO` path: 7.0 writes `NO DEAT`; 5.5.1 writes
the existing vendor negative `_NLIV` via the NO rule. In 5.5.1 the NO rule
keeps only the bare claim, so a `NO DEAT` carrying a date or notes is dropped.
Exact dates on a negated `DEAT` are not exportable — the non-event export only
carries a period date — and the date picker is intentionally not constrained,
because the fact editor remains a generic GEDCOM fact editor.

There is no migration before 1.0.0: the open guard compares the file's
`user_version` with the build's `SCHEMA_VERSION` and refuses any other
version. Re-import the GEDCOM source to rebuild an old project.

## Dates are forward-referenced values

A date is a value row in `date`, not a child row with a polymorphic owner.
Each owner row has one column per date slot (`fact.date_id`,
`source.publication_date_id`, …) pointing at the value with
`ON DELETE RESTRICT`. The column name is the role; there is no
`owner_type`/`role` vocabulary.

`date.kind` names the GEDCOM date production in one discriminator:
`exact`, `about`, `calculated`, `estimated`, `before`, `after`, `range`,
`period`, or `unknown`. `range` is `BET … AND …`; `period` is `FROM …`,
`TO …` or `FROM … TO …`. The import layer folds two-slot wire dates
(`_DATE2`, `_PERIOD`) into those values, and export splits them back where
the target format needs two slots. A two-slot fold without a year on one
side keeps only the exportable bound.

`date.month` is always the canonical GEDCOM month code for the calendar
(`JAN`…`DEC`, `VEND`…`FRUC`, `COMP`, `TSH`…`ELL`, or an extension code).
Numbers would be ambiguous: a Hebrew month shifts position in a leap year,
the French Republican calendar has a thirteenth pseudo-month, and extension
calendars name their months freely. The cost is a text column and a code
lookup in the editor; the benefit is that no calendar is second class.

Free-text date phrases are not stored. GEDCOM 7 `DATE.PHRASE`, the 5.5.1
`INT <date> (<phrase>)` form, plain parenthesized tails and dual years
(`1648/49`) are still parsed by `@doru/gedcom`, but import keeps only the
structured date and export writes no phrase. A date with no component and no
end bound is not stored at all, so the table carries no empty rows. A corpus
run over about 1.6 million structured dates found explicit phrases (excluding
dual years) in 0.10% of them, almost all in parser test fixtures; in real
files, dual years and a handful of malformed parenthesized tails were the only
phrase-like text.

A date has one calendar by design. GEDCOM 7.0 §6.3 attaches a calendar to
the date production that follows it, so the two bounds of a range or period
may name different calendars. Dóru deliberately stores one `date.calendar`
for the whole value. Import normalizes the bounds to it: an explicitly named
start wins, an omitted start yields to the other bound's non-Gregorian
calendar, and an explicit Gregorian start is kept during normalization so it
is not overwritten by a non-Gregorian end. Export writes the stored calendar
on both bounds. The cost is that a mixed-calendar range or period cannot
round-trip: the losing bound is reinterpreted in the stored calendar. The
editor edits one date with one calendar, and GEDCOM recommends writing the
calendar on every non-Gregorian bound, so the mixed form is not representable.

BCE and other epoch markers are not stored. A date with an epoch on either
bound is dropped whole on import; stripping the marker would turn a BCE year
into a CE year. `@doru/gedcom` still parses and serializes the epoch on the
wire format; the tree model simply does not represent it.

This gives the schema real foreign keys and makes a fact's dates visible on
the fact row. The trade-off is that SQLite cannot express "exactly one owner"
across twelve referencing tables. Repositories keep that invariant: a date
row is created for one owner and never shared, and a copied row gets a fresh
date id. `ON DELETE RESTRICT` turns a leaked share into a loud failure.

There are no date-delete triggers. Repositories delete the dates explicitly
after the owner row is gone, including for cascaded children (a deleted
person's names, facts and family links; a deleted source's events and
citations). The update path writes surviving slots first, updates the owner,
then releases the old ids; aggregate updates reserve every old date id for
the whole operation so a copy into another slot gets a fresh id. Tests assert
that no date rows are left orphaned.

## Date entry uses one form

Every date is entered through the same `DateEditor`: a text field, the
date-type select and an adaptive calendar-system control are always visible.
The control is a stacked-calendars icon button for Gregorian dates and a
compact code chip (`JUL`, `HEB`, `FR`) or the extension calendar's name for
every other calendar; both open a radio menu with the available calendars. The
form does not vary by screen — a date field is always editable, even when the
date is optional and empty.

The text field accepts structured numeric dates (a year, year-month, the
operating system's regional day/month/year order and ISO dates). Anything
else is rejected with an "Invalid date" hint and the field keeps its previous
value; natural-language date parsing and free-text dates are not part of the
editor.

All date input paths share one canonical date module in `@doru/domain`:
calendar-month tables, leap rules, component validation and `DateValue`
validation live there. The UI editor and the agent tool parser are syntax
front-ends over that module, and the GEDCOM mapping layer validates every
mapped value with it; `GenealogyService` validates the complete resulting record's date on
every create and update of a fact, source or media record; there are no
exceptions for unchanged values. A stored date uses year 1–9999, a
canonical month for its calendar and a valid day for that month, and an empty
value has no `component`/`end`. GEDCOM import keeps its wire parser lenient,
but the mapping layer drops a date that fails the shared validator while
keeping the undated fact, matching the BCE/empty-date policy.

The numeric order and separator come from the OS regional locale, not from
the reduced UI bundle language: month and weekday names stay in the UI
language, while an English UI in a day-first region still reads `12.05.1900`
as 12 May. The macOS `@rg` region override is folded into the region's main
language because `Intl` ignores the suffix on the raw tag.

Every date field uses the same `CalendarPopover`. The GEDCOM editor and the
task reminder share the trigger, month/year selects, Today action and close
behavior. The GEDCOM date clears from the calendar footer: the field is
textual, so an extra inline control would crowd the row. The task reminder
keeps its inline clear because the native date-and-time field has none.

A date has one calendar, as described in "Dates are forward-referenced
values". The start and end bounds of a range or period share it;
`date.calendar` is the only stored calendar. Import normalizes a calendar
named on one bound to the whole date (the start wins when both name one),
and export writes the escape on both bounds. Qualified Gregorian dates open
the calendar too; non-Gregorian dates stay text-only and are cleared by
editing the text.

If the record refreshes while a date field is focused, an untouched field
adopts the refreshed value without emitting a change. Text the user has
edited is committed against the refreshed value, so the edit wins for the
fields in the text while refreshed hidden fields survive.

A place is a separate `PlaceSection` link, not part of the date value. A fact
has at most one place, and every place mention is a link to a `place` row.
The section can create a place by name or attach an existing one. Agent tools
take the same place text on `add_fact`/`update_fact`, reuse an existing place
with that text or create it with the fact in one undo step. A fact draft
stages a new place and creates it together with the fact in one undo step;
deleting a place clears its fact links without a confirmation; undo restores
them.

## Places are five flat text fields

A place row has one full `place` string and four optional refinements:
`municipality`, `county`, `state`, and `country`. Import stores the complete
GEDCOM `PLAC` payload in `place` and leaves the structured fields empty; the
user may fill them afterwards. A shared place card is authoritative: when its
vendor `FORM` carries a fuller hierarchical spelling than the short `NAME`,
that text is preferred, and both spellings remain matchable by name. A `FORM`
with the same component count is our own label list, not a place text. Export
joins the non-empty fields in that order and writes a `FORM` only when at least
one structured field is filled. A place with only `place` exports its text
verbatim, including surrounding spaces, without a `FORM`. A structured field
containing a comma suppresses `FORM` as well: GEDCOM has no escaping for a
component and the labels could no longer match the comma-separated payload.

The structured fields are refinements of `place`, not a parsed split of it.
Import never fills them from the GEDCOM payload or `FORM`, and a user who fills
one while the same text remains in `place` will see it twice in `placeName` and
in the exported `PLAC`. This is intentional: there is no automatic split or
deduplication of overlapping text, and shortening `place` is the user's
explicit edit.

This deliberately drops GEDCOM-L place-name variants (`TRAN`/`FONE`/`ROMN`),
name dates, abbreviations and additions, `_LOC` parent links, and `_POST`
postal codes. The corpus shows that these extensions are nearly absent from
organic family trees and the simple fields cover the standard `PLAC`/`FORM`
shape. There are no `place_name`, `place_hierarchy` or `place_postal_code`
tables.

## Sort dates are not stored

GEDCOM 7 `EVENT_DETAIL.SDATE` (and the 5.5.1 vendor spelling `_SDATE`) is a
sorting hint, not evidence. A run over the local 2,920-file corpus found sort
dates in 40 of the 2,052 files with facts and in 4,445 of 867,367 fact rows;
4,394 of them (98.9%) came from 5.5.1 files, where `_SDATE` is the only source.
The 51 files that failed to import (cycles, duplicate links, stack depth and
SQLite parameter limits) make these counts a lower bound. The fact list already
has a full `DATE` ordering, and the hint was never edited in the UI. Dóru
therefore imports neither sorting hint and does not write them;
`@doru/gedcom` still parses and serializes both. A fact whose only date was the
hint remains as an undated fact and sorts last; fact lists sort by `DATE`
only. Removing the column is a schema change: files written by another schema
version are refused and must be re-imported, per the no-migrations policy.

## Time of day is not stored

The `date` table deliberately stores no time of day. GEDCOM 7.0 §2.5 `TIME`
is still parsed by `@doru/gedcom`, and `CHAN`/`CREA` clock times feed the
record `created_at`/`updated_at` instants; task reminders keep their instants
in `remind_at`. A `TIME` attached to a genealogical date is dropped on
import, and a `DATE` whose only content is a `TIME` is not stored at all. A
`.doru` file cannot represent an event time.

## Source coverage events are not stored

`SOUR.DATA.EVEN` (GEDCOM 5.5.1 and 7.0) lists the event types a source
covers, with an optional date period and place. Dóru does not model source
coverage: the `source_data_event` table was removed with the source and
citation simplification, and the parser's typed `DATA.EVEN` structures are
dropped on import. A source keeps its publication date (`PUBL.DATE`, the
Ancestry extension, the only source date the model stores), its text and
its repository links. The publication date is treated as a full GEDCOM
`DateValue`, like every other date: partial, qualified, ranged and
non-Gregorian values are imported and exported, even though the extension's
registry entry defines a `DateExact`. The 5.5.1 writer still drops the date
because its `PUBL` has no substructure slot. Re-adding coverage needs a
deliberate schema and UI decision, not just an import mapping.

## No bibliographic work entity

GEDCOM 7 has no `TITL` record. `TITL` is a text substructure of a source
(`SOUR.TITL`) and of a few other structures; a source title is not a shared,
addressable work. Ancestris and TMG write the bibliography as vendor `TITL`
records and point at them with `SOUR.TITL @T1@`, but that shape is not part
of the standard.

Dóru therefore stores no `title` table and no `source.title_id`. The source
title is `source.title`; the source author, publication and abbreviation are
the other bibliographic fields on the same row. On import a vendor `TITL`
pointer is resolved and flattened into the citing source (the source's own
values win; the vendor record only fills blanks). `SERS`, `NUMB` and TMG
`PUBR`/`DATE` are dropped. Export writes an ordinary `SOUR.TITL` text and
never emits `TITL` records. There are no migrations before 1.0.0: a file
written by another schema version is refused and re-imported.

The separate work entity was removed because it duplicated source fields,
created a second and inconsistent repository/call-number path
(`title.repository_id`/`title.call_number` next to the source repository),
and had no GEDCOM 7 representation. Re-adding it would be a deliberate Dóru
extension with its own UI, flattening rules and delete/undo semantics.

## One repository per source; call numbers are not stored

GEDCOM 7 allows several `SOUR.REPO` citations per source, each with its own
`CALN`/`MEDI` and `NOTE` children. Dóru deliberately follows the simpler
MacFamilyTree-style model instead: a source has at most one repository
through `source.repository_id`. Import keeps the first valid `SOUR.REPO`
(falling back to the vendor `TITL.REPO` when the source has none); export
writes that one repository and no `CALN`. Extra repositories, call numbers,
media types and link-level notes are dropped without increasing
`droppedStructures`.

This is an explicit product simplification, not a GEDCOM 7 limitation. The
corpus has 37 sources with more than one `SOUR.REPO` (38 extra links), 853
`CALN` values, 418 `CALN.MEDI` values and 80 `SOUR.REPO.NOTE`/`SNOTE`
structures, mostly in official fixtures and repeated sample files. None of
them are stored. Re-adding multi-repository holdings or call numbers needs
a deliberate schema, UI and import/export decision.

## Citation fields outside the simplified model

The `citation` table stores one source pointer, the polymorphic target, `PAGE`,
one `DATA.TEXT` extract, `QUAY` and the row timestamps. `QUAY` is stored as
the standard 0–3 integer; the non-standard GEDBAS level 4 and `_`-prefixed
extension values are parsed but dropped on import. Several standard GEDCOM 7
citation fields are parsed by `@doru/gedcom` but deliberately not stored:

- `DATA.DATE` — the date the source data was entered;
- `SOUR-EVEN` (`EVEN` plus `PHRASE` and `ROLE`) — the event that caused the
  source entry to be recorded;
- citation-level `MULTIMEDIA_LINK` (`OBJE`);
- `SOUR @VOID@` — a citation with no source record, where `PAGE` may describe
  the entire source;
- citations on notes (`NOTE.SOUR` / `SNOTE.SOUR`), because a note is a leaf
  annotation and is not a citation target.

These are standard fields, not vendor extensions. The simplification is a
domain decision: the tree model has no editor or storage for these concepts,
and they are omitted deliberately. Extra `DATA.TEXT` values are dropped as
well; only the first non-empty extract is stored. The 5.5.1 free-text
`SOUR` form (a source description instead of a pointer) is not stored either;
GEDCOM 7 removed that form. Re-adding any of these needs a deliberate schema,
UI and import/export decision, not just an import mapping.

## Task times are Unix instants

Task times are operational instants, not genealogical assertions. They are
stored as epoch-millisecond integers: `created_at`, `updated_at`, and
`remind_at`. They do not use the `date` table.

`created_at` is set once when the app creates a task, `updated_at` changes on
every task edit, and `remind_at` is the single user-chosen reminder instant.
Closing a task only changes its status; there is no separate completion
timestamp. Link changes do not count as edits. The UI uses a native
date-and-time input with the shared calendar popover, not the GEDCOM date
editor. Import maps a complete exact `_TODO.CHAN` to `updated_at`, raised to
`created_at` when earlier; when it is absent, `updated_at` follows
`created_at`. `created_at` uses a complete exact
task date, otherwise the import instant.

GEDCOM task dates are imported only when they are complete exact dates:
My Family Tree's encoded `DDMMYYYY` text in the record form, and exact GEDCOM
dates in the `_TODO` structure form. Date-only values become local midnight.
`_TODO.DATE` is the creation date and maps to `created_at`; `_RDATE`/`_TRDT`
map to `remind_at`, with `_TSDT` as a fallback. `_CDATE` is dropped together
with the completion timestamp. Partial, approximate, range, or otherwise
unparseable values are not used as task dates; the record timestamps follow
the fallback above.

## Record timestamps are aggregate-level

Addressable records (`person`, `family`, `source`, `media`, `place`,
`repository`, `address`, `note`, `task`, `citation`, `media_link` and
`contact`) keep Dóru-local epoch-millisecond `created_at`/`updated_at`
instants as `INTEGER NOT NULL` columns; the TypeScript record shapes require
both fields too. They are operational provenance, not genealogical dates.
`created_at` is set once; `updated_at` changes only when the aggregate's own
content changes. Core child rows, relationship link rows and `date` values
have no timestamps of their own.

Editing a person's names or facts moves the person's instant even when the
fact is saved through its own operation. Family partner/child links, media
files, place fields and the source text belong to their roots. Adding
a note, citation, media link, task link, or contact does not move
the host's instant, and neither does the reference cleanup performed when
another record is deleted. A citation edit moves only the citation's instant;
a media-link edit moves only that link's instant, not its siblings whose
primary flag was normalized. Undo restores the previous instants; redo restores
the edit's.

GEDCOM import fills these instants from the file when possible:
`CREA`/`_CREAT`/`_CREA`/`_CRE` for creation, `CHAN`/`_UPD` and the latest fact
`CHAN` for editing. Typed record fields win; the same tags left in generic
extensions are the second priority. Only complete exact dates are accepted;
partial, approximate, range, BCE and unparseable text are dropped. When
GEDCOM has no creation stamp, the earliest known change date is used as a
lower bound. With no usable stamp at all, both instants are the import
instant. The values stay Dóru-local: `CHAN.NOTE`, `CHAN._WT_USER`,
`CHAN.SOUR` and change history are ignored, and export does not synthesize
`CHAN` or `CREA`. The UI does not display these fields.

## No persistent change log

There is no `change_log` table. GEDCOM `CHAN`/`CREA` dates are read only to
fill a root's first/last instants; the change notes, users, citations and
history inside those blocks are dropped, and multiple changes are not stored.
Undo/redo is an in-memory op queue; the database does not persist who changed
what. This keeps the document model minimal and avoids duplicating GEDCOM's
weakly typed change stamps. Revisit only when the product needs a real audit or
history feature.

## No tags or global attachment lists

Tags are not part of the document model: there is no tag table, tag link,
UI section, IPC surface, or import/export mapping. `@doru/gedcom` still
parses `_TAG`, `_MTTAG` and similar vendor records, but the tree ignores
them on import and never writes them on export.

The Sources sidebar intentionally has no global Notes or Citations
registries either. Notes and citations are browsed from the record they
belong to, which keeps the sidebar focused on records with their own tabs.

## Sidebar list order

Sidebar lists are sorted at render time; no order is stored. Text ordering is
locale-aware and natural (`Intl.Collator` with numeric ordering), with empty
labels last and the record id compared as a raw string as the deterministic
tie-break. People sort by
the default name's fields in this order: surname, given name, patronymic,
middle name, surname prefix, name prefix, name suffix, nickname; an empty
field sorts after a filled one. Families sort by the same person keys for
their partners in derived slot order. Places, media, sources, repositories
and tasks sort by their visible title; tasks are not grouped by status.
Search result groups follow the same rules before their per-group cap, and
the people list sorts before its render cap.

## GEDCOM media

Dóru models one media card as exactly one file. A GEDCOM `OBJE` with several
`FILE` rows is split into one card per file on import; the record notes,
citations and links are duplicated onto every card. A link-level `CROP`
applies to the first image card of a split record; the other cards carry no
crop. Media attached to a GEDCOM submitter (`SUBM.OBJE`) and vendor submitter
links on media (`_SUBM` under `OBJE`) are ignored together with the rest of
the submitter metadata. The imported xref is not stored; every card
receives a fresh export identifier. GEDZIP bytes and reachable local `FILE`
paths are copied into the project's `media/` folder. Plain `http(s)`
URLs are downloaded silently with protocol, size, timeout and private-address
limits; a failed download keeps the URL in `media.path` and the UI shows a
silent generic placeholder. Export offers GEDCOM 7.0 (`.ged`, paths only) and
GEDZIP (`.gdz`, bundled local files); the choice lives in the Export tab, not
in a save-dialog filter.

The database stores only the media card itself: the title and the historical
`_DATE`. Other GEDCOM metadata (`_PLAC`, `_TYPE`, `_DSCR`, `_KEYS`, `MEDI`,
`_CTYP`, `_TEXT`) and the file's technical facts are not persisted: MIME type,
byte size and image dimensions are derived from the file in the main process,
and the parser's historical fields are dropped by `@doru/gedcom-mapping`. The
standard GEDCOM 7 fields `RESN`, `FILE.FORM`, `FORM.MEDI` and `MEDI.PHRASE`,
`FILE.TRAN` and its `FORM`, and `MultimediaLink.TITL` are deliberately not
stored either, and neither are the GEDCOM identifiers (`REFN`/`UID`/`EXID`).
`FORM` is synthesized from the file path on export; `TRAN` is ignored. EXIF
metadata is neither derived nor stored. A moved or replaced file therefore
reports fresh facts, and a missing file reports none instead of stale values.

Sources and notes attach to the media card (`media`), never to a link row.
An inline 5.5.1 `NOTE` or `SOUR` under the link is hoisted onto the media
record; a pointer-form link note or citation has no slot and is dropped, as
are the vendor `MultimediaLink.citations` (`SOUR` directly under a pointer
link). A media link stores only the crop, the primary flag and its own
creation/edit instants; the vendor `CROP._TYPE` is dropped too. It is not an
attachment target at all. The tree does not store the `_EXCL` exclusion flag. Every
target with media has exactly one primary link, so an excluded link is still
eligible for the primary fallback; if it is the only linked media, an excluded
photo may become the automatic tree-card portrait. This is accepted until
exclusion is modeled separately. The GEDCOM parser still reads the link-level
display fields (`CROP`, `_PRIM`, `_SCBK`, `_SSHOW`, `_THUM`, `_SEQ`, `_EXCL`,
`_CAPT`) so `@doru/gedcom` stays faithful, but the tree keeps only `crop` and
`primary`.

## Submitters are not stored

GEDCOM `SUBM` records, `HEAD.SUBM`, `INDI`/`FAM`.`SUBM`, `ANCI`/`DESI` and the
obsolete `SUBN` submission record are parsed by `@doru/gedcom`, but the tree
does not model them. The format package keeps full support for callers that
need it; the Dóru importer ignores these structures and the exporter writes
none of them. GEDCOM 7.0 makes `HEAD.SUBM` optional, so the output remains
valid.

The corpus showed that real exports almost always carry a single
document-level submitter, most often an archive's boilerplate name and URL;
per-record submitter links and `ANCI`/`DESI` research interests are
essentially absent outside test files. A separate registry, editor and link
table for that data was not justified. Submitter metadata is wire provenance,
not a research entity, and is dropped rather than half-preserved.

## API stability before 1.0.0

Our own APIs — including MCP tool names — may break freely until 1.0.0 is
released; no compatibility shims. MCP tool names follow `^[a-zA-Z0-9_-]+$`
with underscore separators (`query_persons`, `add_fact`, `add_relative`),
because strict OpenAI-compatible providers (DeepSeek, and others) reject dots
and colons in function names.

## Dóru AI (local assistant)

The offline assistant ("Dóru AI") ships a single curated model for now:
Qwen3.5-9B, Q4_K_M GGUF, Apache-2.0, thinking mode off. The choice is gated
by the eval suite in `scripts/` (`npx vitest run --config
scripts/eval-ai.vitest.config.ts`): on the agent toolset both 4B and 9B pass
at parity, and thinking mode wins no scenario while costing ~2.5x latency.
A larger model tier re-enters through the same gate later — it is a manifest
entry, not architecture. Minimum machine: 16 GB of RAM. The sidecar lifecycle
and the resumable, verified download live in the Node-only `@doru/llama`
package; the curated manifest and the product choice stay in `@doru/ai`.

The agent-facing contract — the shared `doruTools` definitions, the narrow
`AgentToolBackend` over `GenealogyService`, the MCP server and the system prompt —
lives in the Node-only `@doru/agent-tools` package. `@doru/ai` keeps the Vercel
AI SDK adapter (`doruToolSet`), providers and the agent loop. The MCP server
and the in-app toolset register from the same definitions, so names, schemas
and descriptions cannot drift; this package boundary is what keeps the AI SDK
out of the MCP-only path.

## GEDCOM vendor spellings

The standard writers keep unknown standard tags from being emitted where a
version has no slot for them. One deliberate vendor mapping is documented
here:

- `SOUR` children of `SEX` (the Family Tree Maker for Mac shape) are imported
  as citations of the person. The tree has no separate SEX-citation slot: `SEX`
  is a person column, not a fact row, and core export writes all person
  citations at record level. `@doru/gedcom` itself still keeps the vendor
  position: `IndividualRecord.sexCitations` is written under `SEX` in both
  versions when a SEX line can be emitted, and at record level otherwise.

## Rejected alternatives

- **Tauri instead of Electron** — a Rust shell would break the TypeScript-only
  rule and re-invent what Electron already does for a desktop workbench.
- **Media as BLOBs inside the `.doru` database** — photos and scans would
  stop being plain files; a `media/` folder next to the `.doru` file wins.
- **macOS package folders (UTI)** — Finder would hide the structure; an honest
  `.doru` file keeps everything visible and editable.
- **WAL mode for the `.doru` file** — sidecar files next to a "document" and a
  bigger live-sync corruption risk; `journal_mode=DELETE` wins.
- **better-sqlite3** — native-module rebuild pain; `node:sqlite` ships with
  Node ≥ 24.21 and Electron 44.
- **In-memory document as the source of truth** — two competing sources of
  truth; SQLite is authoritative and ops mutate it directly.
- **Full IDE-style platform with an extension host in v1** — scope;
  deferred to issue #2.
- **Monaco for the raw GEDCOM view** — heavy for a read-only view; a plain
  `<pre>` is enough until GEDCOM editing becomes a real feature.

## Distribution

### Stores-only distribution

Dóru is distributed exclusively through app stores and package managers —
Homebrew, Scoop, Flatpak. Releases contain only the artifacts those channels
consume: the macOS dmg, the portable Windows zips, the Linux AppImages. No
installers for direct download, no deb/rpm. Each channel is a publisher-level
repository with its own update automation; the operational details live in
[distribution.md](distribution.md).
