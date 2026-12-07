# `@doru/tree-layout`

A small, dependency-free family-tree layout engine used by Dóru's interactive
tree canvas.

The package is deliberately domain-free. It knows about cards ("nodes"),
family unions, generations and a focus card; it does not know about people,
GEDCOM, names, React or the Dóru domain model.

## Input

- `TreeLayoutNode` — one card occurrence: key, person id, role, signed
  generation, optional side/parent-family metadata and the union keys it
  belongs to.
- `TreeLayoutUnion` — one union occurrence: partner keys and child keys.
- `focusKey` — the card that sits at `x = 0`, generation `0`.

## Output

- positioned cards and union anchors;
- orthogonal partner routes and parent-child buses;
- generation bands and a bounding box.

## Boundaries

- no React, DOM, Electron or Node APIs;
- no `@doru/*` imports;
- no runtime dependencies;
- no product decisions about who is shown — the caller builds the view graph.

The domain view-graph lives in `@doru/core/layout`; the UI composition lives in
`@doru/features/tree` and `@doru/canvas`.
