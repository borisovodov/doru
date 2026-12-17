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

![Dóru screenshot](assets/screenshot.png)

## Features

- **Local-first.** A project is a single `.doru` file (SQLite); photos live in
  a `media/` folder next to it. Nothing is hidden, and Dóru has no cloud
  service. Back up by copying a folder.
- **AI-native.** The whole app is AI-native. Dóru AI, the built-in assistant,
  runs locally and offline — no account needed. Or connect Ollama, LM Studio,
  an OpenAI-compatible endpoint, or an ACP agent.
- **The whole tree, one canvas.** Ancestors above and descendants below the
  focus on one zoomable canvas. Add people in place and open full editors for
  dates, sources, and notes.
- **Records and evidence.** People and families, events and facts, dates with
  calendars, places, sources and citations, repositories, contacts, tasks, and
  media — all edited in the app.
- **Private by design.** No accounts, no cloud, no telemetry. Nothing leaves
  your machine unless you say so.
- **Themes.** Nine built-in themes — from One Dark to Rosé Pine — each with
  dark and light palettes that follow your OS appearance.
- **Cross-platform & 17 languages.** Runs on macOS, Linux, and Windows. The
  interface is fully localized — from English and Russian to Japanese and
  Simplified Chinese.
- **Open source.** The entire app is MIT-licensed: free for any use,
  modification, and redistribution. Full source in the open — no proprietary
  parts, nothing held back.

## Installation

Dóru is installed through the app stores and package managers of your
platform. See the [installation guide](https://doru.family/docs/installation)
for step-by-step instructions.

## Documentation

See the [user documentation](https://doru.family/docs/) for tree editing,
records and evidence, AI providers and chat, MCP/ACP setup, configuration,
backups, and troubleshooting.

## Development

Requirements: Node.js >= 24.21 (the Node.js version bundled with Electron
44.7.2, including `node:sqlite` defensive mode) and npm.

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

---

The name comes from Proto-Indo-European _\*dóru_ — “tree”.
