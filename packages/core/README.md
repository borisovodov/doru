# `@doru/core`

The Node-only service facade of Dóru: the single write path for a project's
tree.

`TreeService` composes the repository and ops from `@doru/store` into the
operations the desktop main process, IPC handlers and agents call. It enforces
the product rules (parent cycles, family partner limits, attachment targets)
and owns undo/redo; it does not know about Electron, React or the renderer.

## Input

- a `TreeRepository` and an `OpQueue` from `@doru/store`;
- domain records, DTOs and helpers from `@doru/domain`.

## Output

- `TreeService`, `ParentCycleError` and `FamilyPartnerLimitError`.

## Boundaries

- Node-only, but free of Electron and React;
- imports `@doru/domain` and `@doru/store`;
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
