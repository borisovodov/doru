# `@doru/chat-store`

The Node-only chat-session store of Dóru: every conversation is a JSONL
transcript plus a small `index.json`, kept under one directory per project.

The package persists and reconstructs chat history. It does not know about AI
providers, models, prompts or the agent runtime: the transcript is the source
of truth and callers replay it. It is generic over the assistant step type,
so the desktop app supplies `AgentStep` from `@doru/ai` without the package
depending on it.

## Input

- a base directory — the desktop app passes `<userData>/sessions`;
- a project key — a `.doru` path or an `untitled:` id; the store hashes it to
  a 16-character directory name, so path separators never enter the layout;
- a session id returned by `create`;
- a finished turn: the user text plus the assistant content, optional
  provider-specific steps and an optional error.

## Output

- `ChatSessionMeta` — id, title, `createdAt` and `updatedAt`;
- `list(projectKey)` — session metadata sorted by `updatedAt`, newest first;
- `create(projectKey)` / `remove(projectKey, id)`;
- `transcript(projectKey, id)` — `ChatTranscriptEntry<TStep>[]` reconstructed
  from the JSONL lines;
- `appendExchange(projectKey, id, exchange)` — appends one user line and one
  assistant line, refreshes `index.json`, and turns the first user message
  into the title (whitespace collapsed, 60 characters plus an ellipsis when
  longer).

## Storage format

- `<baseDir>/<sha256(projectKey).slice(0, 16)>/index.json` — session metadata;
  the list is sorted on read, not on write;
- `<baseDir>/<hash>/<sessionId>.jsonl` — one JSON object per line:
  `{"type":"user","content":"…"}` and
  `{"type":"assistant","content":"…","steps":[…],"error":"…"}`, with `steps`
  and `error` present only when the caller supplied them;
- removing the last session deletes `index.json`; removing one of several
  sessions rewrites the index;
- a corrupted `index.json` or a corrupted JSONL line is ignored with a
  warning — the rest of the index or transcript stays readable;
- `ChatStoreOptions.warn` receives those warnings; it defaults to
  `console.warn`, and the desktop app routes it to its own log.

## Boundaries

- Node-only: `node:fs`, `node:crypto` and `node:path`;
- no `@doru/*` imports, no Electron, React or DOM APIs;
- no AI provider, model or prompt knowledge;
- no UI, IPC or `.doru` document access — the desktop main process owns the
  root directory and the IPC wiring;
- never imported by the renderer.

## Non-goals

- provider selection, the agent loop and `AgentStep` — `@doru/ai`;
- the chat panel, session list UI and IPC — the desktop app;
- storing chat in the tree document, syncing it or sharing it across
  machines.
