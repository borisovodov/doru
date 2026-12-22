# `@doru/store`

The Node-only persistence layer of Dóru: the SQLite-backed `.doru` tree
store, its repositories, the mutation ops and the project-file classes.

The package owns everything that touches a project database. It runs in the
Electron main process (and in tests); the renderer never imports it and talks
to the tree through IPC instead. Product rules and validation live above it,
in `@doru/domain` and `@doru/core`.

## Input

- a `.doru` file path and a `GenealogyStoreFactory` for `ProjectOpener`;
- domain records from `@doru/domain` for every repository and op;
- project DTOs and file-layout constants from `@doru/project`;
- an `IFileSystem` implementation for project and recent-file bookkeeping.

## Output

- `GenealogyStore` — opens the SQLite database, validates its identity/schema
  version before writing, brands only empty files with the Dóru application
  id, creates the schema, enables connection hardening and runs `quick_check`
  on every open;
- `ProjectOpener` and `RecentProjects` — opening project files and keeping
  `recent.json`;
- `IFileSystem` and the schema constants (`SCHEMA_VERSION`, `SCHEMA_SQL`,
  `DORU_APPLICATION_ID`).

The repository, ops and `OpQueue` are internal implementation details exposed
only through the `@doru/store/internal` subpath for `@doru/core` (and test
fixtures):

- `SqliteRecordRepository` and `RecordRepository` — the hydrated record read
  and write surface over the normalized tables;
- `OpQueue`, `Op` and every mutation op — the command pattern with inverses
  behind undo/redo;
- `sameRecord` and attachment restoration helpers used by ops.

## Boundaries

- Node-only: uses `node:sqlite`, `node:path` and the global Web Crypto
  `randomUUID`;
- imports only `@doru/domain` and `@doru/project`;
- no Electron, React or DOM APIs;
- no product rules, service facade, GEDCOM mapping, layout or view-graph code;
- the root entry exposes only the file-level classes and types; repository,
  ops and `OpQueue` are reachable only through `@doru/store/internal`.

`@doru/core` is the service facade above this package: it composes the
repository and ops into `GenealogyService`. The domain view graph and pedigree
walk live in `@doru/graph`; GEDCOM tree mapping lives in `@doru/gedcom-mapping`.

## Non-goals

- product rules and validation of a user edit — those live in the service
  and the domain;
- GEDCOM parsing and mapping;
- renderer state, view models and layout;
- recent-project bookmarks themselves (the platform supplies the bookmark
  data; this package stores it).
