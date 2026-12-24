# Troubleshooting

## Projects and files

- **A `.doru` project from an older build refuses to open** — before 1.0 the
  project schema changes without migrations, so files written by another build
  are not understood. Open the project in the build that created it, or
  restore a backup made with the current build. The reason is shown in the
  error dialog and written to the log.
- **A project cannot be opened after a crash** — move the damaged `.doru`
  file and any leftover journal (`*.doru-journal`) out of the way and restore
  a backup. Opening the project once in Dóru lets SQLite roll back a harmless
  leftover journal. See [Data, privacy, and backups](data-backups.md).
- **Recent project is gone** — a recent entry whose file can no longer be
  read is removed silently; when opening from the file picker fails, the error
  dialog is shown. Check that the file still exists and is readable.
- **A GEDCOM file does not open** — open it from the file manager or with a
  `doru://open?path=…` link. Only `.doru`, `.ged`, and `.gdz` files are opened
  directly; other extensions are ignored.

## AI providers and chat

- **“The AI provider is not configured. Open Settings to set it up.”** —
  open Settings (gear icon in the activity bar) and choose a provider. For
  Dóru AI press **Download**; for Ollama or LM Studio start the local server,
  fetch models, and choose a model; for a custom endpoint enter the base URL
  (and key if needed); for ACP enter the agent command.
- **Dóru AI cannot be downloaded** — check the connection and free disk space
  (the model is about 6 GB). The download resumes where it stopped. On a
  computer with less than 16 GB of RAM the Download button is disabled. If the
  completed file fails its integrity check, try the download again; use
  **Remove model** to delete a broken copy.
- **“Dóru AI is not downloaded yet”** — download the model in Settings, or
  choose another provider.
- **Ollama or LM Studio connection fails** — select the preset and check that
  the local server is running at its default address (`http://localhost:11434/v1`
  for Ollama, `http://localhost:1234/v1` for LM Studio). Press **Fetch models
  from the provider**; no API key is needed.
- **The provider rejects the API key, the model, or the address** — check the
  key, model name, and base URL in Settings; use **Test connection** to check
  the configuration.
- **An ACP agent does not start or does not respond** — check the **Agent
  command** and **Arguments** in Settings. The command must be executable, and
  the handshake must finish within a minute. Errors are shown in the chat and
  written to the log.
- **The agent changed something I did not want** — undo it with `⌘Z` /
  `Ctrl+Z` for in-app chat providers. ACP agent and external MCP client edits
  cannot be undone from the window; see
  [MCP server and external agents](mcp.md).

## Settings and themes

- **`settings.json` was reset** — a syntax error or an unknown key makes Dóru
  replace the file with the empty template and log a warning. Recreate your
  settings; use the schema at `https://doru.family/settings.json` for
  validation. See [Configuration files](configuration.md).
- **My theme disappeared or does not apply** — check that the file is plain
  JSON (no comments), matches the theme schema, and has a `.json` extension.
  Invalid theme files are skipped and logged; check the log with **Open log
  file** in Settings. See [Themes](themes.md).

## Media

- **Adding a photo does nothing** — Dóru accepts only JPEG and AVIF images
  from your computer, up to 100 MB and 100 megapixels; animated AVIF files are
  rejected. Unsupported files are logged and skipped.
- **Adding media from a link fails** — use a direct `http(s)` link to a JPEG
  or AVIF image. Failed downloads and unsupported content are rejected with an
  error.
- **A photo is missing from the project folder** — media files live in
  `media/` next to the `.doru` file. Restore them from a backup; a media
  record whose file is gone shows a placeholder.
- **Undo did not restore a deleted photo file** — undo restores the database
  record, but a deleted local file copy is not restored. Restore it from a
  backup.

## Logs and reporting a problem

Open the log with **Settings → Diagnostics → Open log file**. The log lives at
`doru.log` in the app data directory, rotates to `doru.old.log` at 5 MB, and
uses `warn` verbosity by default; set `DORU_LOG_LEVEL=trace|debug|info|warn|error`
to get more detail.

When an external tool fails (for example an ACP agent that does not start or
answer), the log includes a bounded tail of its diagnostic output even at the
default level; `DORU_LOG_LEVEL=debug` records the full stderr stream. MCP
server diagnostics go to standard error for external clients, and a helper
started from chat also appends warnings and errors to `doru.log`. Logs may
contain file paths and tool output, so review them before sharing.

If the problem persists, report it with the steps to reproduce, the app
version from **Settings → About**, and the relevant log lines at
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
