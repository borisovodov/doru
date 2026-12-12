# @doru/gedcom

The GEDCOM layer of [Dóru](https://github.com/borisovodov/doru): a strict
reader and writer for **GEDCOM 7.0** and **GEDCOM 5.5.1**, built around a
single TypeScript object model. Files declaring GEDCOM 5.5.5
(gedcom.org, 2019) parse under the 5.5.1 rules — the 5.5.5 vocabulary
is part of the 5.x grammar (see Parsing).

```ts
import { parseGedcom70, serializeGedcom551 } from '@doru/gedcom';

const result = parseGedcom70(bytes);       // → ParseResult<GedcomDataset>
if (result.ok) {
  const text = serializeGedcom551(result.value); // → ParseResult<string>
}
```

- One runtime dependency (`fflate`, pure TypeScript, MIT, ~8 kB) for the
  GEDZIP zip layer; no Electron or `@doru/*` imports — the package is
  testable and reusable in isolation.
- Strict by design: every violation of either specification is a typed
  error with a unique code and the source position of the offending line.
- Every exported type carries the specification references it is derived
  from (`GEDCOM 7.0 §…`, `GEDCOM 5.5.1 §2 (p.…)`).

## What this package does

The complete picture, at a glance:

- **One model for all versions.** GEDCOM 7.0 and 5.5.1 (plus the
  5.5.5 vocabulary, accepted on any 5.x import) parse into a single
  typed object model — no lowest-common-denominator, no per-version
  branches in the consumer. Every field's JSDoc cites the section of
  the specification it was derived from. The writers emit 5.5.1 and
  7.0 only.
- **Complete coverage.** Every record type, structure, and enum of
  the supported versions is modeled — including the 7.0-only
  machinery (shared notes, schema declarations, non-events, exact
  timestamps, external identifiers), the 5.5.1-only forms (the four
  calendars, `B.C.` epochs, dual years, `INT` dates, `@#…@` escapes),
  and the 5.5.5 additions (`SEX X`/`N`, the `BCE`/`BC` spellings,
  year-less birthday dates, the `JPEG`/`TIFF` media formats).
- **Strict in, strict out.** Every violation of either specification —
  unknown tags, misplaced substructures, invalid enums, malformed
  payloads — is a typed error carrying the source position of the
  offending line. Nothing is silently dropped or reinterpreted on the
  way in.
- **Real-world character sets.** 7.0 is decoded as UTF-8; 5.5.1 as
  ANSEL (the full Appendix C tables, NFC-normalized), ASCII, UTF-8,
  or UTF-16 — plus the out-of-spec Windows-1252, CP850, and Mac
  Roman written by real software. The model is post-decode Unicode;
  the exporters always write UTF-8.
- **Dates, for real.** Dates are parsed into structured values
  (calendars, periods, ranges, bounds, epochs) and converted onto the
  proleptic Gregorian timeline as JS `Date`s — for all four calendars
  (Gregorian, Julian, French Republican, Hebrew) — with
  `convertCalendar` for moving dates between calendars and exact
  bounds for partial precision (see Dates).
- **Serialization as a projection.** The writers translate the model
  into what the target version can express, with the rule for every
  construct documented in its JSDoc (see Serialization). The output is
  always a file the target specification itself permits: a construct
  the target version cannot spell is never written in a form its
  grammar does not define — it is dropped (with the rule recorded in
  the JSDoc of the affected field) or written in the vendor extension
  spelling where one exists. A vendor tag found in a standard position
  is normalized on input; a vendor's *standard* tag in a position the
  grammar does not define is typed on input and dropped or projected
  onto the standard slot on export. Some data may therefore be lost
  when serializing a model built from a richer version; that is by
  design (the specifications, not the model, are the narrowest point).
- **Vendor extensions with a policy.** Known vendor tags are typed on
  input and standardized on output; unknown `_`-tags are preserved
  verbatim, and the inventory of every recognized tag with its
  sources lives in `docs/vendor-extensions.md` (see Vendor
  extensions).
- **The extension standards are modeled in full.** The German
  GEDCOM-L / GEDCOM 5.5EL agreements (the de-facto standard of German
  genealogy software) are typed end to end — the `_LOC` place records
  with GOV ids, postal codes with validity dates, administrative
  identifiers, and the POLI|RELI|GEOG|CULT hierarchy, plus the
  person-side tags, same-sex unions, negatives, and cohabitation —
  and written back in both versions. The GEDCOM 5.5.5 vocabulary is
  accepted on any 5.x import as part of the 5.x grammar — the values
  (SEX X/N, BCE/BC) plus the abandoned 1999 5.5.5 draft's full-word
  tag spellings (INDIVIDUAL for INDI, BIRTH for BIRT, OCCUPATION for
  OCCU — the published 5.5.5 sample and the FamilySearch
  gedcom5-conversion test resources; see parsing/gedcom-555.ts); the
  5.5.5 container rules are not a target.
- **GEDZIP.** FamilySearch `.gdz` archives read and write on the same
  layer (see GEDZIP).
- **Errors are values.** `ParseResult<T>` end to end — no exceptions,
  no try/catch, fully typed error codes.

## Motivation

GEDCOM is how genealogical data enters and leaves Dóru, and the package
exists because that path has three requirements only an in-house layer
can meet:

1. **One shared model.** Every producer writes a slightly different
   dialect. The only way to keep the import and export mapping auditable
   is one object model — the specification, in TypeScript notation —
   shared by the parsers and the serializers, with every normalization
   decision recorded next to the affected field. A shared model is also
   what makes the mapping testable in isolation from the app.
2. **Both versions, one layer.** The real world mixes GEDCOM 7.0 and
   5.5.1 files, and `.gdz` archives are the standard container for 7.0.
   All of it is handled by one layer — two strict parsers and two strict
   serializers over the same model, GEDZIP read/write included — so the
   consumers carry no per-version code paths.
3. **Strictness.** The import path is the only gate between foreign
   files and the user's database. A tolerant parser that silently drops
   or mangles what it does not understand is the worst possible failure
   mode for a local-first app. Every deviation from the specifications
   is therefore a typed error, never a guess.

The package delivers all three: one ideal model, two strict parsers and
two strict serializers, and GEDZIP read/write on the same layer.

## Ideology and principles

These principles are load-bearing; change them deliberately, not
accidentally.

### 1. One model for all versions

There is exactly one object model, and it is the *union* of what both
supported specifications can express. Things that exist in only one
version (the 5.5.1 SUBN record, the 7.0 SNOTE record, RIN, UID, …) are
fields of the same model and are marked as such in their JSDoc. Parsers
produce it, serializers consume it. There are no per-version models and
no translation between models — normalization happens once, on import,
per the rules recorded in the JSDoc of each affected entity.

### 2. The model is the specification

Every exported type is a translation of a named concept of the
specifications, and every type documents where it comes from:

- `GEDCOM 7.0 §2.4` — chapter and section of FamilySearch GEDCOM 7.0;
- `GEDCOM 5.5.1 §2 (p.42)` — chapter and page of The GEDCOM Standard
  5.5.1 (chapter 2: record structures p.23, substructures p.31, primitive
  elements p.41).

This is a hard requirement: the type definitions are the living map from
spec to code. When in doubt about a rule, read the JSDoc first — it
contains both the rule and where it comes from.

### 3. Strict by default

A parser that guesses is a data-loss machine. This package never guesses:

- unknown standard tags in a context are errors, not ignorable noise;
- cardinality violations (`{0:1}` repeated, missing `{1:1}`) are errors;
- pointers must resolve to an existing cross-reference identifier;
- enum values must be members of their set;
- dates, times, ages, names and coordinates are validated against the
  grammars of the relevant version.

Errors are **fail-fast**: the first problem aborts the parse. Each error
carries a unique `code`, a human-readable `message`, and the source
position (line, column, byte offset). The codes are granular enough to
aggregate per problem class across a corpus of real files.

### 4. Errors are values

The public API never throws. Every operation returns a discriminated
result:

```ts
export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: GedcomError };
```

`GedcomError` has `code` (a literal union of ~40 codes grouped by layer:
`decoding.*`, `line.*`, `document.*`, `structure.*`, `date.*`, `enum.*`,
…), `message`, and an optional `position`.

### 5. Corpus-driven evolution

The strictness is a bet: the specifications describe the world, and real
files occasionally disagree. The planned response to such disagreement is
**to extend the model or the normalization rules — never to relax the
parser silently**. Findings from real files will arrive as explicit,
documented decisions (see Future work), not as tolerated quirks.

### 6. Hard typing where the spec allows it

- Discriminated unions for structures whose tag alone does not determine
  the type (`NOTE` vs `SNOTE` vs `NOTE`-pointer, family events, …).
- Enumeration sets are literal unions derived from `const` tables that
  record the specification's meaning of every value.
- Cardinality is mapped mechanically: `{0:1}` → optional field,
  `{1:1}` → required field, `{0:M}` → optional array, `{1:M}` → required
  array.
- Where the specs disagree, the model holds both spellings explicitly
  (e.g. the `relationship` slot for the 5.5.1 RELA spelling next to
  `role` for the 7.0 ROLE; the import types a free-text descriptor
  into the canonical `role` OTHER + PHRASE form, and the 5.5.1 writer
  spells it back as RELA)
  instead of a lossy common denominator.

### 7. Normalize on import, canonicalize on export

Version differences that do not change meaning are resolved on import
and recorded in the JSDoc of the affected entity. Examples: the 5.5.1
`INT` dates and dual years (`1648/49`) become a date plus a phrase; an
inline 5.5.1 `OBJE` is synthesized into a `MULTIMEDIA_RECORD`; an empty
5.5.1 `REPO` becomes the 7.0 void pointer; the declared 5.5.1 charset
selects the decoder and is discarded (the model is post-decode). The serializers emit the canonical form
of their version and reject constructs the version cannot express.

## Package layout

```
src/
  index.ts          public API re-exports
  primitives.ts     identifiers, data types, known calendars (both specs)
  enumerations.ts   enumeration sets with per-value meanings
  structures.ts     barrel over model/ (the genealogical structures)
  model/            the model split by specification section:
    extensions.ts   §1.5 extension structures
    document.ts     §3.2.1 header, gedcom, submission
    records.ts      §3.2.2 the ten record types
    guards.ts       type guards narrowing the GedcomRecord union
    common.ts       address, dates, identifiers, notes
    names-places.ts names, places, map coordinates
    sources-media.ts sources, citations, media links
    family-structures.ts / individual-structures.ts / lds.ts
    census-record.ts / place-record.ts / todo-record.ts /
    occurrence-record.ts / evidence-record.ts / …
                    the typed extension-record families
  gedzip.ts         GEDZIP read/write (7.0 chapter 4, via fflate)
  dates.ts          calendar arithmetic: DateFields/DateValue bounds,
                    JS Date conversion, convertCalendar
  places.ts         model-graph walks shared by the parser and the
                    serializers (collectPlaces)
  errors.ts         GedcomError, ParseResult, error codes
  detect.ts         unified entry point: container + version detection
  parsing/
    decode.ts       charsets: UTF-8/BOM, ANSEL (Appendix C, NFC), ASCII,
                    UTF-16, CP1252, CP850, Mac Roman, Latin-1
    lines.ts        strict container tokenizer and raw tree builder
    types.ts        payload parsers: dates, times, ages, lists, names, enums
    assemble.ts     public entry: parseGedcom70/parseGedcom551
    context.ts      Ctx, payload readers, children helpers
    document.ts / header.ts / substructures.ts / names-places.ts /
    sources-media.ts / events.ts / family-individual.ts / media.ts /
    sources.ts / submitters.ts / todo.ts / occurrence.ts /
    evidence.ts     per-group assemblers
  serialize/
    serialize.ts    public entry: serializeGedcom70/551 (+Bytes)
    writer.ts       line writing: escaping, CONT/CONC splitting
    format.ts       value spellings (dates, times, ages, names)
    tables.ts       cross-version projection and spelling tables
    prepare.ts      model-level 5.5.1 projection (NO rule, SOUR/SUBM)
    emitter/        structure emitters: values, document, records, events,
                    structures, names-places, census, evidence
tests/
  decode / lines / parse70 / parse551 / serialize / roundtrip
```

## Parsing

```ts
parseGedcom70(input: Uint8Array): ParseResult<GedcomDataset>
parseGedcom551(input: Uint8Array): ParseResult<GedcomDataset>
```

A unified entry point takes bare bytes and decides everything itself:

```ts
parse(bytes: Uint8Array): ParseResult<ParsedGedcom>
// ParsedGedcom =
//   | { kind: 'dataset'; version: '7.0' | '5.5.1'; dataset: GedcomDataset }
//   | { kind: 'gedzip'; archive: GedzipArchive }
```

Detection: bytes starting with the zip magic `PK` are a GEDZIP archive;
otherwise the encoding is sniffed: a strict full UTF-8 decode is tried
first (the 7.0 charset), and a failure falls back to the `CHAR` tag
declared in the ASCII-compatible header (ANSEL, ASCII, UTF-16, CP1252,
CP850, Mac Roman or Latin-1). Both pipelines share the one import
grammar (see below), so the reported version comes from the file's own
`GEDC.VERS` declaration, not from which decode path ran; a
5.5.1-declared file parses as 5.5.1 even when the bytes are UTF-8. A
7.0 file with invalid UTF-8 and no `CHAR` to fall back to reports its
`decoding.invalid-utf8` error.

Input is always bytes. Version handling:

- **One import grammar, two decode front-ends.** The parser accepts
  the grammar of both versions in any file — every tag, enum
  value, date form, age form and payload position of either version is
  accepted whatever the file declares (the import-grammar decision, see
  Known strict decisions). The declared version selects the lineage
  gate (below), the at-sign escaping convention and whether
  comma-separated name pieces split (5.5.1) or stay literal (7.0): GEDCOM
  7.0 §1.3 doubles only the *first* at sign of a line value, GEDCOM
  5.5.1 doubles every at sign, and the bytes are ambiguous without the
  declaration (the official `escapes.ged` test file exercises both
  readings) — so the escape rule is read from `GEDC.VERS` like the
  charset declaration. `parseGedcom70`/`parseGedcom551` keep their
  byte contracts (UTF-8 vs the `CHAR`-declared charset); the `parse`
  entry point sniffs the encoding as described above. The grammar
  behind all three is the same.
- **7.0** — UTF-8, optional BOM (a BOM at the start of any line is
  stripped). A line that is not valid UTF-8 is retried as CP1252 —
  the single-byte encoding such files actually hold when they
  declare UTF-8. The 7.0-only banned-character rule (the C1
  controls) is lifted: the 5.x rule (tab allowed, the
  other C0 controls and DEL banned) applies everywhere. The banned
  controls of a line *value* are sanitized rather than rejected: the
  vertical tab is a line break in the wild (the exporters write it
  where CONT belongs) and becomes the newline; the remaining
  controls are dropped and the line survives. A control character
  inside a cross-reference identifier stays an error — the
  identifier itself is broken.
- **5.5.1** — the character set is detected from the header `CHAR` tag
  (required). `ANSEL` uses the complete Appendix C tables; non-spacing
  characters are buffered and attached to their base character, and
  the result is NFC-normalized (`e` + combining acute → `é`). `ASCII`
  rejects bytes above 0x7F, `UNICODE` is UTF-16 (a missing BOM is
  sniffed from the byte pattern, and a dangling trailing byte of a
  truncated file is ignored). Beyond the
  spec's set, the de-facto charsets written by real software are
  accepted under their common spellings: `ANSI`/`CP1252`/
  `WINDOWS-1252`/`IBM WINDOWS` (Windows Western, with the five
  undefined CP1252 bytes decoding to the C1 controls of the same
  number), `IBM-PC`/`CP850`/`DOS`/`MS-DOS` (DOS Western),
  `MAC`/`MACINTOSH` (Mac Roman), and `LATIN1`/`ISO-8859-1`
  (Latin-1). A UTF-8-declared line that fails to decode is likewise
  retried as CP1252.
- **The 5.5.5 vocabulary** — files declaring `GEDC.VERS 5.5.5` parse
  under the same 5.5.1 rules, and the 5.5.5 additions are accepted in
  any 5.x file: `SEX X` (intersex) and `SEX N` (not recorded; 5.5.5
  §2 p.104), the `BCE`/`BC` epoch spellings on year-only dates (5.5.5
  §2 p.77), the year-less `day month` birthday form (Gregorian only;
  5.5.5 §2 p.83), the expanded 5.5.5 `MULTIMEDIA_FORMAT` set (5.5.5 §2
  p.94: `AAC`/`AVI`/`ePub`/`FLAC`/`MKV`/`mobi`/`MP3`/`PDF`/`PNG` plus
  the restored `JPEG`/`TIFF`, `OLE` removed — the union with the 5.5.1
  set is accepted, `OLE` included), and the structured `ADDR` without
  a line value (5.5.5 §2 p.104), and the Hebrew `AM` year prefix
  (5.5.5 §2 p.84 recommends that readers "should accept AM, as users
  may have entered this directly"; the prefix is dropped — it carries
  no information beyond the calendar escape).
  `GEDC.FORM.VERS` is accepted and discarded — the writers emit 5.5.1
  and 7.0, neither of which has the slot. The 5.5.5 container
  relaxations are not enforced, the constructs 5.5.5 removed still
  parse, and the HEAD.SUBM pointer is not required (5.5.5 deprecated
  it; see Known strict decisions).
- **The GEDCOM-L §8.2 AGE corrections.** The addendum's "Corrections
  to GEDCOM Files" list for the AGE tag is implemented on import:
  a plain number is an age in years (`65` → `65y`), spaces between
  numbers and units are deleted, three bare or hyphen-separated number
  groups get the units by position (`65 10 25` → `65y 10m 25d`), the
  German J/M/T letters, the spelled-out English/German unit words and
  the yr/mo/da abbreviations convert to ymd, weeks convert to days,
  the ABT/ABOUT/~ prefixes are deleted, negative months/days borrow
  from the preceding unit (30 days per month), and an AGE at level 1
  of an INDI record is interpreted as the age at death (subordinated
  to DEAT). The suggestions are corrections for faulty files, not new
  grammar: the corrected value is canonicalized and the strict order
  rule still applies.
- **Only the 5.5 lineage and 7.x are supported versions.** The parser
  reads the declared `GEDC.VERS` only as a lineage gate: 5.5
  (the 1996 original), 5.5.1, 5.5.5 and any 7.x parse; every other
  declared version — the pre-5.5 versions (3.0, 4.0, 5.0) and the
  superseded drafts (5.3, 5.4) — is rejected up front with
  `document.wrong-version` ("not a supported GEDCOM version") instead
  of failing mid-file with `structure.unknown-tag` errors. GEDCOM 6.0
  (the 2001–2002 XML beta draft, never adopted) and GEDCOM X
  (FamilySearch's successor standard family, with its own XML/JSON
  syntax and data model) are different formats, not text GEDCOM: they
  are deliberately out of scope, and no import of them is planned.
  **GEDCOM 7.1 is deliberately not supported before the 1.0 release**:
  7.1 files parse where they happen to fit the import grammar, but the
  constructs 7.1 added (e.g. the dataset title `HEAD.TITL`, exercised
  by the official `gedcom71` test corpus) are not modeled and fail as
  unknown tags; full 7.1 support is a post-1.0 decision (adding its
  tags is a handler-only change).

All versions share the container tokenizer, and its rules are the most
lenient of the supported versions per dimension: levels
with no leading zeros, single-space delimiters, cross-reference
identifiers (the 5.x character set), pointers, `@@` escaping (per the
declared convention, see above), `@#…@` escape sequences, `CONT`/`CONC`
continuation merging (both accepted everywhere), leading whitespace
trimmed, and the 5.x banned-character rule (the tab allowed, the other
C0 controls and DEL banned).

Decoding happens at parse time, and the model is **post-decode**: every
text field holds plain Unicode, never the source encoding. The declared
5.5.x charset (`CHAR`) is validated strictly, used only to select the
decoder, and then discarded — the model has no `characterSet` field.

What strictness rejects (each with its own error code):

| Group | Codes |
|---|---|
| Decoding | `decoding.invalid-utf8`, `invalid-utf16`, `bom`, `missing-charset`, `unknown-charset`, `invalid-ansel`, `invalid-cp1252` |
| Lines | `line.blank`, `leading-whitespace`, `bad-level`, `level-limit`, `level-skip`, `missing-delimiter`, `bad-tag`, `reserved-tag`, `bad-xref`, `xref-on-substructure`, `bad-pointer`, `unescaped-at`, `bad-escape`, `banned-char`, `too-long`, `continuation-*` |
| Document | `document.missing-header`, `missing-trailer`, `trailer-not-last`, `duplicate-xref`, `xref-not-found`, `missing-gedc`, `missing-gedc-vers`, `wrong-version` |
| Structures | `structure.unknown-tag`, `cardinality`, `missing-required`, `missing-payload`, `unexpected-payload`, `record-without-xref` |
| Payloads | `enum.invalid-value`, `date.*`, `time.invalid`, `age.invalid`, `list.invalid`, `name.invalid`, `latitude.invalid`, `longitude.invalid`, `tagdef.invalid`, `charset.invalid`, `uri.invalid` |

Extension tags (`_…`) are accepted anywhere and kept as opaque
`ExtensionStructure` nodes, per 7.0 §1.5 / 5.5.1 `NEW_TAG`. A
cross-reference identifier on such a structure is first-class: it
registers as a pointer target, survives in the model
(`ExtensionStructure.xref`) and is written back — at any level by the
5.5.1 writer (5.5.1 files in the wild carry substructure xrefs), and
only at record level by the 7.0 writer (GEDCOM 7.0 §1.3: "A substructure
or pseudo-structure must not have a cross-reference identifier").

## Serialization

```ts
serializeGedcom70(dataset: GedcomDataset): ParseResult<string>
serializeGedcom551(dataset: GedcomDataset): ParseResult<string>
serializeGedcom70Bytes(dataset: GedcomDataset): ParseResult<Uint8Array>
serializeGedcom551Bytes(dataset: GedcomDataset): ParseResult<Uint8Array>
```

The byte variants are the file-writing API: UTF-8, no BOM, CRLF line
endings; 5.5.1 output declares `1 CHAR UTF-8`. A lone (unpaired)
surrogate in the model text is reported as `serialize.invalid-text`
rather than silently replaced.

The writers emit the canonical form of their version:

- **7.0** — `GEDC.VERS 7.0`, uppercase enums, calendar keywords and the
  `BCE` epoch inside dates, `PHRASE` substructures (only where the 7.0
  grammar defines them), `CONT` for multiline payloads, leading `@`
  doubled, pointers verbatim.
- **5.5.1** — `CHAR`, `GEDC.FORM LINEAGE-LINKED`, `SOUR`/`SUBM`
  (defaulted when missing, see below),
  lowercase spelling where the spec uses it (`privacy`, `birth`, `maiden`,
  …), `@#D…@` calendar escapes and `B.C.`, the date phrase as the
  `INT <date> (<phrase>)` DATE_VALUE form (GEDCOM 5.5.1 §2 p.47; for
  the non-date forms as the NOTE alternative the spec itself
  describes on p.48), the ADDRESS_STRUCTURE contacts as siblings of
  ADDR, all `@` doubled (except pointers and escapes), `CONC` splitting
  at the 255-character line limit (split points never start with a
  space).

Serialization is a **projection, not a judge**: everything the target
version can express but stores elsewhere is translated, and everything it
cannot express is dropped silently. The exact rule for each construct is
documented in the JSDoc of the affected model field. The summary:

- **Translations** — `NOTE`↔`SNOTE` records and pointers; `RELA` ↔
  `ROLE OTHER` + `PHRASE` (and 7.0 roles ↔ free-text RELA descriptors);
  `FONE`/`ROMN` ↔ `TRAN` — only where the method names a known language
  (`kana`→`ja-Kana`, `hangul`→`ko-Hang`, `pinyin`→`zh-Latn`,
  `romaji`→`ja-Latn`, `wadegiles`→`zh-Latn-wadegile`), otherwise dropped;
  the 5.5.1 free-text SOUR citation becomes `SOUR @VOID@` + `PAGE`; the
  5.5.1 age keywords become numeric bounds (`CHILD`→`< 8y`,
  `INFANT`→`< 1y`, `STILLBORN`→`0y`) with the keyword kept in the
  PHRASE; contacts are relocated between the record/detail level (7.0)
  and the ADDRESS_STRUCTURE (5.5.1, as siblings of ADDR) — a BCP 47
  language tag maps onto the 5.5.1 `LANGUAGE_ID` table by its full
  form and then its primary subtag (`pt-BR` → Portuguese).
- **Silently dropped** — 7.0-only: `SCHMA`, `UID`/`EXID`, `CREA`,
  `SDATE`, weeks in ages, `SEX X`, `MEDI`/`PEDI OTHER`, the `INFANT`
  status, `MIME`/`LANG`/`TRAN` on notes, `CROP`/`TITL` under `OBJE`,
  `FAM.FACT`, event-level `ASSO`, the `Y` payload on 5.5.1 events that
  cannot carry it, and every `PHRASE` in a position the 5.5.1 grammar
  does not define (HUSB/WIFE/CHIL/ALIA links, PEDI/STAT children, the
  association phrase). 5.5.1-only: `SUBN`, `FILE`,
  `GEDC.FORM`, `RIN`/`RFN`/`AFN`, piece-level `NOTE`/`SOUR`.
  5.5.5-only: `SEX N` (both targets) and the year-less `day month`
  dates (both targets require a year; the whole DATE is dropped). A multimedia `FILE` whose format cannot be named in the
  fixed 5.5.1 set (including the 5.5.5-only formats such as
  `JPEG`/`TIFF`/`PDF`/`MP3`) is dropped
  entirely. A 5.5.5 structured `ADDR` (no line value) is written with a
  payload synthesized from the ADR1–CTRY parts. Event/detail contacts
  with no address block have no 5.5.1 slot: PHON/FAX are dropped,
  EMAIL/WWW are written as the Family Historian `_EMAIL`/`_WEB`
  spellings. The 5.5.1 INDI.RESI payload is dropped (the grammar has
  no payload slot).
- **The NO rule (7.0 → 5.5.1)** — every `NO` structure is dropped;
  records left empty by that are dropped too, and pointers to dropped
  records are removed, so the file never asserts what the researcher
  negated. Exceptions: a bare `NO MARR`/`NO DEAT` on an individual is
  written back as the Brother's Keeper negatives `_NMAR`/`_NLIV`, and
  a bare `NO MARR` on a family as the Ahnenblatt negative `_MARR N`.
- **Required 5.5.1 fields** — a missing `SOUR` becomes `DORU`; a
  missing `SUBM` reuses an existing SUBM record, or, failing that, a
  synthesized `@_SYNSUB…@ SUBM` named "Unknown". The input model is
  never mutated.

The only remaining error is `serialize.invalid-text` (unpaired
surrogates). The silent drops mean a cross-version round trip is lossy
by design; a UI integrating this package should tell the user before
writing a file with constructs the target version cannot hold.

## Dates

The model keeps dates as structured values (GEDCOM 7.0 §2.4); the
`dates` module does calendar arithmetic on them. Everything returns
UTC-midnight `Date`s, so calendar comparisons are never shifted by the
host time zone.

```ts
dateFieldsBounds(fields: DateFields): DateBounds | undefined
dateBounds(value: DateValue): DateBounds
toJsDate(value: DateValue): Date | undefined
toJsDateTime(fields: DateFields, time?: TimeValue): Date | undefined
convertCalendar(fields: DateFields, target: Calendar): DateFields | undefined
```

`DateBounds` is `{ earliest?, latest? }`: an exact day is a single
point, a month widens to the whole month, a year to the whole year;
`BET`/`AND` and `FROM`/`TO` combine the boundary spans, `BEF`/`AFT`
bound one side, and the empty date form is unbounded. `toJsDate`
returns the single day only when the value determines one;
`toJsDateTime` adds the optional TIME (with fraction) onto that day.

Every DATE structure also accepts the ISO-8601 timestamp spelling
`YYYY-MM-DD[T ]HH:MM[:SS[.fraction]][Z]`: the date becomes a plain
Gregorian date and the clock becomes TIME (with the `Z` flag for UTC).
Numeric UTC offsets are not modelled.

All four GEDCOM 7.0 §6.1 calendars are supported. The pivot is the
Julian day number: Gregorian and Julian via the standard civil
formulas (valid over the whole proleptic range, `B.C.` epochs
included), the Hebrew calendar via the fixed arithmetic rules
(Hillel II postponements; epoch 1 Tishri, year 1), and the French
Republican calendar as the historical An I–XIV (Paris equinox year
starts, leap years III/VII/XI). `convertCalendar` moves an exact day
between calendars, keeping the `BCE` epoch where the target calendar
permits it. Anything unrepresentable — extension calendars or epochs,
a Hebrew `ADR` month in a common year, a French year outside I–XIV —
is `undefined`, never a guess.

## Vendor extensions

Real files in the wild extend the standard with underscore tags
(`_UID`, `_SHAR`, `_PLAC`, …); GEDCOM 7 additionally has its own
mechanism (`SCHMA` declarations with URIs). The per-vendor catalog with
sources lives in [docs/vendor-extensions.md](docs/vendor-extensions.md).
The agreed policy:

- **One model, typed where it matters.** The multi-vendor core — `_UID`,
  `_SDATE`, `_SHAR`/`_ROLE`, `_PRIM`, `_FREL`/`_MREL` (under both
  FAM.CHIL and INDI.FAMC), `_APID` (under citations, event/attribute
  details and names), `_FSFTID`, the `_TODO` structures under INDI/FAM
  (plus the Legacy `_TODO` record), `_PREF` (all four positions),
  `_NONE`, `_DATE2` (the event end date), the FTW marriage statuses
  `_MSTAT`/`_MEND` under FAM, the RootsMagic report fields `_SUBQ`
  (under citations) and `_SENT`/`_PPFX` (under event details), the
  Legacy/PAF5 `_EVENT_DEFN` record (event tag, definition flags, the
  `_SEN1`–`_SEN8` sentences and the PAF5 sentence set), the
  FTM201x facts (`_CIRC`, `_FUN`, `_DEG`, `_EMPLOY`, `_DNA`,
  `_NAMS`, `_MILTID`), the place records `_PLAC`/`_LOC`/`_PLAC_DEFN`,
  the Family Historian tags from the FHUG "GEDCOM Extension List"
  (`_FLGS` record and fact flags, `_TYPE` under SOUR, `_QUAY`/`_FIELD`
  under citations, `_SHAN` witness names, `_USED` under NAME, `_ATTR`
  custom attributes, `_PEDI` under FAMC, the `_EMAIL`/`_WEB` contact
  spellings under facts and records), the AQ
  `_HUSB`/`_WIFE` child statuses and `_MASTER`, the MFT7 `_BKM`/`_STP`
  flags and `_QUAL` quality block, the Legacy `_TAG`/`_TAG2`–`_TAG4`
  report flags under SOUR, the further catalog facts (`_MILI`, `_HOL`,
  `_ELEC`, `_EYES`, `_LIVING`, `_PRIVATE` → RESN PRIVACY), the TMG
  `_DATE` under NAME and the PRO-GEN
  `_ALIA`, the RootsMagic `_WEBTAG`, the BKW `_ADPF`/`_ADPM`, the
  record-creation twins `_CREAT`/`_CREA`/`_CRE`, and the GenPlus `_AON`
  under PLAC — is typed model fields,
  with the full rules and the source links in the field JSDoc. The
  non-underscore vendor tags of the Legacy catalog are typed too —
  names, events/facts with a TYPE, notes, negatives, person links,
  identifiers, the LDS wrapper, the USM6 set (`SIGN`, `BTYP`, `AGED`,
  `MTYP`, `UTYP`, `SURE`, `POTM`, `SRCH`, `NOTRY`, `RINI`, `UGNM`,
  `NAME_`, `SECG`), the Aldfaer marriage kinds (`MARR_CIVIL`/`MARR_
  RELIGIOUS`/`MARR_PARTNERS`/`MARR_UNKNOWN` → `MARR` + TYPE), the
  phpGedView `COMM` (→ a NOTE) and the RootsMagic `WWW` (→ the `_URL`
  slot) — see "The legacy non-underscore tags are typed"
  below. Unknown `_` tags are preserved verbatim as generic
  extensions (`ExtensionStructure`/`ExtensionRecord`) and are never
  typed; under the full-leniency rule every other unknown tag —
  non-underscore vendor tags outside the catalogs, standard tags in
  vendor positions — is likewise preserved as a generic extension
  instead of failing. The extension tree and every structural walk
  over the model build iteratively: a hand-made file can nest
  thousands of levels (the vscode-gedcom "numbered list" fixture
  nests 9000), and the recursive walks would blow the JS stack.
- **Same behavior in both versions.** Known vendor tags are recognized
  on input in 5.5.1 and 7.0 alike. On output, a construct that has a
  standard equivalent is written in the standard spelling of the target
  version (`_UID` in 5.5.1 vs `UID` in 7.0, `_SDATE` vs `SDATE`,
  `_SHAR`/`_ROLE` vs `ASSO`/`ROLE`); a construct without one is written
  as the vendor tag in both versions (`_PRIM`, `_APID`, the `_PLAC`
  second place).
- **The German extension standards are typed too.** The GEDCOM-L /
  GEDCOM 5.5EL agreements (the de-facto standard of German
  genealogy software) are modeled: the `_LOC` record fields (`_GOV`,
  `_POST` with validity dates, `_AIDN`, `_DMGD`, place `TYPE` with
  `_GOVTYPE`, `_MAIDENHEAD`, name variants with their `ABBR {0:M}`
  abbreviations + `TYPE`, hierarchy links with
  `POLI|RELI|GEOG|CULT`, and the 5.5EL payload MAP entries with
  `TYPE DEGREE|MAIDENHEAD`), `_GOV`/`_POST`/`_MAIDENHEAD`/`_AON` under
  event
  places, `_RUFNAME` (call name, agreement Ruf.B2) and the 5.5EL
  repeated-`GIVN` + `TYPE RUF` splitting under NAME, and `_GODP`/`_WITN`
  (godparents/witnesses, free text) under events and at the INDI/FAM
  record level, the AGES! `_WTN` birth-witness pointer (→ `ASSO` +
  `ROLE WITN`), the Swiss Bürgerort tags `_BUERGERORT`/`_HEIM` (→
  `FACT` + TYPE "Bürgerort", the PLAC P8 import form), the FAM `_STAT`
  statuses with the F7 substructures, the TODO E1 `_TODO` structure,
  the N5 `_SCHEMA` block with `_DEFN` leaves, plus the `_TYPE
  same-sex` union marker on FAM (the HUSB/WIFE tags then carry the
  two partners without gender semantics), the negatives `_MARR N`/
  `_NMR Y` (a bare FAM `NO MARR`; 5.5.1 writes it back as `_MARR N`),
  the childless marker `_NONE`/`_NONE Y` (→ the standard `NCHI 0`),
  `_LIV` (cohabitation → FAM `EVEN` + TYPE), and the `_ASSO @xref@` +
  `RELA` participant links (event-level ones in the canonical
  `_SHAR`/`_ROLE` form, the FAM-level one as `_ASSO`). The vendor tags
  and the `_LOC` records are written back in both versions (see the
  place-records bullet above).
- **The typed single-vendor tags cover the documented catalogs.** On
  top of the sets above, the model types the documented tags of
  GES2000 (`_REL` child status, `_NCHI` birth order,
  `_NOTH`/`_LEBENSORT` home places, `_SURN` clan name, `_GODT`
  godparents/witnesses, the FAM.HUSB/WIFE `_NAM`/`_ZVST`/`_NR`
  marriage details and the Legacy `_MARRNAME` partner name),
  Ahnenblatt (`_INET` search block, `_ALTPATH`, the HEAD
  `_HOME`/`_NAVI`/`_NAVM` start person, GEDitCOM's `_HME`), GDO
  (`_ALIA` duplicate records, `_IMPF` import-file references, `_SUBM`
  submitter pointers on every record and citation), PC-AHNEN (`_URKU`
  evidence flag), GenPlus (`_JAG` volume year, `_KTIT` short title),
  MFT7 (`_COR` place coordinates), Family Tree Builder (`_PLACE` place
  records) and TMG (exhibits under NAME, the `_PRIM`
  primary-co-participant flag); the Reunion `AUTH` and `ANCE` tags
  are accepted generically. Every field's JSDoc carries its source and
  export rule.
- **The registered GEDCOM 7.0 extensions are typed.** Everything in
  the official FamilySearch registry (the GEDCOM-registries repository)
  is valid input: the Ancestry publication details under `SOUR.PUBL`
  (`DATE`/`PLAC`), with the date read and written as a full `DateValue`
  rather than the registry's stricter `DateExact` (real files write
  partial and qualified publication dates), the MagiKey `_CENR` census
  record (the shared census
  with its `INDI` entries, `FATH`/`MOTH` details, `_SCHD`, `_MSTAT`, the
  `_AGER` age range and the `NCHI` count under the census `SEX.AGE`)
  and its `_CENR @xref@` links under
  event/attribute details and names (the pointer must resolve to a
  census record), the community `_DATE` under
  `REPO` and the relocated `_SOUR` citation (typed as
  `PageStructure.citations` under `PAGE` and
  `SourceRecord.relocatedCitations` under a SOUR record, written back
  under the line it belongs to; the registry marks it prerelease). Each field
  cites its registry YAML; the export rules are documented per field
  (the full inventory is docs/vendor-extensions.md chapter 4).
- **The Family Tree Maker 5.3 schema block is typed.** The GEDCOM 5.3
  `SCHEMA` declaration block (dropped in 5.4, still written by FTM in
  5.5.1 files; the `_SCHEMA` spelling normalizes to it) is `Header.schema53`
  — context chains with their LABL/DEFN/ISA leaves, kept as opaque
  metadata (it declares vendor tags; it holds no genealogical data).
  Written back as `SCHEMA` in 5.5.1; dropped on 7.0 (its SCHMA needs
  URIs, which the block lacks). Source: the GEDCOM 5.3 draft
  (`USER_TAG_SCHEMA`) and Tamura Jones "GEDCOM Tags".
- **The legacy non-underscore tags are typed.** The 131 non-underscore
  vendor tags of the Legacy catalog ("Tags Not Specified in GEDCOM
  5.5": Generations, Reunion, FTM 5 DOS, TMG, Family Origins, …) are
  accepted in any file and typed where the catalogs document a
  meaning: `AKA`/`NAMR` → names, `BLESS` → the standard `BLES` event,
  `RESIR`/`NMAR` → the standard `RESI`/`NMR` attributes, the
  non-underscore twins of the typed `_` facts (`CIRC`, `MILT`/`MILF`,
  `MISN`, `EXCO`, `DEGR`, `NAMS`, `EYES`, `HAIR`, `HEIG`, `WEIG`, the
  notes `HIST`/`INFO`/`DESC`/`DESR`/`REMA`/`COMML`, WinFamily's private
  note `NOTP` → `NOTE` + `_PRIV Y`) → the same
  normalization, ~60 further facts (`ARVL`, `CEME`, `CITN`, `CRIM`,
  `DPRT`, `DWEL`, `EDTR`, `EMAL`, `FAX`, `FOST`, `HOBB`, `HONO`,
  `HOSP`, `LVG`, `MILA`, `MILD`, `MOVE`, `PASL`, `PURC`, `RACE`,
  `REBA`, `STIL`, `VOL`, the LDS status facts, …) → `EVEN`/`FACT` +
  `TYPE` with the payload kept, `UMAR` → a bare `NO MARR`, the person
  links (`FATH`, `MOTH`, `SON`, `DAU`, `SIBL`, `WIFE`, `PART`, `FRND`,
  `CLER`, …) → `ASSO` + `RELA`, `URL` → `IndividualRecord.url`,
  `FILN`/`HISTID`/`NUMB` → `REFN`, the FTM5 `LDS` wrapper → ordinances,
  and `CLAW`/`SEPA`/`FEMA`/`MALE` at FAM level. Export is standard-first
  in both versions. The GenWiki "GEDCOM/_Nutzerdef-Tag" table of
  non-underscore deviations adds the tags of Der Stammbaum ≤ V6 (USM6)
  and Mac Family Tree 7/8 plus the RootsMagic `FSFTID` spelling, which
  types into `familySearchId` like `_FSFTID`. The USM6 tags with a
  documented position and value set are typed: `SIGN` under INDI,
  `BTYP` under BIRT, `AGED` under BURI (into the standard `AGE`),
  `MTYP` under INDI.FAMC, `UTYP` under FAM, `SURE` under NCHI,
  `POTM`/`SRCH`/`NOTRY` under event details, `RINI` under citations,
  and `UGNM`/`NAME_`/`SECG` under NAME (both spellings are recognized
  on input in any file; on 5.5.1 export the
  underscore write-back spellings `_SIGN`/`_BTYP`/`_MTYP`/`_UTYP`/
  `_SURE`/`_POTM`/`_SRCH`/`_NOTRY`/`_RINI`/`_NAME_`/`_SECG` are
  written — 5.5.1 requires user-defined tags to begin with an
  underscore — and the tags are dropped on 7.0 export). The
  tags with no typed rule — the "???" tail (`DETS`, `NAMM`,
  `PRTY`, …), the conflicting `MSTAT`, `LABL`/`SCHEMA` outside their
  schema contexts, and the remaining USM6/MFT tags (`DEED`, `MISE`,
  `MRCI`, `MRRE`, `PRIV`, `RECT`, the `FPRF`/`MPRF` settings blocks,
  …) — stay generic extensions, dropped on export in both versions
  (5.5.1 reserves the underscore prefix for user-defined tags and 7.0
  accepts only extTags); each tag's reason is recorded in
  docs/vendor-extensions.md chapter 8. The whole list is accepted in
  any file; under the full-leniency rule tags outside it are likewise
  accepted as generic extensions.
  The full per-tag inventory with sources is
  docs/vendor-extensions.md chapter 8 and `parsing/vendor-tags.ts`.
- **The one standard-first exception.** `_FREL`/`_MREL` are per-parent
  while the standard `PEDI` is per-link. Both versions write the vendor
  tags back; on 7.0 export an agreeing pair is additionally projected onto
  `INDI.FAMC.PEDI` (natural → BIRTH, adopted → ADOPTED, foster → FOSTER,
  sealing → SEALING). A disagreeing pair stays only in the vendor tags.
  The vendor `PEDI` under `FAM.CHIL` (see `FamilyChildLink.pedigrees`) is
  likewise projected onto the child's `INDI.FAMC.PEDI` in both versions
  and never written in the non-standard CHIL position.
- **Place records are read-side entities.** `_PLAC`/`_LOC`/
  `_PLAC_DEFN` cards are parsed into `PlaceRecord` entities and linked
  to events (`PlaceStructure.location`) from explicit `_LOC` pointers
  or by name matching; cards without an xref get a synthesized one on
  their first link. On 7.0 export every card is written back as a
  `_LOC` extension record with its full contents (GEDCOM 7.0 §1.5
  allows extension records) and the referencing places keep their
  `_LOC` pointer — nothing is flattened or dropped. The 5.5.1
  serializer projects instead: each card's map and notes are merged
  into every referencing `PLAC` that lacks its own copy (citations and
  media have no standard slot under `PLAC` and are dropped), and the
  cards and links are not written — the card structure flattens on a
  5.5.1 round trip (documented in the `PlaceRecord` JSDoc);
  event-level place data is never lost. The exception there is the
  German GEDCOM-L dialect: a card carrying the GEDCOM-L fields (GOV
  id, postal codes, administrative ids, place types, hierarchy links,
  …) is written back as a `_LOC` record in 5.5.1 too and its
  referencing places keep the pointer.

## GEDZIP (7.0 chapter 4)

```ts
parseGedzip(bytes: Uint8Array): ParseResult<GedzipArchive>
serializeGedzip(archive: GedzipArchive): ParseResult<Uint8Array>
```

`parseGedzip` unzips the archive, parses the `gedcom.ged` entry as a
GEDCOM 7.0 data stream, and surfaces every other entry as a media file
(zip directory markers are skipped). `serializeGedzip` writes the
dataset as a 7.0 UTF-8 stream plus one entry per media file.

- Zip entry names equal the `FILE` payload strings verbatim (no
  percent-decoding in either direction); names are case-sensitive UTF-8.
- External URLs (`ftp`/`http`/`https`/`file`) simply have no entry.
- Strictness: a missing `gedcom.ged` entry is `gedzip.missing-dataset`,
  malformed zip data is `gedzip.invalid-archive`, duplicate entry names
  (and a media name colliding with `gedcom.ged`) are
  `gedzip.duplicate-entry`. Reserved names (`MANIFEST.MF`, `META-INF/`)
  pass through untouched, per the specification's "recommended not to
  use".

## Testing

The test suite covers every error code, every structure family of both
versions, the 5.5.1 normalizations, and the serialization spellings.
Round-trip tests parse → serialize → parse representative documents of
both versions and require deep model equality plus idempotent output.

The official FamilySearch GEDCOM 7.0 test files — the complete
`gedcom70` corpus (age, date, escapes, extension-record, extensions,
filename-1, lang, long-url, the maximal70 set, minimal70, notes-1,
obje-1, remarriage1/2, same-sex-marriage, voidptr, warnings70, xref,
plus the maximal70/minimal70 GEDZIP archives) from
https://gedcom.io/testfiles/gedcom70/ — are committed under
`tests/fixtures/gedcom70/` (the Apache-2.0 terms and the FamilySearch
NOTICE are reproduced in `tests/fixtures/gedcom70/NOTICE.md`) and run
as regression tests: every `.ged` file must parse and round-trip
through the 7.0 serializer model-stably and idempotently, and the
`.gdz` archives must parse as GEDZIP
(`tests/familysearch-corpus.test.ts`; the deep per-construct
assertions over `extensions.ged` and `extension-record.ged` live in
`tests/familysearch-testfiles.test.ts`).

Coverage is measured across the whole workspace by `npm run test:coverage`
at the repo root and enforced in CI by the thresholds in
`vitest.config.ts` (lines/statements/functions/branches, each set just
below the achieved coverage).

```sh
npm test -w @doru/gedcom   # vitest
npm run typecheck -w @doru/gedcom
npm run test:coverage      # repo root: the whole-workspace coverage gate
```

## Known strict decisions

Deliberate places where the strict parser is stricter than a tolerant one
would be, or where the model takes a documented position:

- **One import grammar for every version.** The parser accepts the
  grammar of both versions in any file: every tag, enum value, date
  form, age form, payload position and vendor spelling of either
  version is recognized whatever the file declares — 7.0 files with
  5.5.1 content (and vice versa) import instead of failing. The
  declared `GEDC.VERS` selects the lineage gate, the at-sign escape
  convention and the name-piece comma rule (5.5.1 splits
  `GIVN Maria, Elisabeth` into two pieces, 7.0 keeps the comma literal);
  the two pipeline entry points differ only in their byte contract
  (UTF-8 vs the `CHAR`-declared charset).
  The rule is "the most lenient rule per dimension" — the 5.x
  banned-character rule, the 5.x container rules, the optional
  TYPE/ROLE/RELA, the Y assertion on every event, the 5.x cardinality
  limits lifted, the 5.x `FORM` payload as free text. Where the two
  grammars disagree semantically rather than by omission, the
  semantically sound rule wins even when it is the stricter one: the
  BCE epoch is rejected outside the Gregorian and Julian calendars
  (the 7.0 rule; the 5.5.1 parser silently accepted it). The
  normalization is canonical too:
  identical bytes parse into the identical model whatever the
  declaration says, apart from the stored version string and the
  version-specific name-piece comma split (the invariant test
  `tests/version-invariant.test.ts` pins this) — the
  contacts always relocate into the address block, the free-text role
  descriptors type into the OTHER role + phrase, and the value sets
  (SEX, PEDI, LDS statuses, dates, ages) are the same in every file.
- **Lenient container tolerances.** Real files violate the container
  rules constantly, and each tolerance below drops or synthesizes
  less than failing the whole document would:
  - A line whose required payload is absent (a bare `1 NAME`, `1
    SUBN`, `1 OCCU`, a pointer where text is expected, …) is skipped
    silently, together with its substructures.
  - A header without `HEAD` (or a GEDC without `VERS`) is completed
    with an empty header / `GEDC 5.5.1` — the values the version gate
    and the escape rule already assume for such files. A missing or
    misplaced TRLR is tolerated.
  - A SUBM/REPO record without a NAME gets the empty name; a NOTE
    record without a payload gets the empty text.
  - `FORM` under FILE, `MIME`/`LANG` under NOTE.TRAN, `TYPE` under
    FONE/ROMN, `LANG` under TRAN, `DATE` under STAT, `FORM` under
    HEAD.PLAC and `URL` under `_WEBTAG` are optional; OBJE records
    and inline OBJE links without FILE parse; a bare FILE line (no
    file name — the Ancestry media-record shape, FORM/TITL only)
    parses with the empty path.
  - Leading zeroes in level numbers (`01 GEDC`) parse as the number;
    a missing space after the level or xref (`1GEDC`, `0 @I1@INDI`)
    parses too (the tag starts right after the digits/identifier); a
    level jump attaches the line to the nearest enclosing level.
  - The HEAD may appear anywhere in the record stream (a NOTE
    preamble or straight records first); a duplicate HEAD block
    mid-stream is skipped. Any dotted GEDCOM version is accepted
    (the 5.x drafts 5.3/5.4/5.50/5.01, the pre-5.x versions 1.0/3.0/
    4.0/4.18 — the full leniency keeps their unknown tags generic —
    and the `GEDCOM 5.5` prefix and `5.5.1n` typo spellings); the
    value survives verbatim in the model.
  - The first occurrence wins: duplicate cross-reference identifiers
    (later records keep their identifier but references resolve to the
    first) and repeated `{0:1}` fields (the later line is dropped).
  - A value that starts with a single `@` but is not a valid pointer
    is text; a pointer with a trailing C-style comment (`2 FAMC @4@
    /* … */`) parses as the pointer and drops the comment; a dangling
    pointer link is dropped silently — the target record is not in
    the document, and the link carries nothing without it, so it is
    neither imported nor recorded as an error; the Geni.com
    bare-identifier dialect (`0 I1234 INDI`, `1 FAMC F123`, bare
    numeric ids like `1 CHIL 0517745826`) is normalized to the
    standard spellings.
  - A document with content but without a single level-0 line is not
    GEDCOM at all (REXX scripts, ASCII-art design documents, VHDL
    sources and HTML pages under `.ged`/`.gdz` names in the corpus):
    it fails once with `document.not-gedcom` instead of a per-line
    `line.bad-level` cascade. An unleveled line *inside* a GEDCOM
    file merges into the payload of the NOTE/TEXT line it directly
    follows (a newline continuation — human-edited files drop the
    CONT prefixes: the Sopranos and ancestry-quirks fixtures, the
    MyHeritage Hebrew bios under citation TEXT); a numbered-list
    marker (`1. Jaume I`) is free text too — no valid GEDCOM line
    starts with digits and a dot; the merge runs across blank lines
    (the FamilySearch LifeSketch paragraphs of the sandi-gedcom
    matic trees) and takes digit-leading lines too unless they
    tokenize as a real line — an upper-case GEDCOM-shaped tag at a
    plausible level (the escyb3 our-family-tree transcripts lose
    the CONT prefix on `1 jaar en 3 mnd`, `28-05-1857`). Any other
    anchor (a name, a pointer line, the file start, TRLR) keeps the
    `line.bad-level`/`line.bad-tag` error — those lines have no
    principled home. A full-line `#` comment outside a note run is
    dropped (the markdown banners of the hand-written extension
    examples); a comment-only payload on a no-payload line and a
    `#` comment after a pointer value drop like the `//` comments.
    A line glued to its own substructure by a lost line break
    (`1 CHAN 2 DATE 28 DEC 2019`, the Geni exports) resplits when
    the payload is exactly the well-formed line one level deeper,
    and a continuation whose payload is a complete line at its own
    level unwraps into that line (`2 CONT 2 SOUR @S453@`, the FTM
    Mac exports) unless the merge target is a NOTE/TEXT prose
    slot. A CONC/CONT line merges into its parent's
    payload even after the parent's other substructures (the order
    rule is serialization pedantry), and a wrong-level continuation
    (`1 NOTE …` + `1 CONT …`) continues the preceding text-bearing
    line. A value that is a line comment (`0 @F1@ FAM // comment`)
    is dropped — it annotates the line, not the data. An xref on a
    substructure line with no value (`1 @I2@ HUSB`) relocates into
    the value slot, where the tag expects it. A CONC/CONT indented
    one level too deep merges into the deepest text-bearing
    NOTE/TEXT line on the stack. Non-ASCII xref characters are
    accepted in records and in pointer values (`1 WIFE @Мария@`),
    pointer values tolerate leading blanks (`1 WIFE  @I5@`), extra
    spaces between the level and the xref parse (`0    @1A@ INDI`),
    a whitespace-only payload parses as the bare tag, an empty `@@`
    identifier leaves the record without an xref, and an
    unterminated xref is closed at the next blank. A
    leading weekday name and a trailing parenthesized phrase are
    dropped from a date, and a plain date in the period slot is the
    single-date period.
  - A line whose required payload is absent — or a pointer in a text
    slot (`1 TITL @R5@`) — is retried with the value coerced to text:
    the line is kept with an empty payload (or the pointer string)
    and its substructures survive; pointer slots with no value are
    dropped. The repair is a resolution, not an error — nothing is
    recorded when it succeeds. A text payload in the ALIA pointer
    slot (`1 ALIA /Becky/`) is kept as a NAME with the AKA type; a
    pointer with a trailing `//` comment (`1 WIFE @I9@ // …`) parses
    as the pointer like the `/* … */` form; a comma-separated pointer
    list in the GenoPro containers (`1 OCCUPATIONS @a@, @b@`) is
    split and every pointer resolves; a pointer with a trailing blank
    or a bare US escape artifact (`1 FAMC @F2@ `, `1 SUBM @<US20>I1@`)
    parses as the trimmed token. An unknown medium value (`TYPE
    image`, `TYPE story`, `MEDI Article`) becomes OTHER with the
    phrase; the sex accepts the long spellings Male/Female/MALE/FEMALE
    and the MyFamily spelling OTHER (as X); the citations under the
    SEX line (the unwrapped FTM Mac ones) type into the sex-fact
    citation slot — written back under SEX when a SEX line can be
    emitted, otherwise at record level — and any other SEX children
    survive as record extensions;
    the quality accepts the non-standard `4`.
  - Value leniencies: a non-`Y` text payload on an event line is kept
    verbatim (and a stray value on a no-payload line is dropped, the
    line parses without it); a text payload on a SOUR/REPO record line
    becomes the title/name; extra spaces before the tag and tag-less
    lines are skipped; dates accept full month names, the
    ABT./ABOUT/CIRCA/CA prefixes, ISO dates, bare year ranges, decades,
    `Unknown`/`Inconnu`/`n/a`, month-only and month-first spellings,
    ordinal days, the slashed numeric spellings (`04/12/2023`
    day-first like the dashed ones, `2023/12/04` ISO), the
    `de`/`of` connectives and impossible days kept
    verbatim (an unparseable date becomes a phrase); times accept
    `UTC`/`GMT±n` suffixes and bare hours; malformed names keep the
    whole text as the given name; enums are trimmed (with `none` RESN
    filtered before validation — `RESN NONE, LOCKED` keeps LOCKED —
    descriptive PEDI kept as OTHER + phrase, YES/NO flags; the 5.5.1
    LDS statuses CLEARED/QUALIFIED kept verbatim; the GEDKeeper
    numeric direction marker `_LON 1` defaults like an absent
    direction, and `_CONF_FLAG 1`/`0` spells the Y/N flag);
    coordinates accept bare decimals and DMS; ages accept ranges and
    stray-letter numbers; GEDZIP archives without `gedcom.ged` use the
    first `.ged` entry, and the tolerant parse reads an archive
    whose dataset carries errors (the geditcom TestGED.zip bundles
    the TGC torture files); a NOTE.TRAN without MIME/LANG keeps the
    translation text alone, and the ISO-8601 timestamp form of the
    exact date (`2 DATE 2022-08-24T12:26:24.532Z`) parses the date
    and the time. An ANSEL-declared document whose lines mostly
    fail the ANSEL set decodes as windows-1251 (the Agelong Tree
    export dialect), and an ASCII-declared document whose high-byte
    lines systematically fail decodes as windows-1252 (the gramps
    Latin-1 import tests); a file with only a few stray bytes keeps
    its decoding errors.
- **The tolerant parse.** `parseTolerant` records every *unresolved*
  problem of a document and keeps parsing: one error entry per
  offending line, structure or record (capped at 10,000 per document
  so a cascade does not drown the report), and the best-effort dataset
  is returned alongside the list. Repairs the rules above define a
  resolution for (the bare-line retry that succeeds, the stray-value
  drop, the comment-stripped pointers, the comma-split pointer lists,
  the text alias) are applied silently — an error entry means the
  line was dropped or the value rejected with no recovery. The strict
  `parse` entry stays fail-fast on the first error. The corpus runner
  drives `parseTolerant`, so each file reports its complete error set,
  not just the first one.
- **Full leniency for unknown tags.** A tag the typed grammar has no
  slot for — an underscore extension tag, a catalogued non-underscore
  vendor tag, a standard tag in a position the standard does not
  define, or a completely unknown spelling — parses as a generic
  `ExtensionStructure`/`ExtensionRecord`, preserved verbatim, and is
  dropped on export like every generic extension. `structure.unknown-tag`
  survives only for the SUBN-after-header ordering rule and the
  internal call-contract guards. The trade-off is deliberate: real
  files scatter standard tags across vendor positions (84% of the
  corpus' unknown-tag failures were standard tags in the wrong
  context), and the closed vendor catalogs still select the *typed*
  rules — but a misspelled standard tag now imports as a generic
  extension instead of surfacing as an error.
- **The at-sign escape convention is read from the declaration.**
  GEDCOM 7.0 §1.3 doubles only the *first* at sign of a line value
  (interior `@@` is two literal at signs — the official FamilySearch
  `escapes.ged` test file exercises this), while GEDCOM 5.5.1 doubles
  every at sign. The bytes are ambiguous without the declaration, so
  the convention is read from `GEDC.VERS` — like the charset
  declaration, it is a self-description of the document, not a
  grammar selection.
- 5.5.1 permits arbitrary user-supplied values in `DATA.EVEN` /
  `SOUR.EVEN` ("classified in the category of other", GEDCOM 5.5.1 §2
  p.48–49). The model keeps them apart from the enum values in the
  `userDefined` fields (see `SourceDataEvent.userDefined` /
  `SourceCitationEvent.userDefined`): 5.5.1 writes them back verbatim
  after the enums, while 7.0 — which permits only extTag extension
  values — drops them (an EVEN carrying only the user-defined value is
  dropped entirely). The user-defined value is accepted in any file.
- The GEDCOM-L hierarchy link `TYPE` is validated strictly to
  `POLI|RELI|GEOG|CULT` (`enum.invalid-value` for anything else); the
  group's agreement defines no other relationship kinds.
- The FAM `_TYPE` is validated strictly to the value `same-sex`
  (`enum.invalid-value` for anything else) — the only value the
  German convention defines; GEDCOM 7.0 has no same-sex slot (its
  §1.5.3 sketches a `_PARTNER` extension).
- The FAM negatives are validated strictly: `_MARR` accepts only `N`
  and `_NMR` only `Y` (both normalize into a bare FAM `NO MARR`), and
  the childless marker `_NONE` accepts only an absent value (Legacy)
  or `Y` (Ahnenblatt) — both normalize into the standard `NCHI 0`.
- Integers are bounded by what a JavaScript `number` can hold exactly: a
  year, age, or count beyond `Number.MAX_SAFE_INTEGER` is rejected
  (`date.bad-year` / `integer.out-of-range`) rather than silently
  rounded on the round trip. The specification allows unbounded
  integers, but files with sixteen-digit years do not exist.
- Hebrew month lengths are validated as 1–30 (the specification states a
  month-specific maximum without giving the calendar algorithm); the
  calendar arithmetic itself — including the real Hebrew month lengths
  and leap rules — lives in the `dates` module. Gregorian and Julian
  days are validated precisely, including the different leap-year
  rules.
- The 5.5.1 `LANGUAGE_ID` table is preserved verbatim (including the
  spec's own typos, e.g. `Mandrin`) as `LANGUAGE_IDS_551`; it is not
  one-to-one with BCP 47 (Catalan/Catalan_Spn), so the mapping lives in
  the serializer, not the type.
- ANSEL input is NFC-normalized on decode (see Parsing). The ANSEL
  table is the complete GEDCOM 5.5.1 Appendix C set (including the
  prime/double-prime, hook-O/U, degree, script-l, phonograph-copyright
  and musical-sharp spacings and every non-spacing mark); bytes outside
  the table are `decoding.invalid-ansel` errors.
- Blank lines are ignored anywhere in a transmission, not only before
  the first line (the 5.x letter). Real files carry them mid-document
  (a quarter of the corpus files otherwise fail), a blank line cannot
  disturb the hierarchy or the continuation merge, and every major
  reader skips them.
- 5.5.1 `CHAR` declarations are accepted beyond the spec's set: the
  out-of-spec CP1252, CP850, Mac Roman and Latin-1 charsets (and their
  de-facto spellings such as `ANSI`, `IBM-PC`, `MS-DOS`, `IBM
  WINDOWS`, `LATIN1`, `ISO-8859-1`) decode rather than fail, because
  real software writes them; anything else is a
  `decoding.unknown-charset` error (see Parsing).
- A line of a UTF-8 document that is not valid UTF-8 is retried as
  CP1252 — the single-byte encoding such files actually hold when
  they declare UTF-8 (real 5.5.1 and 7.0 exports carry 8-bit text;
  the fallback never overrides a different declared `CHAR` charset,
  and the sniffing entry point still reports `decoding.invalid-utf8`
  when no charset declaration allows a fallback).
- The five undefined CP1252 bytes (0x81, 0x8D, 0x8F, 0x90, 0x9D)
  decode to the C1 controls of the same number (the Windows/Python
  `cp1252` behavior) instead of failing the line.
- A UTF-8 byte-order mark is stripped at the start of any line, not
  only the first (concatenated exports carry one mid-file); a UTF-16
  document without a byte-order mark is decoded by the byte pattern of
  its stream (files in the wild cut the BOM off), and one with a
  dangling trailing byte (odd length, truncated on export) decodes
  without it.
- The 5.5.1 `FILE.FORM` medium is accepted under both spellings the
  specification itself uses: `TYPE` (the MULTIMEDIA_RECORD grammar,
  p.26) and `MEDI` (the inline MULTIMEDIA_LINK grammar, p.37). Both
  name the same `SOURCE_MEDIA_TYPE` set and normalize into the model's
  MEDI slot; a FORM carrying both is a cardinality error. The
  serializers write `TYPE`.
- GEDCOM 5.5.5 is not a separate dialect: files declaring it parse
  under the 5.5.1 rules, and its vocabulary (`SEX X`/`N`, `BCE`/`BC`,
  the year-less dates, the 17-format `MULTIMEDIA_FORMAT` set) is
  accepted in **any** 5.x file — a deliberate leniency over the 5.5.1
  spec, so that no import fails or loses data on these constructs (the
  writers still project them away: see Serialization). The 5.5.5
  container relaxations are not enforced, and the constructs 5.5.5
  removed still parse. The HEAD.SUBM pointer is not enforced on input
  either (5.5.5 deprecated it); the 5.5.1 serializer still synthesizes
  a SUBM. `GEDC.FORM.VERS` is tolerated but not stored.
- The French Republican calendar imposes no day-of-month limit at
  parse time: the 7.0 specification lists the French months (§6.1)
  without stating their lengths, and the official FamilySearch test
  file `date.ged` exercises `23 COMP` — days validate against the
  uniform 30-day grid (Gregorian/Julian/Hebrew days are validated
  precisely, see the calendar-arithmetic note above).
- The lineage gate reads only the declared version: the 5.5 lineage
  (5.5, 5.5.1, 5.5.5) and any 7.x parse; pre-5.5 declarations (3.0,
  4.0, 5.0) and the superseded drafts (5.3, 5.4) are rejected up
  front with `document.wrong-version` rather than parsed leniently:
  their grammars differ, and a mid-file unknown-tag error would be
  misleading. **GEDCOM 7.1 is not supported before the 1.0 release**
  — its files parse only where they fit the import grammar, its added
  constructs (e.g. `HEAD.TITL`) fail as unknown tags, and the writer
  emits 7.0. GEDCOM 6.0 (the XML beta draft) and GEDCOM X are
  different formats, not text GEDCOM, and are out of scope.
- The horizontal tab is accepted in line values, although GEDCOM
  5.5.1 §1 disallows every control character: GEDCOM 5.5.5 legalized
  the tab in user text ("Tab is Legal" — most applications already
  wrote tabs despite 5.5.1). The other C0 controls and DEL remain
  `line.banned-char` errors (see `checkBanned` in parsing/lines.ts).
- The serializers are projections, not judges: constructs the target
  version cannot express are dropped silently, with the rule for each
  construct documented in the JSDoc of the affected model field (see
  Serialization).
- Real-world vendor extensions (underscore tags, GEDCOM 7 SCHMA URIs)
  are catalogued with their sources in
  [docs/vendor-extensions.md](docs/vendor-extensions.md). The
  multi-vendor core (`_UID`, `_SDATE`, `_SHAR`/`_ROLE`, `_PRIM`,
  `_FREL`/`_MREL`, `_APID`, the place records) and the non-underscore
  tags of the Legacy catalog (chapter 8) are typed in the model and
  handled by the unified policy in the "Vendor extensions" section
  above; the catalog remains the checklist for the corpus-validation
  work.
- Extension records are lenient where the standard grammar ends:
  standard tags the typed grammar of a vendor extension record does not
  know (`SUBM`/`DATE` under `_LOC`, per the FamilySearch test files)
  are preserved as generic extensions instead of `structure.unknown-tag`,
  a `_LOC` record without its `NAME` child parses as a generic extension
  record, and the nested children of generic extension records keep
  their standard tags (they are extension-defined substructures, GEDCOM
  7.0 §1.5). The decision on why such records are preserved verbatim
  rather than typed — the three anchors that do license typing, and the
  rejected speculative alternative — is recorded in
  docs/vendor-extensions.md, chapter 4. A SCHMA-declared extension tag
  whose URI is a `g7:`
  structure-type URI is a documented alias of that standard structure
  and parses as it — standard-first (`_USER → g7:record-SUBM` becomes a
  submitter record, `_CREATOR → g7:SUBM` types into the submitters
  slot, `_PHRASE → g7:PHRASE` into the phrase slot; the write-back uses
  the standard spelling, and the dangling SCHMA declaration is
  harmless). Tags with non-`g7:` URIs, payload-type URIs (`g7:enum-…`,
  `g7:cal-…`, `g7:month-…`), or no slot to land in stay generic — their
  meaning is the extension's own, and typing them would fabricate
  semantics. The same resolution validates a documented extension
  calendar or month against the abbreviated standard calendar or month
  while keeping its extension spelling.

