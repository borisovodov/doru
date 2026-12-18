# Projects, windows, and links

## The project file

A project is a single `.doru` file: a SQLite database. Photos and scans are
ordinary files in a `media/` folder next to it, created on demand. The file's
name is the project's name; moving or renaming the file moves or renames the
project. There is one tree per project file.

**Create New Project…** asks for a location and a name (default
`Family Tree.doru`) and creates a fresh, empty project there. Existing files are
never replaced: if the chosen name is already taken, Dóru asks for another name
and leaves the existing file untouched. **Open Project…** opens an existing
`.doru` file. Opening a project that is already open in a window focuses that
window instead of opening a second copy. Creating and saving a project requires a filesystem that supports hard links, such as a local NTFS, APFS, or ext4 drive; otherwise Dóru asks you to choose another folder.

The start page lists up to ten recent projects, newest first. Remove an entry
with its **Remove from recent** button.

## Saving

There is no Save button for a saved project, because every change is saved as
you work:

- Adding, editing, and deleting records and attachments applies immediately.
- Existing editors save when a field loses focus. Leaving the tab or closing
  the window flushes pending changes first; if a save fails, the tab or window
  stays open and you can retry.
- New persons, sources, places, repositories, and tasks are not written until
  you press **Create**. A new record that is missing a required value is shown
  with an error and is discarded if you close it without fixing it.
- Many actions can be undone with **Undo**; see
  [Keyboard shortcuts](shortcuts.md).

**Save** (`⌘S`, `Ctrl+S`, or the title bar button) is only used for a project
started by opening a GEDCOM file. That project lives in a temporary location
with a `•` mark in the title until you save it: the Save dialog asks for a new
`.doru` location, moves the project and its media there, and from then on the
project autosaves like any other. Existing files are not replaced; choose
another name if the location is already taken.

## Windows

Each project opens in its own window. **New Window** (`⌘⇧N`,
`Ctrl+Shift+N`) opens another start page without closing the current project.
Closing the last project window on macOS leaves the app running; opening Dóru
again shows the start page.

Open project windows are restored on the next launch. The list opens only the
projects' windows — the tab layout is not restored. On macOS, Dóru remints
access to recent project files through security-scoped bookmarks, so recent
projects reopen reliably even in sandboxed builds.

## Files and links

- **File associations.** Opening a `.doru` file from the file manager starts
  Dóru (or focuses the running window) and opens the project. `.ged` and
  `.gdz` files open the same way and start an import (see below). On Windows
  installed with Scoop, file associations are optional: import the
  `install-associations.reg` file from the Scoop app folder once to register
  them.
- **`doru://` links.** The app registers the `doru://` URL scheme, so a
  `doru://open?path=…` link opens the project — or imports a `.ged`/`.gdz`
  file — even when the app is not running yet.

For `doru://` links:

- The path must be an **absolute path** and **URL-encoded** (`%20` for
  spaces, and so on), for example
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- If the app is not running, the link launches it and opens the project right
  away. If the app is already running, the project opens in the running
  instance — a second instance is never started, and an already-open project
  window is focused.
- Links only work for the file types the app opens directly: `.doru`
  projects and `.ged`/`.gdz` GEDCOM files.

On macOS, `open "doru://open?path=…"` sends the link from the terminal or
from other apps; on Linux, `xdg-open` does the same.

## Opening GEDCOM files

Dóru imports GEDCOM 5.x and 7.0 files (`.ged`) and GEDZIP archives (`.gdz`)
when you open them from the file manager, pass them on the command line, or
open them through a `doru://` link. The import creates a new, not-yet-saved
project named after the imported file; its window shows the `•` mark and the
**Save** button. Save it to `.doru` as described above.

The import is a mapping into Dóru's own model, not a bit-for-bit copy: fields
and vendor data that Dóru does not model are skipped. Media in a GEDZIP
archive, local files next to the `.ged` file (within the same folder), and
plain `http(s)` URLs are copied or downloaded into the project's `media/`
folder when they are JPEG or AVIF images. Unsupported files are logged and
skipped; a failed remote download stays as an external media reference with a
placeholder image.
