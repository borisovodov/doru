# `@doru/core`

The Node-only service facade of Dóru: the single public API for a project's
genealogical data, for reads and writes.

`GenealogyService` composes the repository, ops and `OpQueue` from
`@doru/store` behind one boundary. It applies the shared `@doru/domain`
normalizers and validators to every command, validates the complete final
record and all cross-record invariants (parent cycles, family partner limits,
attachment target policy, address exclusivity, references), and owns
undo/redo. It does not know about Electron, React or the renderer.

## Input

- a `GenealogyStore` (or any `IGenealogyStore`) for
  `createGenealogyService(store, { onWrite? })`;
- a `RecordRepository` and an `OpQueue` from `@doru/store/internal` for the
  service constructor used by tests and internal fixtures;
- domain records, DTOs and helpers from `@doru/domain`;
- complete tree snapshots for the bulk `importTree` command.

## Output

- `GenealogyService` and `createGenealogyService` — the single facade for
  queries, write commands, undo/redo, bulk import and the export read API;
- structured `GenealogyError` codes (`required`, `invalid`, `invalid-date`,
  `not-found`, `target-not-allowed`, `duplicate`, `stale`, `cycle`,
  `partner-limit`, `address-in-use`), with `ParentCycleError` and
  `FamilyPartnerLimitError` as domain subclasses;
- `GenealogyImportData`, command patch types and query DTOs;
- an optional `onWrite` hook called after every committed write, used by the
  desktop file watcher.

## Facade rules

- Every command normalizes its input (trim, empty optional → absent,
  multiline CRLF → LF) and validates the complete resulting record, including
  unchanged fields; there are no exceptions for old or unchanged values.
- Ordinary create/update commands ignore caller-supplied timestamps: create
  stamps both `now`, update keeps `createdAt` and sets `updatedAt = now`; a
  no-op update neither moves `updatedAt` nor creates an undo step. Bulk import
  requires explicit integer `createdAt`/`updatedAt` with `updatedAt >= createdAt`.
- `importTree` writes the whole snapshot in one transaction without undo,
  validates every record and reference like the user commands, rejects
  parent cycles, and asks the queue to signal the write hook.
- Reads go through the facade queries; `@doru/gedcom-mapping` and the agent
  tools use only this package, never the store internals.

## Boundaries

- Node-only, but free of Electron and React;
- imports `@doru/domain` and `@doru/store` (including the internal store
  entry); it is the only product package allowed to import
  `@doru/store/internal`;
- no SQLite access, repositories or ops of its own — those live in
  `@doru/store`;
- no UI code and no renderer imports.

The renderer does not import this package. It takes the view graph from
`@doru/graph`; runtime tree access stays in the main process.

## Non-goals

- persistence, schema and transactions — `@doru/store`;
- the view graph and pedigree walk — `@doru/graph`;
- GEDCOM wire parsing and serialization — `@doru/gedcom`;
- mapping between GEDCOM and the tree — `@doru/gedcom-mapping`;
- layout coordinates — `@doru/tree-layout`;
- renderer state and IPC transport.
