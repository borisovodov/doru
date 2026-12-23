# Tree editor: architecture and decisions

The interactive family tree lives in the tree tab of the desktop app. This
document captures the architecture and the decisions behind it. Future work
lives in GitHub issues.

## Architecture

- **The domain view-graph lives in `@doru/graph` (`packages/graph/`).**
  `buildTreeGraph` turns persons and families into card occurrences and union
  occurrences. It owns the product rules: the focus, the fixed ancestor and
  descendant depth, side siblings/spouses and hidden-relative hints.
- **The layout engine is `@doru/tree-layout`.** It is a pure,
  dependency-free package with no `@doru/*`, React, DOM or Node imports. It
  receives a generic occurrence graph and returns card positions, union
  anchors, edge geometry, bands and bounds. The same package can be reused
  outside Dóru.
- **`@doru/canvas` is the canvas runtime.** The internal package owns the
  viewport (`d3-zoom`), the transformed world layer, screen-space panels and
  overlays. The tree feature maps the layout result to positioned cards and
  paths. The canvas never owns domain data and never measures DOM nodes.
- **One mode, fixed depth.** The chart is always an hourglass: four
  generations of ancestors above the focus and four generations of descendants
  below. There is no depth setting and no collapse/expand state.
- **Side relatives are one level deep.** For every direct person (focus,
  ancestor, descendant), siblings and spouses are shown beside the card.
  Side cards do not recurse; a small hint marks hidden parents, children or
  spouses.
- **Several unions and several parent families are explicit.** A person with
  two marriages gets two spouse cards and two union paths. A person who is a
  child in several families keeps one card; each parent family contributes a
  separate parent bus. Families have at most two partners.
- **Positions are computed, never stored.** The `.doru` file holds no
  coordinates. Cards have fixed sizes and the layout is the only source of
  their world positions.
- **The camera never fits automatically.** On first show the tree centers
  the focused card (or the empty-tree placeholder) at the default zoom. A
  focus change keeps the zoom and centers the focused card, while other layout
  changes (adds, removals, links, renames) preserve the camera. A newly added
  or linked card is panned into view without changing zoom. The explicit Fit
  button fits the whole tree.
- **Every mutation is one compound op.** Adding a relative is one op in
  `packages/store/src/ops/person.ts`; one Cmd+Z removes the person and the
  family link. The optional `FamilyTarget` selects the union or parent family;
  ambiguous actions open a submenu of concrete family targets.
- **Bulk reads.** `tree:all` (all persons + families) and
  `tree:personCounts` (badge counts for a list of persons) avoid N+1 IPC.

## Decisions

- The full person editor stays a tab (PersonTab); the card action "Edit" opens
  it. The canvas handles quick creation and structure browsing.
- A card can add a child, spouse, parent or sibling. Linking an existing
  person and removing a family member stay in FamilyTab; deleting the person
  stays in PersonTab. The person editor's Families section is hidden behind
  `PERSON_FAMILIES_VISIBLE` while it is being reworked.
- Clicking a union line selects the union and shows its toolbar: **Add to
  family** for a child or the missing spouse of a single-parent family, and
  **Edit family** for everything else. The family tab is the place for link
  metadata, marriage events and structural edits.
- Focus is window navigation state: `App` owns the focused person and the
  Back/Forward history. The canvas reports a card double-click or the card
  toolbar focus action; the person tab header offers the same focus action and
  activates the tree tab. The People sidebar only opens the person tab. The
  history covers tab switches and tree focus changes.
- Default focus is `suggestFocusPerson`: a childless child (youngest
  generation), then any child, then the first person.
- Manual card positions are not persisted; auto-layout is the source of
  truth. There is no free-form positioning and no multi-select.
- Delete/Backspace is not bound on the canvas and the card toolbar has no
  delete action. Deletion goes through the person editor, so the old React
  Flow behaviour of removing a node from the view only cannot come back.
- There is no see-also line. Duplicate occurrences are independent cards;
  cycle traversal is stopped by the occurrence path guard and invalid data is
  left to validation.
- Dependencies: no node-graph framework and no external layout engine.
  `@doru/tree-layout` is our own pure package; `d3-zoom` stays in
  `@doru/canvas` for the viewport.

## Pitfalls and lessons

- **Canvas runtime**
  - Node measurement is deliberately absent. Cards have fixed sizes and edges
    are plain SVG paths from layout geometry; do not add a ResizeObserver per
    card.
  - The only ResizeObserver observes the canvas container. It reads its size
    and may schedule pending camera commands (center, reveal, explicit fit) in
    `requestAnimationFrame`; it never changes layout.
  - Pan is a CSS `transform` on one world layer, not React state. Cards must
    not re-render on pan/zoom; only the background and the anchored overlay
    subscribe to the viewport.
  - Cards are not draggable: positions come from the layout, and dragging
    anywhere on the canvas pans it.
  - Selection is a single card key owned by the tree feature. It is
    independent of layout re-computation, so badge counts, photos or a rename
    cannot clear the selected card's toolbar.
  - Union paths have a transparent wide hit stroke. The SVG root ignores
    pointer events so the empty space between paths still pans/clears
    selection.
- **Dóru specifics**
  - The renderer must not import `@doru/core` or `@doru/store` (both are
    Node-only); runtime imports must use the pure `@doru/domain` (records and
    rules), `@doru/project` (project DTOs), `@doru/graph` (view graph) and
    `@doru/tree-layout`.
  - `listPersons` defaults to a limit of 100 — canvases need the full
    `tree:all` endpoint; keep paginated reads for lists.
  - E2E seeds use literal ids (`I1`, `F1`) — tests must not assume pretty ids.
- **Tooling**
  - Playwright-launched Electron windows do not resize like native ones;
    launch the app directly (`npx electron apps/desktop <project>.doru`) for
    manual testing.
  - Destructive test scripts must use isolated projects — a shared demo file
    gets corrupted by delete experiments.
