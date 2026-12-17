# Keyboard shortcuts

Dóru follows the usual editor conventions: on macOS shortcuts use ⌘, on Linux
and Windows Ctrl; Shift and Alt/Option (⌥) are the same everywhere. Shortcut
chords (with ⌘/Ctrl/Alt) work from anywhere, including text fields and the
chat input; plain typing never triggers a shortcut.

## Projects

| Action                    | macOS   | Linux / Windows   |
| ------------------------- | ------- | ----------------- |
| New Project…              | `⌘N`    | `Ctrl+N`          |
| New Window                | `⌘⇧N`   | `Ctrl+Shift+N`    |
| Open Project…             | `⌘O`    | `Ctrl+O`          |
| Save (untitled imports)   | `⌘S`    | `Ctrl+S`          |
| Open Settings             | `⌘,`    | `Ctrl+,`          |

## Navigation

| Action           | macOS   | Linux / Windows |
| ---------------- | ------- | --------------- |
| Back             | `⌘[`    | `Alt+←`         |
| Forward          | `⌘]`    | `Alt+→`         |
| Toggle Agent Chat | `⌘⌥B`  | `Ctrl+Alt+B`    |

Back and Forward move through the window's navigation history: the active tab
plus, on the tree tab, the focused person.

## Tabs

| Action              | macOS      | Linux / Windows         |
| ------------------- | ---------- | ----------------------- |
| Close tab           | `⌘W`       | `Ctrl+W`                |
| Next tab            | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Previous tab        | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Switch to tab 1–9   | `⌘1`…`⌘9`  | `Ctrl+1`…`Ctrl+9`       |

The next and previous shortcuts work on every platform: both the `Ctrl+Tab`
pair and the `⌘⇧]` / `⌘⇧[` pair are accepted. Tab switching wraps around at
the ends. `⌘9` (`Ctrl+9`) jumps to the last tab, even when fewer than nine
tabs are open; a number past the last tab also lands on the last tab.

## Editing

| Action | macOS   | Linux / Windows |
| ------ | ------- | --------------- |
| Undo   | `⌘Z`    | `Ctrl+Z`        |
| Redo   | `⌘⇧Z`   | `Ctrl+Shift+Z`  |

Every tree edit made in the window — including edits by the in-app chat
with a local or OpenAI-compatible provider — is one undoable step. Importing
a GEDCOM file and creating a project are not undoable, and saving an untitled
import resets the history. Edits made by an ACP agent chat or an external MCP
client run in a separate helper process and are not restored by the window's
undo/redo. Undo history is in memory and is lost when the project closes or
the app restarts.

## Canvas and menus

- On the canvas, `Enter` or `Space` selects a focused card or family line,
  and `Escape` clears the selection. In a draft card, `Enter` or `Space`
  starts editing and `Escape` cancels it.
- Menus support the arrow keys, `Home`/`End`, `Enter`/`Space`, `ArrowRight` to
  open a submenu, and `ArrowLeft`/`Escape` to close.
- Calendar popovers close with `Escape`; the calendar system menu supports
  arrow navigation.
- Tab drags are cancelled with `Escape`.

## While typing

- **Chat**: `Enter` sends the message; `Shift+Enter` inserts a newline.
- **Notes**: press **Add note** to add a note; `Enter` in the notes box does
  not submit it.

## Standard menu items

On macOS the native **File**, **Edit**, **View**, **App**, and **Window**
menus supply the platform-standard items and accelerators for editing,
window, and app actions (copy, cut, paste, select all, zoom, fullscreen,
reload, developer tools, minimize, close window, quit). On Linux and Windows
the same commands appear in the in-window **Menu** button; copy, cut, paste,
and select all also work through the usual text editing shortcuts, while the
windows themselves close with the operating system's window controls.

The empty editor page (shown when all tabs are closed) displays a rotating
sample of five shortcuts as a reminder; open and close a tab to see another
set.
