# Data, privacy, and backups

## What stays on your machine

Your data is a plain file — and it stays yours. Dóru has no accounts, no
cloud backend, no telemetry, no analytics, and no update checks. Nothing is
uploaded anywhere unless *you* configure a remote AI provider or open content
from the network:

- **AI provider.** Messages and the tree records the assistant retrieves
  through its tools are sent to the provider you configure. Local providers
  (Dóru AI, Ollama, LM Studio) run on your computer; Dóru AI downloads its
  model once from Hugging Face when you press **Download** and works fully
  offline afterwards.
- **Remote media.** Adding media **From link**, or opening a GEDCOM file with
  `http(s)` media URLs, downloads those images from the network. Failed
  downloads stay as external references with a placeholder image.
- **ACP agents.** An ACP agent is an external program you configure; its own
  network activity is outside Dóru's control.
- **Project files.** The `.doru` file is a plain SQLite database and is not
  encrypted. API keys are stored in `secrets.json` in the app data directory
  with mode `0600`, as plain JSON rather than in an encrypted keychain. Protect
  the project and the data directory accordingly.

## Where data lives

A project consists of the `.doru` file and an optional `media/` folder next to
it. The app data directory holds global files (the table of paths is in
[Configuration files](configuration.md)):

- `settings.json` — explicit settings overrides.
- `secrets.json` — API keys for AI providers (mode `0600`).
- `themes/` — your theme files.
- `models/` — the downloaded Dóru AI model.
- `sessions/` — chat sessions, one hash-named folder per project containing
  `index.json` and one `.jsonl` transcript per session.
- `recent.json` — recent projects (and macOS security-scoped bookmarks).
- `session.json` — the open project windows restored on launch.
- `doru.log` and `doru.old.log` — logs.

An imported GEDCOM project lives in a temporary folder until you save it for
the first time; it cannot be backed up as a `.doru` file before that save. A
renamed or moved project gets a new path, so its old chat sessions are no
longer associated with it and should be backed up separately if you need
them.

## Backing up and restoring

To back up a project, stop every process that can write to it — close it in
Dóru and stop any MCP clients or ACP agents using it — then copy the `.doru`
file and the `media/` folder next to it. That's all there is. Restoring is
copying the `.doru` file and the `media/` folder back while the project is
closed and no other writers are running.

Because the project is a SQLite database with a rollback journal, a crash can
leave a journal beside it. Open the project once in Dóru so SQLite can recover
any leftover journal, then close it before copying or restoring. If the
project cannot be opened, move the damaged `.doru` file and any leftover
journal out of the way before restoring a backup.

Before version 1.0, the project schema changes without migrations: a `.doru`
file written by another build is refused rather than upgraded. Keep backups
tied to the build that created them; the same is true for GEDCOM import,
which maps data into the current model and can drop fields the model does not
represent.

## Syncing between machines

Dóru has no built-in sync engine — projects are plain files, and keeping them
in sync is your job: iCloud Drive, Dropbox, rclone, rsync, a USB stick,
whatever you prefer.

One caveat: the `.doru` file is a SQLite database, and live-syncing an **open**
project with a file-sync tool can copy the file in a half-written state and
corrupt it. The safe practice is: close the project (or the app) and stop any
other writers before syncing. A cleanly closed project with no other writers
can be copied safely. After a crash, open the project once in Dóru so SQLite
can roll back any leftover journal, then close it before copying. If the
project cannot be opened, move the damaged `.doru` file and any leftover
journal out of the way before restoring a backup.

The `.doru` file is binary and changes on every write, so a version-control
history will contain binary diffs rather than readable ones; commit it while
the project is closed, and remember that schema changes between builds can
make an older file unreadable.
