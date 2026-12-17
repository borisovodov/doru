<p align="center">
  <img src="apps/desktop/build/Icon-256@1x.png" alt="Dóru icon" width="112" />
</p>

# Dóru

**Genealogy for the AI era.**

[![CI](https://img.shields.io/github/actions/workflow/status/borisovodov/doru/ci.yml?branch=main)](https://github.com/borisovodov/doru/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/borisovodov/doru/badge.svg?branch=main)](https://coveralls.io/github/borisovodov/doru?branch=main)

A desktop app for your family tree. Your tree lives in a single `.doru` file on
your disk, works fully offline, and is driven by AI agents — through the
built-in chat or any MCP/ACP client.

Dóru is genuinely open source: the entire app is released under the
[MIT license](LICENSE.md) — free for any use, modification, and
redistribution, with no proprietary parts and nothing held back.

The name comes from Proto-Indo-European _\*dóru_ — “tree”.

![Dóru screenshot](assets/screenshot.png)

## Highlights

- **Local-first — your data stays yours.** A project is a single `.doru` file
  (a SQLite database); photos and scans live in a `media/` folder next to it,
  created on demand. One project holds one tree, and the file name is the
  project name. Nothing is hidden: people, families, facts, sources, notes,
  media, and tasks are all editable in the app or by agents. There are no
  accounts, no cloud, no telemetry, and no update checks. The app makes no
  network calls on its own: network access happens only when you configure an
  AI provider, download the Dóru AI model, add media from a link, or import
  remote GEDCOM media. With a remote provider, chat messages and the tree
  records the assistant retrieves through its tools are sent to that provider.
- **Genuinely open source.** The whole app is MIT-licensed: free to use,
  modify, and redistribute, for any purpose. What you run is what is in the
  repo — no source-available bait, no proprietary parts.
- **AI-native.** Dóru AI, the built-in assistant, runs entirely on your
  machine with a bundled llama.cpp engine — no account, no internet needed
  after the model is downloaded once. The in-app Agent Chat works with other
  providers too (Ollama, LM Studio, a custom OpenAI-compatible endpoint, or an
  ACP agent). Dóru is also an MCP server: run `doru --mcp-server <project>`
  and any MCP client (Claude Desktop, Cursor, coding agents) gets the same
  tool set — `tree_query`, `tree_get`, `tree_stats`, `person_add`,
  `person_update`, `tree_add_relative`, `family_get`, `family_update`,
  `fact_add`, `fact_update`, `fact_delete`.
- **A complete research workbench.** A zoomable tree canvas, a tabbed editor,
  resizable sidebars, and an Agent Chat panel. Records cover people and
  families, events and facts, dates with calendars, places, addresses,
  contacts, sources and citations, repositories, tasks, and a media library
  with main photos. Every tree edit made in the window is undoable.
- **Workbench-style UI.** Activity bar, sidebar views, tabs that stay alive,
  window-level Back/Forward history, nine built-in themes plus user theme
  files, an in-app Settings tab, and 17 UI languages that follow the operating
  system.

## Features

### Genealogy and records

- **Interactive tree canvas** — the Family Tree tab is one zoomable canvas
  showing ancestors above and descendants below the focus (four generations
  each way), with siblings and spouses beside direct persons and every union
  and parent family drawn explicitly. Pan by dragging or scrolling, zoom with
  `Ctrl`/`Cmd`+scroll or pinch, and use the zoom controls or **Fit to screen**.
  Double-click a card to refocus; Back/Forward navigation is shared with the
  window's tab history. Cards show the main photo or initials, the name, years
  of life with `†` for deceased people, paternal and maternal line marks, and
  notes/sources/media badges. Layout is automatic and cards are not draggable.
- **Editing on the canvas** — select a card or a family line to add children,
  spouses, parents, or siblings. New people are drafted in place with a small
  form; a new tree starts with an **Add the first person** card. Family lines
  offer **Add to family** (a child, or the missing spouse) and **Edit family**.
  The full editor opens as a tab; people are deleted from the person editor.
- **Persons** — the People sidebar lists everyone with avatar, name, and
  lifespan (the first 500 on very large trees, with a note showing the total).
  A person has structured names (prefix, given name, middle name, patronymic,
  surname prefix, surname, suffix, nickname), typed additional names (birth,
  maiden, married, immigrant, also known as, professional, religious), and sex
  (female, male, unknown, or intersex). Events and Facts are separate sections
  with quick editors, while the full fact tab holds place, address, cause,
  agency, religious affiliation, adoption details, negation, and attachments.
  Source citations, media, notes, contacts, and tasks attach to the person.
- **Families** — a family joins up to two partners and their children. The
  Families sidebar and family tabs link existing people rather than creating
  new ones. Each child has a per-parent relationship type (birth, adopted,
  foster, stepchild) with wording that follows the partners' sexes. Partners,
  children, and a person's unions are shown in a derived order — the order is
  not stored and can change when names, dates, or sexes change. Families have
  their own events and facts, citations, notes, media, and tasks.
- **Events, facts, and dates** — the app stores the closed GEDCOM 7 event and
  attribute vocabulary: 22 person events, 10 family events, 12 person
  attributes, and 2 family attributes, split between Events and Facts.
  Attributes are things like occupation, education, religion, residence, or
  social security number. Dates use one editor with eight date types (exact,
  about, before, after, between, from–to, estimated, calculated) and Gregorian,
  Julian, French Republican, Hebrew, or custom-imported calendars. The
  operating system locale decides the regional date order and separator.
- **Places, addresses, contacts** — places are records with place,
  municipality, county, state, and country fields, linked to the facts that
  use them and carrying citations, notes, media, and tasks. Addresses are
  private to a fact or repository (one multiline address with city, state,
  postal code, and country). Contacts (email, phone, fax, website, Skype,
  Jabber) live on persons, facts, and repositories.
- **Sources, citations, and repositories** — sources are full records with
  title, author, abbreviation, agency, publication text/date/place, source
  text, an optional repository, and citations on people, families, events,
  media, and places. Citations carry page, quality (0–3), citation text, and
  citation notes. Repositories have a required name, a private address, notes,
  contacts, and links to their sources.
- **Tasks** — research work items with required text, priority (low, medium,
  high), status (open, waiting, in progress, closed), and an optional date-time
  reminder. Tasks can relate to people, families, events, sources, media, and
  places; a task is shared between records, so editing it anywhere changes the
  same task. Tasks carry their own notes and media.
- **Media** — a record stores one image with a title, optional historical
  date, and links to people, families, events, sources, places, or tasks. Add
  JPEG or AVIF images from the computer or from a direct `http(s)` link; JPEGs
  are converted to AVIF, AVIFs are kept as-is, and files are stored under
  `media/` next to the `.doru` file, content-addressed so identical images
  share one file. Limits are 100 MB, 100 megapixels, and no animated AVIF.
  A star marks the main photo shown on cards and headers; detaching a link
  keeps the media in the library, while deleting a record removes its
  unreferenced file copy (file deletion is not undoable).
- **Undo/redo** — every tree edit made in the window is one undoable step,
  including edits by the in-app chat with Dóru AI, Ollama, LM Studio, or a
  custom OpenAI-compatible provider. Importing GEDCOM and creating a project
  are not undoable, and saving an untitled import resets the history. ACP
  chats and external MCP clients run in a separate helper process, so their
  edits are visible through live reload but are not restored by desktop
  undo/redo. History is in memory and is lost when the project closes or the
  app restarts.

### Projects, windows, and GEDCOM

- **Project files** — create a project to get a `.doru` file, or open an
  existing one; a project already open in a window is focused instead of
  duplicated. Saved projects autosave as you work: existing editors save on
  field blur, new records are written when you confirm them, and closing a tab
  flushes pending changes. **Save** is only needed for an imported GEDCOM
  project before its first save. The start page lists up to ten recent
  projects, newest first, with a remove action. Before 1.0 the schema changes
  without migrations: a `.doru` file written by another build is refused
  rather than upgraded.
- **Windows and tabs** — each project opens in its own window; **New Window**
  opens another start page, and open project windows are restored on the next
  launch. Person, family, fact, source, place, repository, task, and media
  editors open as tabs alongside Family Tree, Settings, and Third-party
  notices. Tabs stay alive when you switch between them, can be reordered by
  dragging, and close with their close button, middle-click, or `⌘W`/`Ctrl+W`.
  When all tabs are closed the editor shows a rotating sample of shortcuts.
  Back and Forward move through one window-level history of tabs and focused
  people.
- **Files and links** — `.doru` files open in the running app (or start it),
  and `.ged`/`.gdz` files open as a GEDCOM import. The `doru://open?path=…`
  URL scheme uses an absolute, URL-encoded path and works whether the app is
  running or not; a second instance is never started.
- **GEDCOM import** — open GEDCOM 5.x or 7.0 `.ged` files and GEDZIP `.gdz`
  archives from the file manager, the command line, or a `doru://` link. The
  import creates a new, not-yet-saved project whose window shows the imported
  name with a `•` marker; Save moves it to a `.doru` file of your choice. The
  mapping recognizes hundreds of vendor tags where the tree model supports
  them, but it is a projection into Dóru's model, not a bit-for-bit copy:
  fields the model does not represent are skipped. JPEG and AVIF media from a
  GEDZIP archive, the GEDCOM file's folder, or plain `http(s)` links is copied
  or downloaded into `media/`; unsupported files are skipped and failed remote
  downloads remain as placeholder references.

### AI and agents

- **Built-in assistant (Dóru AI)** — the default provider on a fresh install.
  It runs a bundled llama.cpp engine entirely on your machine with a pinned
  Qwen3.5-4B model (Q4_K_M, about 3 GB, Apache-2.0). Press **Download** once to
  fetch the model from Hugging Face; the download is resumable and verified
  against its size and SHA-256 hash. It needs at least 8 GB of RAM and works
  offline once installed.
- **Agent Chat** — the right-hand chat panel (toggle it from the title bar,
  View menu, or `⌘⌥B`/`Ctrl+Alt+B`) keeps per-project sessions stored as JSONL
  files under the app data directory, outside the `.doru` file. Sessions get
  automatic titles from the first message and can be created or deleted.
  Replies stream with a Stop button that cancels the run and restores your
  text, render Markdown (without raw HTML or images), show tool steps, and
  offer **Copy reply**. The agent can read and edit persons, names, families,
  and facts through the shared tool set; tool calls run immediately without
  confirmation prompts.
- **Providers and settings** — Dóru AI, Ollama, LM Studio, a custom
  OpenAI-compatible endpoint (optional API key), and ACP agents. Each provider
  keeps its own saved configuration (model, base URL, reasoning level, key, or
  ACP command/args), so switching providers restores the previous setup. Local
  providers fetch their model list from the running server; reasoning levels
  and a connection test are available where the provider supports them. API
  keys never appear in `settings.json` or the project file: they live in
  `secrets.json` in the app data directory with mode `0600` as plain JSON (not
  encrypted, not in the OS keychain).
- **MCP server mode** — `doru --mcp-server /absolute/path/family.doru` runs the
  same Electron binary headlessly over stdio with no window, dock icon, or
  chat sessions. It uses a private temporary profile unless `DORU_USER_DATA`
  is set, so any number of helpers can serve the same tree alongside an open
  window. SQLite serializes writers with a 5-second busy timeout, and an open
  window watches the file and reloads when an external client writes. The
  server exposes the same tools as in-app chat; tool coverage is limited to
  persons, names, families, and facts.
- **ACP agents** — configure an ACP agent in Settings. Dóru spawns its own
  `--mcp-server` helper and passes it to the agent, so the agent gets the full
  tool set over MCP. Agent permission requests are auto-allowed for now;
  **Stop** kills the agent process, and errors such as a missing command,
  handshake timeout, or closed connection appear in the chat.

### Settings, themes, and localization

- **Settings tab** — four sections: **AI Provider**, **Theme** (with an **Open
  themes folder** button), **Diagnostics** (**Open log file**; the log rotates
  at 5 MB), and **About** (version and **Third-party notices**). `settings.json`
  is validated JSONC and picked up live when edited by hand; published schemas
  at `https://doru.family/settings.json` and
  `https://doru.family/theme.json` provide editor autocompletion.
- **Themes** — nine built-in themes (Dóru, One Dark, GitHub, Solarized,
  Gruvbox, Catppuccin, Ayu, Rosé Pine, Everforest), each with dark and light
  palettes that follow the OS appearance. Styling uses CSS custom properties:
  drop a `<id>.json` theme file into the `themes` folder in the app data
  directory and it is applied live and listed in Settings. The folder is
  watched, and malformed themes are skipped with a warning in the log.
- **17 languages** — the UI always follows the operating system language;
  there is no in-app language setting. Regional preferences for the numeric
  date order and separator also come from the OS locale, even with an English
  interface. A project's data, settings, chat sessions, recent projects, and
  logs live in native app data directories (override with `DORU_USER_DATA`).

## Installation

Dóru is distributed through platform package managers; it has no built-in
updater, so updates arrive through the package manager you installed it with.
See the [installation guide](https://doru.family/docs/installation) for
step-by-step instructions.

- **macOS** (13 or later, Apple silicon): Homebrew —
  `brew tap borisovodov/taps`, `brew trust borisovodov/taps`,
  `brew install --cask doru`.
- **Linux** (x86-64 and arm64, Ubuntu 22.04+ or Fedora 41+): Flatpak from the
  `borisovodov` remote (`org.doru.doru`), or the same Homebrew cask.
- **Windows** (11, experimental): Scoop — add the `borisovodov/bucket` bucket
  and install `doru`.

## Documentation

See the [user documentation](https://doru.family/docs/) for tree editing,
records and evidence, AI providers and chat, MCP/ACP setup, configuration,
backups, and troubleshooting. Design rationale lives in
[docs/architecture.md](docs/architecture.md); deliberate non-goals are in
[docs/decisions.md](docs/decisions.md).

## Development

Requirements: Node.js >= 22.13 (Dóru uses the built-in `node:sqlite`) and npm.
The TypeScript dev helper scripts run through Node's type stripping and need
Node 24 or later.

```sh
npm install
npm run dev           # run the desktop app in dev mode
npm test              # unit tests (vitest)
npm run typecheck     # strict TypeScript across all workspaces
npm run lint          # Oxlint (type-aware, zero warnings)
npm run format:check  # Oxfmt formatting check
npm run lint:css      # Stylelint for app and website CSS
npm run build         # production build (electron-vite)
npm run e2e           # Playwright end-to-end suite against the built app
npm run gallery       # component gallery for the shared UI library
npm run site:dev      # the VitePress website
```

CI also runs the localization guard (`npm run check:nls`), schema drift check
(`npm run check:schemas`), third-party notices check
(`npm run check:notices`), unused-code guard (`npm run check:unused`), and
website i18n check (`npm run check:site-i18n`).

### Component gallery

`npm run gallery` starts the component gallery at
[http://localhost:6006](http://localhost:6006). Demos live next to their
components in `packages/ui/src` (`*.demo.tsx`): atoms, patterns, and domain
components. Every shared component should have a demo that shows its relevant
sizes, variants, and states.

The gallery toolbar switches between bundled themes, dark/light mode, and all
17 UI locales. To preview themes from a running app profile as well, point
`DORU_USER_DATA` at that profile:

```sh
DORU_USER_DATA="<app user-data directory>" npm run gallery
```
