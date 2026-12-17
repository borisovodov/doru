<p align="center">
  <img src="apps/desktop/build/Icon-256@1x.png" alt="Dóru icon" width="112" />
</p>

# Dóru

**Genealogy for the AI era.**

[![CI](https://img.shields.io/github/actions/workflow/status/borisovodov/doru/ci.yml?branch=main)](https://github.com/borisovodov/doru/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/borisovodov/doru/badge.svg?branch=main)](https://coveralls.io/github/borisovodov/doru?branch=main)

A desktop app for your family tree. Your tree lives in a plain folder on your
disk, works fully offline, and is driven by AI agents — through the built-in
chat or any MCP/ACP client.

Dóru is genuinely open source: the entire app is released under the
[MIT license](LICENSE.md) — free for any use, modification, and
redistribution, with no proprietary parts and nothing held back.

The name comes from Proto-Indo-European _\*dóru_ — “tree”.

![Dóru screenshot](assets/screenshot.png)

## Highlights

- **Local-first — your data stays yours.** A project is a single `.doru`
  file (a SQLite database); photos and scans live in a `media/` folder next
  to it. Nothing is hidden; everything is editable by hand or by agents.
  There are no accounts, no cloud, no telemetry: nothing leaves your machine
  unless you configure an AI provider — and then the chat messages and the tree
  records the assistant retrieves through its tools are sent to that provider.
- **Genuinely open source.** The whole app is MIT-licensed: free to use,
  modify, and redistribute, for any purpose. What you run is what is in the
  repo — no source-available bait, no proprietary parts.
- **AI-native.** Dóru AI, the built-in assistant, runs entirely on your
  machine — no account, no internet. Dóru is also an MCP server — run
  `doru --mcp-server <project>` and any MCP client (Claude Desktop, Cursor)
  can query and edit your tree through `tree_query`, `tree_get`, `tree_stats`,
  `person_add`, `person_update`, `tree_add_relative`, `family_get`,
  `family_update`, `fact_add`, `fact_update`, `fact_delete` — and an agent
  chat built into the UI: a step-by-step wizard
  sets up the provider (Ollama and LM Studio locally, custom
  OpenAI-compatible endpoints, or ACP agents; cloud presets return one by
  one), and keys are stored in the OS keychain.
- **Workbench-style UI.** Activity bar, sidebar, tabs, editor area, panel,
  themes, and an in-app settings page.

## Features

### Genealogy

- **Interactive tree canvas** — the tree tab is one zoomable canvas with
  ancestors above and descendants below the focus, focus navigation,
  search-to-jump, and window-level Back/Forward history. Cards show an avatar,
  years, sex and line marks, and notes/sources/media badges.
- **Editing on the canvas** — add children, spouses and parents, rename and
  delete; the full editor
  (names, sex, birth/death dates with a quality marker — *exact / about /
  before / after* — plus a free-text form for dates that do not map to
  Gregorian) opens as a tab. Every action is one undoable step.
- **Persons** — the People sidebar lists everyone; click a person to focus
  the canvas and open their editor.
- **Families** — the Families view lists every family; open a family card from
  the list or a union line on the canvas to add existing people as partners
  or children, remove members, or delete the family.
- **Sources and notes** — attach a source (title and author) as a citation or
  reuse an existing one; keep free-form research notes on any person.
- **Undo/redo** — every change made in the app, including whole GEDCOM imports
  and edits made by in-process chat tools, can be undone (`Cmd+Z` /
  `Shift+Cmd+Z`, Ctrl on Linux/Windows). External MCP helpers and ACP-backed
  chat or agent runs write through a separate `--mcp-server` helper process,
  so their edits have their own history and are not restored by desktop
  undo/redo.

### Import and export

- **GEDCOM 5.5 / 5.5.1 import** and **GEDCOM 7.0 export** (plus `.gdz`
  archives). Hundreds of vendor tags from real-world software are recognized
  and imported where the tree model supports them.
- **Tabs** — a project opens in its own window, and entities (persons, the
  tree editor, settings) open as tabs inside it. Recent projects are listed on
  the start page, open project windows are restored on launch, and
  `doru://open?path=…` links or double-clicked `*.doru` files open in the
  running app.

### AI and agents

- **Built-in assistant** — Dóru AI runs entirely on your machine: downloaded
  once, no account, no internet needed. It is the default provider on a fresh
  install.
- **In-app chat** — the agent reads and edits the tree with built-in tools:
  `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`,
  `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`,
  `fact_delete`.
- **Any provider** — presets for Ollama, LM Studio, custom
  OpenAI-compatible endpoints, and ACP agents; a step-by-step wizard walks
  through the setup and fetches the model list for local providers; API keys
  are stored encrypted in the OS keychain.
- **MCP server mode** — run `doru --mcp-server <project>` and any MCP client
  (Claude Desktop, Cursor) can query and edit your tree; ACP agents are
  supported too.

### Settings and themes

- **Settings page** — providers, models, themes and more, all configured in
  the app.
- **Themes** — nine built-in themes (Dóru, One Dark, GitHub, Solarized,
  Gruvbox, Catppuccin, Ayu, Rosé Pine, Everforest), each with dark and light
  palettes that follow the OS appearance; styled entirely through CSS custom
  properties.
- **17 languages** — the UI always follows the operating system language.

## Installation

Dóru is installed through the app stores and package managers of your
platform. See the [installation guide](https://doru.family/docs/installation)
for step-by-step instructions.

## Documentation

See the [user documentation](https://doru.family/docs/) for tree editing,
AI agents, themes, and troubleshooting.

## Development

Requirements: Node.js >= 24.21 (the Node.js version bundled with Electron
44.7.2, including `node:sqlite` defensive mode) and npm.

```sh
npm install
npm run dev          # run the desktop app in dev mode
npm test             # unit tests (vitest)
npm run typecheck    # strict TypeScript across all workspaces
npm run build        # production build (electron-vite)
npm run e2e          # Playwright smoke test against the built app
npm run gallery      # component gallery for the shared UI library
npm run site:dev     # the VitePress website
```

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
