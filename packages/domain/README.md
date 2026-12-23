# `@doru/domain`

The pure genealogical domain of Dóru: record shapes, shared helpers and the
rules that hold for a tree regardless of storage, IPC or UI.

The package is the single source of truth for the tree model and its input
rules. Both the main process (store, ops, service, GEDCOM mapping) and the
renderer consume it, so a domain change is visible to every layer at once.

## Input

- the record types: persons, names, families, facts, places, sources,
  citations, notes, media, addresses, repositories, contacts and tasks;
- partial dates (`DateValue`, `DateComponent`) and their merge/split helpers;
- the polymorphic attachment target policy
  (`ATTACHMENT_TARGET_TYPES`, `isAttachmentTargetAllowed`);
- whole-tree documents (`GenealogyDocument`, `emptyDocument`) for validation;
- the service-facing DTOs `GenealogyStats`, `UndoRedoState` and `PersonCounts`.

## Output

- the record model and pure helpers used by every layer;
- `rules/`: input normalizers (`normalizePersonInput`, `normalizeFamilyInput`,
  `normalizePlaceInput`, …, text/date/timestamp helpers), allowed-value tables
  (`SEX_VALUES`, `NAME_TYPES`, `FAMILY_RELATION_TYPES`, citation quality), and
  structural validators for dates, media paths, crops and place coordinates;
- structured errors: `GenealogyError` (`code`, optional `field` and `params`),
  `DomainIssue`, error factories and the `ParentCycleError` /
  `FamilyPartnerLimitError` subclasses;
- the closed GEDCOM 7 fact-type vocabulary (`FACT_TYPES`,
  `PERSON_FACT_TYPES`, `FAMILY_FACT_TYPES`, `EVENT_FACT_TYPES`);
- the attachment target vocabulary and its guard;
- `detectParentCycles` and `ValidationIssue` for imported or restored trees;
- display-name extractors shared by the UI and agent tools (`personDisplayName`,
  `placeDisplayName`, `sourceDisplayName`, `repositoryDisplayName`,
  `mediaDisplayName`, `taskDisplayName`, `addressDisplayName`,
  `citationDisplayName`, `familyDisplayNameParts`), and date formatters
  (`formatDateSummary`, `formatTimestampValue`);
- media path/URL helpers and task status/priority normalization.

## Boundaries

- no Node, Electron, React or DOM APIs;
- no `@doru/*` imports;
- no runtime dependencies (no zod — validators are plain TypeScript);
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
