# `@doru/core`

The Node-only service facade of Dóru: the single write path for a project's
tree plus the tree-shaping pieces that have not been extracted yet.

`TreeService` composes the repository and ops from `@doru/store` into the
operations the desktop main process, IPC handlers and agents call. It enforces
the product rules (parent cycles, family partner limits, attachment targets)
and owns undo/redo; it does not know about Electron, React or the renderer.

## Input

- a `TreeRepository` and an `OpQueue` from `@doru/store`;
- domain records, DTOs and helpers from `@doru/domain`;
- GEDCOM datasets from `@doru/gedcom` for the import/export mapping.

## Output

- `TreeService`, `ParentCycleError` and `FamilyPartnerLimitError`;
- the GEDCOM import/export mapping (`importGedcomDataset`,
  `buildGedcomDataset`);
- the domain view-graph (`buildFamilyView`, `suggestFocusPerson`) and
  `computePedigree`.

## Boundaries

- Node-only, but free of Electron and React;
- imports `@doru/domain`, `@doru/gedcom` and `@doru/store`;
- no SQLite access, repositories or ops of its own — those live in
  `@doru/store`;
- no UI code and no renderer imports.

The renderer uses `@doru/core/layout` for the view graph; runtime tree access
stays in the main process.

## Non-goals

- persistence, schema and transactions;
- GEDCOM wire parsing and serialization — those live in `@doru/gedcom`;
- layout coordinates — those come from `@doru/tree-layout`;
- renderer state and IPC transport.
