# `@doru/gedcom-mapping`

The Node-only bridge between the GEDCOM wire model and Dóru's tree model.
This is the single place where the two meet: the package maps a
`GedcomDataset` into the SQLite-backed tree through the genealogy facade and
builds a GEDCOM dataset back from the facade's read API.

The wire format itself is owned by `@doru/gedcom`; the tree data rules and
storage are behind `@doru/core`. Neither package knows about the other, and
this package does not parse or serialize files.

## Input

- a `GedcomDataset` from `@doru/gedcom`, plus optional prepared media paths
  and `GedcomImportOptions`;
- a `GenealogyService` from `@doru/core`;
- domain records and helpers from `@doru/domain`.

## Output

- `importGedcomDataset(dataset, service, mediaPaths?, options?)` — converts the
  dataset into one `GenealogyImportData` snapshot, writes it through the
  facade's bulk import in one transaction and returns `GedcomImportResult`
  counters;
- `buildGedcomDataset(service)` — projects the tree read through the facade
  into a `GedcomDataset`;
- `GedcomImportOptions`, `GedcomImportResult` and `ADOPTION_PHRASE_TAG`
  (the extension tag that carries an adoption phrase without an adopting
  parent).

The mapping is intentionally lossy: fields the tree model does not represent
are dropped. Whole dropped fragments are counted in
`GedcomImportResult.droppedStructures`; individual facts that are not a
concrete GEDCOM 7 event/attribute tag are counted in `droppedFacts`.

## Conversion and dropping rules

- Representable values are canonicalized before the facade: unknown sex →
  `U`, unknown name type → `aka`, child relations outside the enum → absent,
  task status/priority through the domain normalizers, dates through the
  domain date mapper/validator.
- Unrepresentable or broken fragments are dropped before the call with
  counters instead of weakening validation: invalid dates, unknown fact types,
  non-standard citation quality, empty notes/tasks/contacts/addresses,
  nameless repositories, broken family/person links, dangling place/event
  references, unresolved local media files and media records without a file
  (external URLs remain valid paths).
- A person without names is a valid imported record; import passes explicit
  `createdAt`/`updatedAt` timestamps and lets the facade validate the whole
  snapshot. A parent cycle rejects the entire import.
- Place coordinates are accumulated per place from repeated occurrences in
  memory; only a complete valid pair is emitted, and partial/out-of-range
  fragments are dropped and counted.
- Export reads only the facade queries and never accesses the store.

## Boundaries

- Node-only through `@doru/core`, but free of Electron, React and DOM APIs;
- imports only `@doru/core`, `@doru/domain` and `@doru/gedcom`;
- never imports `@doru/store` or its internal entry;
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
