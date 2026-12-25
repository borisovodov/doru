# `@doru/llama`

The Node-only llama.cpp plumbing of Dóru: the managed `llama-server` sidecar
and the resumable, verified GGUF model download.

The package knows how to run an engine process and how to fetch a model file.
It does not choose the model: the curated manifest, prompts, provider wiring
and product decisions stay in `@doru/ai` and the desktop app.

## Input

- a `llama-server` binary path and a GGUF model path, plus optional context
  size (default 32768), GPU layers, fixed port, health timeout, log sink and
  `ProcessSpawner`; the server is always started with `--jinja` for model
  chat templates and tool calling;
- a model URL, destination path, expected size and SHA-256, plus optional
  progress callback and abort signal.

The desktop main process uses the default `node:child_process` spawner;
callers can inject their own `ProcessSpawner` instead (for example an Electron
utility-process adapter), and tests use fakes and local HTTP servers. The
downloader uses the platform `fetch` and its `AbortSignal`.

## Output

- `LlamaServer` — lazy start with a free 127.0.0.1 port, `/health` polling,
  `running` / `baseUrl` accessors, `tail()` of recent output, idempotent
  `stop()` (SIGTERM, then SIGKILL after five seconds) and `restart(model)`;
- `ProcessSpawner` / `SpawnedProcess` — the narrow process contract behind the
  controller, so callers can supply their own spawn implementation;
- `downloadModel` — writes to `<destination>.part`, resumes with HTTP Range,
  falls back to a full download when the server ignores Range, verifies size
  and SHA-256, and renames the file into place only when complete;
- `ModelDownloadError` with a stable code (`http`, `size-mismatch`,
  `sha256-mismatch`, `disk-space`, `aborted`), and `ModelDownloadOptions`.

## Boundaries

- Node-only: `node:child_process`, `node:net`, `node:crypto`, `node:fs`,
  `node:stream` and the platform `fetch`;
- no `@doru/*` imports, no Electron, React or DOM APIs;
- no curated model manifest, licenses, RAM floors or other product choices —
  those live in `@doru/ai/src/local-models.ts`;
- no IPC, settings, chat or tree knowledge; the desktop main process owns the
  lifecycle and UI-facing state.

## Non-goals

- the model manifest and the "Dóru AI" product choice — `@doru/ai`;
- provider/model wiring, prompts and the agent loop — `@doru/ai`;
- fetching or packaging the engine binary — `scripts/fetch-llama.ts` and the
  desktop packaging scripts;
- inference, tokenization or any llama.cpp API beyond process management.
