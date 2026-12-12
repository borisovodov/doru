# `@doru/gedcom-mapping`

The Node-only bridge between the GEDCOM wire model and Dóru's tree model.
This is the single place where the two meet: the package maps a
`GedcomDataset` into the SQLite-backed tree and builds a GEDCOM dataset back
from a repository.

The wire format itself is owned by `@doru/gedcom`; the tree storage is owned
by `@doru/store`. Neither package knows about the other, and this package does
not parse or serialize files.

## Input

- a `GedcomDataset` from `@doru/gedcom`, plus optional prepared media paths
  and `GedcomImportOptions`;
- a `TreeRepository` from `@doru/store`;
- domain records and helpers from `@doru/domain`.

## Output

- `importGedcomDataset(dataset, repo, mediaPaths?, options?)` — writes the
  dataset into the repository and returns `GedcomImportResult` counters;
- `buildGedcomDataset(repo)` — projects the repository into a
  `GedcomDataset`;
- `GedcomImportOptions`, `GedcomImportResult` and `ADOPTION_PHRASE_TAG`
  (the extension tag that carries an adoption phrase without an adopting
  parent).

The mapping is intentionally lossy: fields the tree model does not represent
are dropped. Whole dropped record families are counted in
`GedcomImportResult.droppedStructures`; individual facts that are not a
concrete GEDCOM 7 event/attribute tag are counted in `droppedFacts`.

Facts are limited to the closed list in `@doru/domain` (`factTypes.ts`).
Generic `EVEN`/`FACT` facts, vendor-only facts, `IDNO` and every free-text
`TYPE` subtype are dropped on import and never written on export; the format
package still parses and serializes them for callers that need the wire
model.

## Boundaries

- Node-only through `@doru/store`, but free of Electron, React and DOM APIs;
- imports only `@doru/gedcom`, `@doru/domain` and `@doru/store`;
- never imports `@doru/core`;
- no GEDCOM parsing, serialization or archive handling — those stay in
  `@doru/gedcom`;
- no media bytes: the host prepares project-relative paths and passes them
  to the importer.

`@doru/gedcom` remains independent: it imports no other workspace package,
and the dependency points from this package to the format package, never the
other way around.

## Non-goals

- wire-level fidelity and file I/O — `@doru/gedcom`;
- the SQLite schema, repositories and ops — `@doru/store`;
- the service facade, product rules and undo/redo — `@doru/core`;
- UI flows, dialogs and media downloads — the desktop main process.
