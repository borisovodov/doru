# `@doru/media`

The Node-only media pipeline of Dóru: image validation and conversion,
SSRF-safe remote downloads, and media path containment.

The package works with bytes, files and paths. It does not know about media
records, tree services or IPC; the desktop main process composes it with the
project store.

## Input

- image bytes or a local file path, plus optional byte and pixel limits;
- a media directory to store content-addressed AVIF files in;
- a project-relative media path such as `media/<hash>.avif` and the absolute
  media directory that must contain it;
- a remote URL with optional fetch, timeout, byte and redirect limits.

## Output

- `ingestMediaBytes` / `ingestMediaFile` — validated AVIF bytes and
  dimensions, or a `MediaIngestError` with a stable reason code;
- `mediaContentName` — the content-addressed `.avif` name (first 32 hex
  characters of SHA-256);
- `storeIngestedMedia` — writes or reuses the file and reports whether this
  call created it;
- `isAllowedRemoteMediaType` — the Content-Type allow-list for remote images;
- `downloadRemoteMedia` — bytes, Content-Type and the final URL after
  redirects, with DNS pinning, private-address blocking, size, redirect and
  timeout limits;
- `isDownloadableMediaUrl`, `isExternalMediaUrl`, `redactMediaUrl` — URL
  classification and log-safe labels;
- `resolveImportFile`, `resolveMediaPath`, `symlinkChainResolvesTo` —
  canonical containment checks that follow symlinks.

## Boundaries

- Node-only: `sharp`, `undici` and Node built-ins;
- no `@doru/*` imports, no Electron, React or DOM APIs;
- no `GenealogyService`, media records, IPC or project layout constants — callers
  pass the media directory explicitly;
- never imported by the renderer.

## Non-goals

- media rows, links, titles and attachments — those live in the domain and
  the desktop main process;
- project identity and the `media/` directory name — `@doru/project` owns the
  layout constant;
- GEDCOM parsing and mapping — `@doru/gedcom-mapping`;
- UI previews and image display capability.
