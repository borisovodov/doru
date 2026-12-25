# Architecture Notes

The "why" behind choices that are not obvious from the code itself. For
decisions about what we deliberately do **not** build, see
[decisions.md](decisions.md).

## Project format

- The project **is a single `.doru` file** — a SQLite database branded with
  an app id. Photos and scans are ordinary files in a `media/` folder next to
  it, created on demand (its absence is normal).
- The file's name is the project's name. Moving or renaming the file moves or
  renames the project.
- The `.doru` file is SQLite with:
  - `journal_mode=DELETE` — WAL would leave `-wal`/`-shm` sidecars next to a
    "document" file and invites file-sync corruption;
  - `application_id = 0x444F5255` ("DORU") — brands the file so it is
    recognizable even in a generic SQLite browser;
  - `user_version` — the schema migration counter;
  - `foreign_keys=ON`, `trusted_schema=OFF` and SQLite defensive mode on every
    connection — the file can come from outside, and the schema needs neither
    triggers nor views nor extensions;
  - concurrent opens — the GUI, MCP server helpers and ACP agents can hold
    the file open at once. Open-time writes (`application_id`,
    `journal_mode`) run only when they differ and only after the file's
    identity is validated, and a SQLite busy timeout makes a burst of
    concurrent openers queue briefly instead of failing with `SQLITE_BUSY`.
- **Identity is checked before any write.** A file is branded as Dóru only when
  it is a new/empty database (`application_id = 0`, `user_version = 0`,
  `page_count = 0`); a Dóru file with `user_version = 0` is an interrupted
  creation and gets its schema. A foreign SQLite database, an unbranded
  non-empty database and a non-SQLite file are refused with a clear error and
  left byte-for-byte untouched — Dóru never writes to a file it does not own.
- Opening a project is **idempotent**: an existing file opens as-is, a new one
  is created with the latest schema. Two cases fail loudly instead of being
  silently "healed": a corrupted database, and a file whose `user_version`
  differs from the build's schema version (there are no migrations before
  1.0.0, and `CREATE TABLE IF NOT EXISTS` never adds missing columns to an
  old file — the store refuses it with a clear error).
- **Integrity is verified on every open.** SQLite first applies any hot
  rollback journal recovery as part of opening the file, then the store runs
  `PRAGMA quick_check` and refuses to open the project if it reports damage.
  There is no cross-process marker state that an overlapping opener could miss
  or clear too early, and no sidecar files are created next to the database;
  every opener re-checks the database itself. There is no user-invoked
  verification command or automatic repair. Publishing a database that still
  has SQLite recovery sidecars (`-journal`, `-wal`, `-shm`) is refused until
  they are recovered; the check runs again immediately before publishing.
- **Creating and Save As only publish new `.doru` files and never replace an
  existing path.** The new file (or the saved copy of an untitled project) is
  staged next to the destination, `fsync`ed and published without replacement
  (the atomic no-clobber link fails if the path already exists), then the
  directory is synced best-effort; a failure leaves existing files untouched
  and removes the temp file. An existing destination — including one the OS
  save dialog offered to replace — is refused with a clear error. On Save As,
  a `media/` folder is staged first, its directory entries are synced, then
  the destination directory is created exclusively with `mkdir` and the staged
  files are linked into it before the database becomes the commit point (an
  existing destination `media/` fails the save before anything is published).
  If the save fails or is interrupted after media was published, the media
  folder is left in place rather than deleted: another project in the same
  folder may have reused its content-addressed files, so retry with a fresh
  folder. No-clobber publication requires filesystem hard-link support;
  filesystems without it are refused with a clear error rather than falling
  back to an unchecked rename. Because Dóru never replaces existing project
  files, its own operations never detach an open GUI, MCP or ACP connection
  from the database inode; external tools that replace a file behind Dóru can
  still leave such connections on the old inode, so stop them before doing so.
- The field-level table reference, domain diagrams, and the attachment/date
  conventions are in [db-schema.md](db-schema.md).

## Privacy

- The app makes no network calls on its own: no accounts, no cloud backend,
  no telemetry, no analytics, no update checks. The only network activity is
  what the user explicitly configures — an AI provider in Settings. Model
  lists are fetched only from endpoints the user configured: automatically
  for local ones (localhost — Ollama, LM Studio), by an explicit button press
  for anything else.
- AI provider keys are entered only in the Settings UI and stored encrypted
  via the OS keychain; the plaintext never sits in a file.
- Tree data leaves the machine only when the user configures a remote AI
  provider or exports a project. With a remote provider, chat messages and the
  tree records the assistant retrieves through its tools are sent to that
  provider; an explicit export leaves the machine when the user saves it. This
  guarantee is load-bearing for the product — see the Monetization decision in
  decisions.md.

## Mutations

- Every change goes through **ops** (command pattern with inverse), giving a
  single path for undo/redo and (potentially) sync. SQLite is
  the single source of truth; the in-memory `GenealogyDocument` exists only as an
  import/export DTO.
- **One tree data path.** `@doru/domain` owns the record shapes, text
  normalizers, allowed-value tables, structural validators (dates, media
  paths, crops, place coordinates), the attachment target policy and the
  structured `GenealogyError` (`code`, optional `field`, `params`); it stays
  pure and renderer-safe. `@doru/core`'s `GenealogyService` — built by
  `createGenealogyService(store, { onWrite? })` — is the only public read/write
  facade: every command normalizes its input, validates the complete final
  record and all cross-record invariants before writing, and applies ops
  inside a transaction; every read goes through its query methods. The
  facade ignores caller-supplied `createdAt`/`updatedAt` on ordinary
  create/update commands and sets them itself; only bulk import (and undo
  restore) accepts explicit integer timestamps with
  `updatedAt >= createdAt`. A no-op update neither moves `updatedAt` nor adds
  an undo step. Duplicate SQLite constraints are mapped to the same domain
  error codes as the pre-checks. Adapters (IPC, agent tools, GEDCOM mapping)
  only map arguments and results; UI forms may reuse the domain validators
  for advisory state but do not own a second copy of the rules.
- **Store boundary.** `@doru/store` owns SQLite, the repositories, ops and
  `OpQueue`; its root entry exposes only the file-level classes and types
  (`GenealogyStore`, `ProjectOpener`, `RecentProjects`, `IFileSystem`, schema
  constants). The repository, ops and `OpQueue` are exported from
  `@doru/store/internal`, imported only by `@doru/core` (and test fixtures).
  The store contains no product rules: SQL constraints remain the last line
  of defense.
- **GEDCOM is a converter, not a bypass.** `@doru/gedcom-mapping` reads and
  writes through `GenealogyService` only. Bulk import is one transaction with
  no undo entries and no import-only validation exceptions. The mapper
  canonicalizes representable values (sex → `U`, name types → `aka`, child
  relations → the allowed enum or absent, task status/priority and dates via
  the domain helpers) and drops unrepresentable/broken fragments before the
  facade with `droppedStructures`/`droppedFacts` counters (invalid dates,
  unknown fact types, non-standard citation quality, empty notes/tasks/
  contacts/addresses/repositories, broken family references, unresolved-local
  media; external URLs remain valid paths). A parent cycle rejects the whole
  import. Place coordinates are accumulated in memory and only a complete
  valid pair is emitted. Export reads only the facade read API.
- **Place coordinates** obey one model invariant independent of the UI flag:
  both axes are finite and in range (`latitude` −90…90, `longitude`
  −180…180), or both are absent. The facade rejects a partial/invalid pair on
  every write. When `PLACE_COORDINATES_VISIBLE` is false the editor hides the
  fields and never blocks saving; a stored valid pair survives text edits.
  When true the editor shows the fields, accepts comma decimals, requires a
  complete valid pair and allows clearing both.
- Existing entity editors **autosave when a field loses focus**: the tab
  compares the draft with the persisted record, coalesces field-to-field
  movement, and skips the explicit Create/Delete controls. There is no Save
  button once an entity exists. A new entity is never autosaved — it is
  written only when the user presses **Create**. A draft that fails
  required-field validation is never written: the field shows the error, and
  closing the tab discards the invalid draft instead of blocking.
- Repository transactions are **reentrant** (SQLite cannot nest `BEGIN`):
  outer op transactions can freely call repository methods that use their own
  transaction.
- Every family write validates all participant ids exist, are unique, stay
  within the two-partner limit, use known child relations and do not create a
  parent cycle; the facade rejects dangling members with `not-found` before
  the store writes, and SQL foreign keys remain the last line of defense.
- Person search is a temporary **in-memory substring scan** over the stored
  name fields; the dedicated search layer (index, ranking, query syntax) is not
  built yet. An empty query lists persons without searching.

## Media

- File bytes live in the `media/` folder next to the `.doru` file; a `media`
  row stores one project-relative path or one external URL, its title, its
  historical date, and the `media_link` rows that attach the card to its
  targets. The main process validates every local path against `media/` before
  it reads or deletes a file. Other historical media fields and technical
  facts (MIME, size, dimensions) are not persisted; MIME, size and image
  dimensions are derived from the file at read time.
- New media accepts only JPEG and AVIF input. JPEG is decoded, auto-oriented
  and stored as an AVIF copy; AVIF is validated and stored byte-for-byte.
  Every ingress path (the add dialog, local GEDCOM files, GEDZIP entries and
  remote URLs) runs the same ingest: the format is detected from the bytes and
  checked by a decoder, so renaming a PDF or PNG cannot pass as an image. A
  remote URL is judged by its Content-Type and bytes, never by its extension.
  Unsupported files are logged and skipped.
- New project files are content-addressed: the file name is the first 32 hex
  characters of the SHA-256 of the stored AVIF plus `.avif`. Identical bytes
  therefore share one file, and several `media` rows may point at the same
  path. Deleting a row removes the file only when no other row references it.
- The media add control offers a file picker and a direct link. URL media is
  downloaded by the main process with the same content-type and byte checks
  as remote GEDCOM media, then stored as a normal content-addressed AVIF copy;
  the source URL is not persisted on the media record.
- The renderer's `isImagePath` is a display capability, not the ingest policy:
  it accepts the stored AVIF format used for local media; remote URLs keep
  their own extension in the path and render as external placeholders when no
  local preview exists. TIFF and HEIC are not accepted for new media at this
  stage.
- A media record can be linked to several targets or to none. Detaching a
  link leaves the record in the library; only an explicit delete removes the
  record and its file copy. Deleting a target removes only that target's
  links and keeps a media record that has no links left. Removing a file copy
  is deliberately not undoable, so undo restores the database rows but not
  bytes that were deleted from disk. Attachments on a media card target
  `media`; a `media_link` carries only its crop, primary flag and own
  creation/edit instants, and no attachments. There is no separate file
  attachment target.
- `target_type`/`target_id` attachments (notes, citations,
  contacts, media links) are polymorphic and
  keyed by UUID. Every op that deletes or removes a target cleans its
  attachment rows; the matching inverse restores the captured snapshot.
  A citation never targets a task, another source, or a repository: a source
  backs a genealogical assertion, a task is a work item that asserts nothing,
  and a source or repository is a record rather than an assertion. Contacts
  are likewise limited to the targets GEDCOM carries them for: person, fact
  and repository. Address contacts are hoisted onto their owner, because an address
  is a postal container rather than a contact owner. A note is a leaf
  annotation owned by exactly one record, so citations, media links,
  and tasks may not point at one. GEDCOM shared notes are copied
  per target on import; export writes every note as an inline `NOTE` and never
  emits `SNOTE`. GEDCOM `NOTE.SOUR`/`SNOTE.SOUR` is parsed by the format package
  but dropped by the tree mapping. Tasks are shared through `task_link`:
  deleting one target removes only its link, never the task or its attachments.

## GEDCOM

- GEDCOM parsing and serialization live in the dedicated `@doru/gedcom`
  package (GEDCOM 5.5.1, GEDCOM 7.0, GEDZIP; the GEDCOM 5.5.5 vocabulary
  parses on 5.x import), kept free of `@doru/*` imports and Electron; its
  only runtime dependency is the pure-TypeScript zip layer `fflate`. The
  format package itself stays storage-free.
- The GEDCOM-to-tree and tree-to-GEDCOM mapping lives in
  `@doru/gedcom-mapping`: it is the single place where the wire model and the
  tree model meet, and it reads and writes the tree through `@doru/core`
  (`GenealogyService`), never through the store repository. `@doru/gedcom`
  remains independent; the dependency points from the mapping package to the
  format package and core, never the other way around. The mapping is
  intentionally lossy: fields the tree model does not represent are dropped
  and counted, and the import writes the transformed tree in one facade
  transaction. The format package, not the tree database, owns wire-level
  fidelity.
- The app registers `.ged`/`.gdz` file associations (next to `.doru`) and
  routes every opened file by extension. Opening a GEDCOM file imports it
  into a new **not-yet-saved project**: the data lives in a temporary
  `.doru` store under the OS temp directory, keyed `untitled:<uuid>`, and
  the window shows the imported file's name with an unsaved marker. The
  first save asks for a `.doru` location, moves the store and media folder
  there and rebinds the window to the real path; from then on the project
  autosaves like any other. Save As owns the untitled runtime while it runs;
  if its window closes before the save finishes and the save is refused or
  fails, the abandoned runtime and temporary files are released rather than
  retained for recovery.
- **Media** follows the project-folder rule: GEDZIP bytes are written to
  the project's `media/` folder during import, and plain GEDCOM `FILE`
  paths are copied when the referenced file is reachable. Plain `http(s)`
  URLs are downloaded silently with size, timeout and private-address limits;
  failed downloads stay external references in the database and render as a
  generic placeholder. A multi-FILE `OBJE` is split into one file card per
  `FILE`; `TRAN` is ignored. The bytes are never stored in SQLite.
- Export happens in the Export tab, which offers **GEDCOM 7.0 (`.ged`)** and
  **GEDZIP (`.gdz`)**. GEDZIP bundles the managed media files; `.ged`
  keeps only their paths. The save dialog opens only after the user
  confirms the format in the tab.

## Localization

- The message **key is the English source string**; bundles are typed against
  the English bundle, so a key missing from `en` is a compile error ("add
  English first"), and a missing translation silently falls back to English.
- Keys are resolved statically: call sites pass a literal `MessageKey` or a
  value from a typed `Record<Union, MessageKey>` map. `check:nls` rejects
  interpolated template literals passed directly to `nls.t`, keys with no
  TypeScript or TSX reference (prune them with `npm run fix:nls`), hardcoded
  JSX text/attributes, and raw string literals passed to main-process `show*`
  helpers or Electron dialog calls. Test and demo references
  count because they are typed against `MessageKey`; the check proves a
  compile-time reference, not runtime UI usage.
- `resolveLocale` maps OS locales onto the 17 shipped bundles: exact match →
  `zh-hans`/`zh-hant` scripts → language-base mapping (`pt` → `pt-br`,
  `zh` → `zh-cn`) → `en`.
- The UI locale always follows the OS; see decisions.md.
- Regional preferences that `Intl` reads from a full locale — the first day
  of the week, the numeric date order and separator — come from the OS locale
  (`app.getSystemLocale()`), not from the reduced UI bundle language. The
  renderer receives it through `app:about` at startup, so an English UI in a
  Monday-first or day-first region still starts its calendar on Monday and
  formats GEDCOM date text in that region's order. The macOS `@rg` region
  override is folded into the region's main language, because `Intl` ignores
  the suffix and would otherwise keep the English month-first pattern.
  The canonical calendar tables, date validation, date-text parsers and the
  regional date-bound formatter live in the dependency-free `@doru/domain`
  package; local wall-clock/calendar helpers live in the dependency-free
  `@doru/date-text` package, and `@doru/ui` keeps the thin wrappers that read
  the system locale from `@doru/platform`.

## AI and agents

- **MCP server** is a separate pure-Node entry (`out/main/mcp.js`) run by the
  installed binary in Node mode (`ELECTRON_RUN_AS_NODE=1`), not as an Electron
  main process: no Chromium, no browser profile, fast startup, clean stdio on
  every platform. It opens the `.doru` file directly through the domain
  packages, so any number of clients can serve the same tree concurrently and
  alongside an open window; stdout carries JSON-RPC, logs go to stderr. ACP
  agents get the same entry as their MCP server. On AppImage and Flatpak,
  where the mounted resource path is not stable, the desktop startup stages
  the self-contained bundle in the user data directory for external clients.
- **Undo scope**: undo/redo history is an in-memory `OpQueue` owned by one
  runtime process. In-process chat tools share the desktop runtime and their
  edits can be undone from the window. ACP-backed chat and external MCP/ACP
  agents run through a separate Node MCP process with its own queue, so their
  committed edits are visible to the desktop through the file watcher but are
  not restored by desktop undo/redo. The process-local undo limitation is
  tracked in issue #312.
- **ACP** (Agent Client Protocol): Dóru passes its own Node MCP entry —
  spawned with `ELECTRON_RUN_AS_NODE=1` — to the agent in `session/new`, so
  agents get the full tool set without a separate protocol for tree access;
  the agent's `session/request_permission` requests are auto-allowed for now.
- **Runtime**: the agent loop is powered by the Vercel AI SDK (`streamText`
  with tools and step-count stop); text streams to the chat as deltas, tool
  activity lands in the transcript as steps, and a Stop button aborts the run
  through an `AbortSignal`. Anthropic uses `@ai-sdk/anthropic`;
  everything else speaks the OpenAI-compatible chat dialect through
  `@ai-sdk/openai-compatible`.
  The wire dialect is derived from the provider registry, not stored in
  settings. The toolset comes from a single shared definition list
  (`doruTools` in the Node-only `@doru/agent-tools` package), which feeds both
  the in-app AI SDK tools and the MCP server.
- **Chat sessions**: Dóru owns every conversation — transcripts live as JSONL
  files under `<userData>/sessions/<projectKeyHash>/` (never inside the
  `.doru` document; chat is not family data). The Node-only
  `@doru/chat-store` package owns the JSONL transcripts and the per-project
  `index.json`; the main process only roots it at `<userData>/sessions`. The
  transcript is the single source of truth for every provider: models get it
  replayed as message context each turn, and an ACP agent gets a fresh agent
  session with the transcript replayed into it whenever the user switches
  chat sessions — no `session/resume` bookkeeping. The panel header lists
  sessions with auto-generated titles plus new/delete.
- **Model catalog**: `@opencode-ai/models` (the official models.dev package)
  ships the offline snapshot — provider lists, pricing, limits, capabilities
  and reasoning options — curated in `packages/ai/src/catalog.ts`. Providers
  resolve in `packages/ai/src/providers.ts`; a refresh at release time is a
  version bump of that package.
- **Model lists**: catalog providers pick models from the shipped offline
  catalog. Catalog-less providers (Ollama, LM Studio, custom
  OpenAI-compatible endpoints) walk a Settings wizard: a fetch button pulls
  the list from the provider's own endpoint and the pick becomes a dropdown;
  local providers also auto-fetch when Settings opens or the provider
  changes. The fetched list is the truth — a saved model missing from it is
  replaced by the first entry and persisted; a failed or empty fetch never
  touches the saved settings.
- **Providers**: Dóru AI (the bundled offline assistant), Ollama, LM Studio, a
  custom OpenAI-compatible endpoint, and ACP. Cloud presets (OpenAI,
  Anthropic, Gemini, OpenRouter, DeepSeek) are temporarily unlisted while they
  are rebuilt one by one.
  `settings.json` records the active provider id plus per-provider entries
  (model, base URL, reasoning level, ACP command/args) keyed by provider id —
  only the active provider's entry is used, so switching restores each
  provider's own setup. Defaults resolve in `ai-settings.ts`; the default
  provider is `doru`.
- **Dóru AI (local assistant)**: the default provider runs a bundled
  llama.cpp engine entirely on the machine. The model is a single curated
  GGUF (Qwen3.5-9B Q4_K_M, pinned by SHA-256, license and size in
  `packages/ai/src/local-models.ts` — the choice is gated by the eval suite
  in `scripts/eval-ai`, see decisions.md). The renderer drives the download
  (resumable, verified, in `<userData>/models/`) through
  `local-model.ts` + IPC; `configured` for `doru` simply means "model
  installed", and machines below the 16 GB manifest floor get a disabled
  button. The Node-only `@doru/llama` package owns the `LlamaServer`
  controller (injectable spawner) and the verified downloader: the controller
  lazily starts the engine on a free 127.0.0.1 port, waits for `/health`, and
  stops on quit; the chat resolves the endpoint at run time. The engine binary
  ships in the installers via `extraResources` (pinned release, sha256-verified
  by `scripts/fetch-llama.ts`, which the package scripts run first). The
  sidecar runs with the model's Jinja template enabled (`--jinja`), one
  parallel slot and a 32768-token context. Thinking mode is pinned off for
  the preset at the request level — Qwen3.5 thinks by default and the eval
  gate showed no scenario win at ~2.5x latency — and sampling starts from the
  model card's non-thinking preset with temperature lowered to 0.3 for
  reliable tool dispatch (including `min_p: 0`, since llama-server defaults
  to 0.05), both via `providerOptions` body extras
  (`DORU_CHAT_PROVIDER_OPTIONS`). Tool schemas are strict (unknown fields are
  rejected), mutation replies return structured names with their ids,
  `query_persons` searches every structured name field including the
  patronymic, and fact tools accept a place text that reuses an existing
  place or creates one together with the fact in a single undo step.
- **API keys** are entered only in the Settings UI and stored in
  `secrets.json` (mode 0600) in the data directory, keyed by provider id and
  separate from `settings.json` so sharing settings never leaks keys. No OS
  keychain is involved. Settings changes go through `jsonc-parser` edits so
  the file stays human-readable JSONC.

## Theming

- Cascade: hardcoded baseline palette < selected built-in theme. One theme
  file holds both the dark and the light palette; `settings.json` picks the
  theme (`"theme": "doru"`). The operating system appearance is the only
  authority for light vs dark.
- User themes live in `<userData>/themes/*.json` (the directory is created
  on startup) and override a bundled theme with the same id.
- The Settings page hosts the AI provider section as a step-by-step wizard per
  provider kind — endpoint and key first, then the model (fetched for local
  providers, picked from the offline catalog for cloud presets, typed as a
  command for ACP), then reasoning and the connection test — plus the
  Theme dropdown and an "Open log file" button; picking a theme goes through
  the `theme:set` IPC, which writes `settings.json` — the same path as editing
  the file by hand.
- Built-in themes are single JSON palette files in app resources (`themes/`),
  resolved to CSS custom properties at startup — the same mechanism could
  serve user-installed themes later.
- JSON Schemas for `settings.json` and theme files are generated from the zod
  schemas in `apps/desktop/src/main/schemas.ts` into `apps/website/public/`
  (published at `doru.family/`) — run `scripts/generate-schemas.ts` after
  edits; `check:schemas` (CI) fails when the committed files drift and
  validates the settings template and bundled themes with the same zod schemas.
  The main process also validates at load time: a `settings.json` that fails
  to parse or fails the schema is replaced with the empty template (a warning
  is logged), and an invalid theme file is skipped and hidden from the theme
  list.

## Logging

- **Port and adapters.** Packages and UI code never import `electron-log` and
  never write to the host's stderr. Consumers declare a minimal structural
  `Logger` port (`debug`/`info`/`warn`/`error(message, context?)`): `@doru/ai`
  exports the port types (`packages/ai/src/log.ts`), `@doru/agent-tools`
  declares its own for the MCP surface, and the renderer implements it over
  preload IPC. Each process's composition root owns the adapter and policy:
  main uses `apps/desktop/src/main/log.ts` (`loggerFor`), the headless MCP
  process uses `apps/desktop/src/mcp/log.ts`.
- **One file, owned by main.** Main logs to the console (stderr — stdout
  carries the MCP protocol in server mode) and to `<userData>/doru.log` via
  `electron-log` (appended across runs, rotated at 5 MB). The default
  verbosity is `warn` — quiet on user machines; `npm run dev` raises it to
  `debug` (`import.meta.env.DEV`). `DORU_LOG_LEVEL`
  (trace|debug|info|warn|error) always wins. Main logs uncaught exceptions
  through `uncaughtExceptionMonitor`, so Electron's own handler (dialog and
  process survival) is not replaced by a hard exit; unhandled rejections are
  logged without terminating, and renderer crashes (`render-process-gone`)
  and child-process exits (`child-process-gone`) are recorded. Chat failure
  records also go through `loggerFor('chat')` for redaction. Renderer JS errors and
  renderer log calls reach main through `window.doru.log` →
  `logs:renderer`, where main validates the record, rate-limits it per
  webContents and writes it under the `renderer` scope; a React error
  boundary catches render failures.
- **Redaction and limits.** Main and MCP adapters share pure formatting
  helpers (`apps/desktop/src/main/log-format.ts`): ANSI/control characters
  are stripped, messages and contexts are bounded (4 KB / 16 KB one-line
  records), and known API keys (registered from `secrets.ts`) plus
  token-like patterns (`Bearer …`, `Authorization`, `api_key=`, `token=`)
  are redacted. Renderer context carries only operation ids and error
  name/message/stack, never family data.
- **ACP agents.** `AcpAgentClient` takes a `Logger` and captures the child's
  stderr in a bounded line ring buffer (100 lines / 16 KB, 2 KB per line):
  complete lines stream at `debug` (visible only with
  `DORU_LOG_LEVEL=debug`), while failures (spawn error, unexpected exit,
  handshake failure, prompt error) log structured records with the bounded
  stderr tail and pre-handshake stdout diagnostics. Stdout is captured only
  until the initial handshake completes; after that it carries protocol and
  family data and is never captured or logged (session resets clear the tail
  and keep capture off). An intentional `close()` (Stop or closing a project)
  does not log a crash or a prompt failure. Failure records at the default
  `warn` level can still contain arbitrary diagnostic text written by an
  external agent, including family data or credentials unknown to Dóru:
  limits and redaction reduce exposure but do not classify third-party
  output, so the user documentation tells users to review the log before
  sharing it.
- **MCP helper.** The MCP server writes its own structured lines
  (`[date] [level] [mcp] message context`) to stderr — never stdout — at
  `warn` unless `DORU_LOG_LEVEL` is set. Domain tool failures log only the
  tool name, error code, field and duration — the raw message (which may echo
  an invalid argument value) is logged separately at `debug`; unexpected
  non-domain error messages are logged at `error`. Arguments and results are
  never logged. When the app starts the helper through ACP it passes
  `DORU_LOG_FILE` (the current `<userData>/doru.log`): the helper then also
  appends each line with one `appendFileSync` call per record and never
  rotates or truncates the file. External MCP clients pass no such env and
  read the helper's captured stderr. Accepted limitations:
  - After the first append failure the helper reports the error once to
    stderr and disables its file sink for the rest of the process lifetime,
    while continuing to serve tools; recovery is restarting the helper.
    This avoids error loops and keeps logging from breaking MCP calls; the
    notice goes to helper stderr, not to `doru.log`.
  - `electron-log` caches the file size from its own start and counts only
    bytes written through its `File` object, so records appended by the
    helper do not advance main's 5 MB rotation threshold; rotation remains
    main-owned and the helper never rotates. Normal volume is low because
    the helper emits only `warn`/`error` records by default.
  - The helper has no access to main's known-secret registry (API keys from
    `secrets.json`), so it applies token-pattern redaction only. At an
    explicit `DORU_LOG_LEVEL=debug` the raw `mcp: tool failed detail` message
    can echo an invalid argument value, including a saved credential without
    a recognizable credential label, into helper stderr and `doru.log`; this
    debug-only residual risk is accepted. At the default `warn` level domain
    failures log only the structured code and field.
  - The helper's file sink is synchronous and runs before a tool handler
    returns or rethrows, so a stalled destination can delay the tool reply
    after backend work has completed (successful calls hit the file only when
    `DORU_LOG_LEVEL=debug`). This is accepted: writes target the local
    `userData` profile and the helper is a separate process; making the sink
    asynchronous would require queueing and a shutdown flush to avoid losing
    final records.

## Canvas

- The tree editor renders through **`@doru/canvas`**, an internal package
  that owns the viewport (`d3-zoom`), the transformed world layer and
  screen-space panels/overlays. It has no domain imports and no node/edge
  data model; see [canvas.md](canvas.md).
- The domain view-graph (persons/families → card occurrences) lives in
  `@doru/graph`. Positions and edge geometry come from the pure,
  domain-free `@doru/tree-layout` package: positions are computed, never
  stored, and cards have fixed sizes. The canvas never measures a card and
  never runs a per-node `ResizeObserver`.
- The camera never fits automatically. On first show the tree centers the
  focused card (or the empty-tree placeholder) at the default zoom; later
  layout changes preserve the user's zoom and pan: a focus change centers the
  focused card at the current zoom, other edits keep the camera, and new cards
  are panned minimally into view. The explicit Fit button fits the whole
  tree.
- Cards are not draggable and positions are never stored: layout is the only
  source of coordinates. There is no multi-select and Delete/Backspace is not
  bound on the canvas.

## Design system

- **The accent is the app icon**: deep forest green (`#263b2e`) and warm
  parchment (`#ece1d2`). The dark theme is a green-tinted near-black canvas
  (`#0f1311`) with chrome (`#161a17`), raised (`#1b201c`) and popover
  (`#202621`) surface layers and a sage accent (`#63a37f`); the light theme is
  paper (`#fdfcf9`) and cream (`#f2efe7`) with a forest accent (`#3f7355`).
  UI glyphs (activity bar, title-bar toggle) come from **lucide-react**.
- **Tokens are semantic**: `--doru-bg-*` (surfaces), `--doru-fg-*` (text
  weights), `--doru-border*` (alpha hairlines), `--doru-accent*`,
  `--doru-overlay-*` (hover/pressed), `--doru-state` colors, `--doru-ring`
  (0.5px elevation ring), geometry (`--doru-radius-sm/md/lg` = 4/6/8px,
  `--doru-control-height` = 28px).
- **Spacing is one scale**: `--doru-space-*` uses 2px steps (`--doru-space-4`
  is 8px); the scale also defines larger 28/32/40/56/64/72px steps.
  `padding`, `margin`, `gap` and inset offsets in the app CSS reference these
  tokens; `npm run lint:css` rejects literal positive px values. Title bar
  geometry uses `--doru-titlebar-height` (38px) and `--doru-titlebar-inset`
  (78px).
- **Floating panels**: the workbench root is the
  shell — a plain surface in the chrome color. The activity bar and the
  primary side bar share one rounded card (1px border, 8px radius) with a
  hairline seam between them; the editor is its own rounded card in the
  canvas color (`overflow: hidden` clips the tab strip); the agent chat
  panel floats on the right as a standalone card. Cards sit 4px from the
  window edges and from each other (`--doru-panel-gutter`), so only their
  borders separate them from the shell — they are framed, not cut. The title
  bar is not a card: it spans the full width under the window controls.
- **Resizable side bars**: the primary side bar (260px default) and the
  agent chat panel (320px default) are resized with pointer-based sashes
  (`.sash`, 8px hit strip in the gutter between the cards, a 2px accent line
  with a short hover delay and an always-visible faint three-dot grip that
  yields to the line, `col-resize` cursor via a body class); widths are
  clamped (160–520 / 220–560), live in `Workbench` state and feed the grid
  via `--doru-sidebar-width` / `--doru-agent-chat-column` custom properties.
  The title bar carries a toggle button for the agent chat panel (also
  `Meta/Ctrl+Alt+B`).
- **Component conventions**: controls are 28px tall with 6px radius and a
  0.5px ring; hover/pressed are alpha overlays, not hardcoded colors; focus is
  a 2px accent outline; disabled is opacity 0.45. Tabs: a 35px strip in the
  canvas color without a bottom border, tabs
  are 24px rounded pills (4px radius, 4px gaps, no dividers) with equal
  widths capped at a common 160px maximum (browser-like) that shrink with
  labels fading out on the right edge instead of scrolling — the fade reaches
  the tab edge while the close action is hidden and yields to it on hover or
  activation — inactive
  transparent, hover overlay, active chrome-active; the close action appears
  on hover and on the active tab. Tabs are drag-reorderable via pointer
  capture (not native HTML5 drag, whose OS session flashes the copy cursor on
  macOS): pressing a tab activates it immediately, a dimmed source tab, a
  drag ghost that follows the pointer at its grab point and a 2px accent line
  mark the gesture, Escape cancels; the index math lives in `tabReorder.ts`.
  Chat: user bubbles are accent-alpha pills,
  tool steps are raised chips, the input is a 32px rounded field.
- **Custom title bar** (see `createWindow` in the main process): macOS uses
  `titleBarStyle: 'hiddenInset'` with positioned traffic lights; Linux and
  Windows use `frame: false` + a Window Controls Overlay colored from the theme
  and updated on theme change. The renderer always draws a 38px `.title-bar`
  (drag region, `-webkit-app-region: drag`) and reserves room for the OS
  controls via `env(titlebar-area-*)` (Linux/Windows) or left padding (macOS).
- **Interaction conventions** (learned the hard way): every drag gesture
  (tab reordering, side-bar sashes) is pointer-based — `setPointerCapture`,
  a 4px threshold, Escape to cancel — never native HTML5 drag: the OS drag
  session flashes the macOS copy cursor and replaces our cursor/ghost
  styling. Native `title` tooltips are unreliable under the drag region on
  macOS, so tooltips are custom: `Tooltip` clones its trigger, portals the
  fixed pill to the document body (escaping scroll clipping), waits 600 ms,
  flips and clamps it to the viewport, and links it with `aria-describedby`
  while visible. `IconButton` derives the tooltip from its required `label`;
  `ActivityBar` adds the optional shortcut to the same pill. Icon-only
  buttons must reset the UA `padding: 0` and use `display: inline-flex`, or
  the flex child SVG collapses to the leftover content box. The `BrowserWindow`
  `backgroundColor` follows the theme (`windowBackgroundColor()` in the main
  process) so live resizes never flash white. Accepted macOS quirk: the drag
  region makes the window background movable (`isMovableByWindowBackground`),
  so grabbing a resize edge occasionally moves the window instead of
  resizing — not fixable from the renderer.

## Workbench windows and tabs

- One `BrowserWindow` per open project file. The main process tracks
  `projectWindows` (path → window) and `windowProject` (webContents id →
  path or `null` for a welcome window); opening an already-open file focuses
  its window, and a welcome window gets *bound* to the newly opened project.
- The renderer bootstraps from `project:current` and listens for
  `project:bind`. Open tabs are renderer state (`tree`, `settings`,
  `person:<id>`, `person:new:<uuid>`); the tab contents are kept alive in
  hidden panes (`.editor-stack`/`.editor-pane`), and the welcome page is shown
  in the editor area whenever zero tabs are open. Closing a window closes its
  project runtime; the session file stores open window paths.
- **Navigation history is window-level.** Every location is the active tab
  plus, for the tree tab, the focused person. The title-bar Back/Forward
  controls and the `workbench.goBack`/`workbench.goForward` commands share one
  stack in the renderer; the canvas does not keep its own history, and closed
  tabs are skipped when navigating.

## Packaging and releases

- Artifact naming is `doru-{os}-{arch}.{ext}` with no version (the tag carries
  it). The combined multi-arch NSIS installer that electron-builder emits
  alongside per-arch installers is excluded from releases.
- mac zip and blockmaps are published even though auto-update is not wired
  yet — they exist so electron-updater can land without packaging changes.
- macOS signing uses a manually prepared keychain in CI (electron-builder's
  own temporary keychain trips over `set-key-partition-list`); notarization
  uses an App Store Connect API key (see `docs/signing.md`).

## Processes

- SQLite is touched only by the Electron main process; the renderer and
  agents go through IPC/MCP tools. `store`, `core` and `platform` must stay
  free of Electron imports — that is the guarantee that keeps a future mobile
  client (and a plugin host) possible.
- The pure tree model lives in `@doru/domain`: record shapes, text
  normalizers and structural rules, date and media helpers, the polymorphic
  attachment target policy, parent-cycle validation, structured errors and
  display formatters, and the service DTOs (`GenealogyStats`, `UndoRedoState`,
  `PersonCounts`). Project
  identity and file-layout DTOs (`ProjectBinding`, `ProjectSummary`,
  `RecentProject`, `TREE_FILE_EXTENSION`, `MEDIA_DIR_NAME`) live in the
  dependency-free `@doru/project`. Both packages are renderer-safe; neither
  imports Node, Electron, React or another `@doru/*` package. The pure view
  graph and pedigree walk live in `@doru/graph`, which imports only
  `@doru/domain`. The Node-only `@doru/store` owns the SQLite tree file, its
  repositories and the mutation ops, and consumes those shapes; the
  `@doru/core` service facade is the single public tree API over the store. The Node-only
  `@doru/media` package owns image ingest, SSRF-safe remote downloads and
  media path containment, the Node-only `@doru/llama` package owns the
  llama.cpp sidecar lifecycle and the resumable, verified model download, and
  the Node-only `@doru/chat-store` package owns the JSONL chat transcripts
  and their per-project index; the desktop main process composes them with the
  tree service and IPC. None of these re-exports the pure packages.
