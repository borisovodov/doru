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

The name comes from Proto-Indo-European _\*dóru_ — “tree”.

![Dóru screenshot](assets/screenshot.png)

## Features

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
