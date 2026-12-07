# `@doru/project`

The small, pure identity layer of Dóru: what a project is called, where its
file lives and what the renderer receives over IPC when a project is opened.

This package is deliberately not a storage package. It carries only value
shapes and file-layout constants; opening, saving, recent-project bookkeeping
and SQLite stay in `@doru/store`.

## Input

- `ProjectBinding` — the renderer-facing identity of the project bound to a
  window (a `.doru` path or an `untitled:` id);
- `ProjectSummary` — the result of opening or creating a project file;
- `RecentProject` — one recent-projects entry, including its optional macOS
  security-scoped bookmark;
- `TREE_FILE_EXTENSION` and `MEDIA_DIR_NAME` — the `.doru` extension and the
  project-relative media folder name.

## Output

- the shared project DTOs used by main, preload and renderer;
- the file-layout constants used by project and media code.

## Boundaries

- no Node, Electron, React or DOM APIs;
- no `@doru/*` imports;
- no runtime dependencies;
- no classes, filesystem access or SQLite;
- no genealogy records — those live in `@doru/domain`.

`ProjectOpener`, `RecentProjects`, `IFileSystem`, `ProjectLogger` and
`OpenedProject` live in `@doru/store`; they use these shapes but add
behavior.

## Non-goals

- opening, creating, saving or renaming projects;
- reading or writing `recent.json`;
- media ingestion and file copying;
- storing genealogy.
