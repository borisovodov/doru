# `@doru/domain`

The pure genealogical domain of Dóru: record shapes, shared helpers and the
rules that hold for a tree regardless of storage, IPC or UI.

The package is the single source of truth for the tree model. Both the main
process (store, ops, service, GEDCOM mapping) and the renderer consume it, so a
domain change is visible to every layer at once.

## Input

- the record types: persons, names, families, facts, places, sources,
  citations, notes, media, addresses, repositories, contacts and tasks;
- partial dates (`DateValue`, `DateComponent`) and their merge/split helpers;
- the polymorphic attachment target policy (`ATTACHMENT_TARGET_TYPES`,
  `isAttachmentTargetAllowed`);
- whole-tree documents (`TreeDocument`, `emptyDocument`) for validation;
- the service-facing DTOs `TreeStats`, `UndoRedoState` and `PersonCounts`.

## Output

- the record model and pure helpers used by every layer;
- the closed GEDCOM 7 fact-type vocabulary (`FACT_TYPES`,
  `PERSON_FACT_TYPES`, `FAMILY_FACT_TYPES`, `EVENT_FACT_TYPES`);
- the attachment target vocabulary and its guard;
- `detectParentCycles` and `ValidationIssue` for imported or restored trees;
- media path/URL helpers and task status/priority normalization.

## Boundaries

- no Node, Electron, React or DOM APIs;
- no `@doru/*` imports;
- no runtime dependencies;
- no SQLite, repositories, ops, service, import/export or filesystem code;
- no project identity, IPC DTOs or file-layout constants — those live in
  `@doru/project`.

The store, the service facade and the desktop app import this package; it is
the lowest layer of the tree stack.

## Non-goals

- persistence, transactions and migrations;
- GEDCOM wire-format details;
- renderer state, view models and layout;
- project lifecycle (`ProjectBinding`, `RecentProject`, `.doru` paths).
