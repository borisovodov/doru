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

- **Tree canvas** — a zoomable canvas around the focus person, showing
  ancestors, descendants, siblings, spouses, and family lines. Add relatives
  in place, refocus by double-click or from the People sidebar, and move
  through one window-level Back/Forward history.
- **Records** — structured names, events and facts with calendars and regional
  date formats, places, private addresses, contacts, sources and citations,
  repositories, tasks, and a media library for JPEG/AVIF files and links with
  titles, dates, and main photos.
- **Editing** — existing records autosave on field blur; new records are
  written when you confirm them. Every tree edit made in the window is
  undoable, except GEDCOM imports and project creation; ACP and external MCP
  helper edits are not restored by desktop undo.

### Projects, windows, and GEDCOM

- **Projects and tabs** — one `.doru` file per project with an optional
  `media/` folder next to it. Each project opens in its own window and tabs
  cover people, families, facts, sources, places, repositories, tasks, media,
  settings, and notices. Open windows are restored on launch, recent projects
  are listed on the start page, and tabs stay alive and can be reordered.
- **Files and links** — file associations for `.doru`, `.ged`, and `.gdz` plus
  `doru://open?path=…` links. GEDCOM 5.x/7.0 and GEDZIP imports create an
  untitled project that is saved as `.doru`; the mapping into Dóru's model is
  intentionally lossy. Before 1.0 the schema changes without migrations, so a
  `.doru` file from another build is refused.

### AI and agents

- **Agent Chat** — the built-in chat panel with per-project sessions, streaming
  replies, Stop, Markdown, tool steps, and copy. The agent reads and edits
  persons, names, families, and facts through the shared tool set.
- **Providers** — Dóru AI (the bundled offline assistant; ~3 GB model
  download, 8 GB RAM), Ollama, LM Studio, a custom OpenAI-compatible endpoint,
  and ACP agents. API keys live in `secrets.json` (mode `0600`, plain JSON,
  not encrypted).
- **MCP server** — `doru --mcp-server /path/to/project.doru` exposes the same
  tools headlessly over stdio to external MCP clients and ACP agents, with
  concurrent access and live reload in open windows.

### Settings, themes, and localization

- **Settings** — one tab for AI provider setup, themes, diagnostics (the log
  file), and About/third-party notices. `settings.json` is validated JSONC and
  can be edited live.
- **Themes and languages** — nine built-in themes with dark and light palettes
  that follow the OS appearance, user theme files watched live, and 17 UI
  languages with regional date formatting that follow the OS.

## Installation

Dóru is installed through the app stores and package managers of your
platform. See the [installation guide](https://doru.family/docs/installation)
for step-by-step instructions.

## Documentation

See the [user documentation](https://doru.family/docs/) for tree editing,
records and evidence, AI providers and chat, MCP/ACP setup, configuration,
backups, and troubleshooting.

## Development

Requirements: Node.js >= 22.13 (Dóru uses the built-in `node:sqlite`) and npm.
The TypeScript dev helper scripts run through Node's type stripping and need
Node 24 or later.

```sh
npm install
npm run dev              # run the desktop app in dev mode
npm test                 # unit tests (vitest)
npm run typecheck        # strict TypeScript across all workspaces
npm run lint             # Oxlint (type-aware, zero warnings)
npm run format:check     # Oxfmt formatting check
npm run lint:css         # Stylelint for app and website CSS
npm run build            # production build (electron-vite)
npm run e2e              # Playwright end-to-end suite against the built app
npm run gallery          # component gallery for the shared UI library
npm run site:dev         # the VitePress website
npm run check:nls        # localization guard
npm run check:schemas    # schema drift check
npm run check:notices    # third-party notices check
npm run check:unused     # unused-code guard
npm run check:site-i18n  # website i18n check
```
