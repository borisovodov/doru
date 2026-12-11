# `@doru/graph`

The pure view-graph and pedigree layer of the tree editor.

The package turns Dóru's domain records into the occurrence graph the canvas
lays out: which cards exist around a focus person, which unions connect them
and which relatives stay hidden. It also walks ancestors directly from a
narrow read interface for pedigree views. It owns product rules, not
coordinates and not rendering.

## Input

- `PersonRecord[]`, `FamilyRecord[]` and `FactRecord[]` from `@doru/domain`,
  plus a focus person id;
- a `PedigreeSource` for `computePedigree`: `getPerson(id)` and
  `listFamilies()`. `TreeRepository` from `@doru/store` satisfies it
  structurally, so callers pass the repository without an adapter.

## Output

- `buildTreeGraph(focusId, persons, families, generations?, facts?)` — a `TreeGraph`
  with `PersonOccurrence` cards and `UnionOccurrence` connectors, or `null`
  when the focus person is missing;
- `suggestFocusPerson(persons, families)` — the default focus: a childless
  child, then any child, then the first person;
- `computePedigree(source, personId, generations?)` — a `PedigreeNode` tree of
  ancestors, or `undefined` for an unknown person;
- `FAMILY_TREE_GENERATIONS` — the fixed four-generation depth of the tree
  view;
- the graph types and `PedigreeNode` / `PedigreeSource`.

## Boundaries

- pure TypeScript: no React, DOM, Node, Electron or SQLite APIs;
- imports only `@doru/domain`;
- never imports `@doru/store` or `@doru/core`;
- no coordinates, edge geometry, measurement or rendering — those live in
  `@doru/tree-layout` and `@doru/canvas`;
- no persistence, IPC or UI state.

## Non-goals

- layout positions and edge paths — `@doru/tree-layout`;
- viewport, pan/zoom and overlays — `@doru/canvas`;
- the tree service, writes and undo/redo — `@doru/core`;
- SQLite access and repositories — `@doru/store`;
- the full family graph: side cards stay one level deep and never recurse.
