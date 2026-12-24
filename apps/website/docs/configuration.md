# Configuration files

## Data directory

Dóru stores its global files in the app's data directory:

| Platform               | Path                                                          |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux (Flatpak)        | `~/.var/app/org.doru.doru/config/Doru`                        |

Set `DORU_USER_DATA` to use a different data directory. It is useful for
isolated profiles and tests.

The directory holds `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json`, and the logs. See
[Data, privacy, and backups](data-backups.md) for what each contains and what
to copy.

## settings.json

`settings.json` is created on first launch with just a `$schema` reference.
Defaults live in the app; the file only records explicit overrides, so new
defaults arrive with app updates. Changes made in Settings are written here,
and edits made by hand are picked up live while the app runs.

The file is JSONC — comments and trailing commas are allowed — and the
published schema at `https://doru.family/settings.json` provides
autocompletion in editors that support JSON Schema. The file is validated
strictly: if it does not parse or contains an unknown key, it is replaced with
the empty template and a warning is written to the log.

| Field                          | Type     | Meaning                                                                                          |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `$schema`                      | string   | Reference to the published schema.                                                               |
| `theme`                        | string   | Theme id (the file name without `.json`). Defaults to `doru`.                                    |
| `ai.provider`                  | string   | Active provider id: `doru`, `ollama`, `lmstudio`, `custom`, or `acp`. Defaults to `doru`; unknown ids fall back to `doru`. |
| `ai.providers.<id>.baseUrl`    | string   | API base URL for that provider. Omit it to use the preset default; ignored for `acp`.            |
| `ai.providers.<id>.model`      | string   | Model name for that provider. Omit it to use the preset default; ignored for `acp`.              |
| `ai.providers.<id>.reasoning`  | string   | Reasoning level: `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, or `max`. Omit for the provider default; ignored for `acp`. |
| `ai.providers.<id>.command`    | string   | For `acp` only: the agent binary to spawn.                                                       |
| `ai.providers.<id>.args`       | string[] | For `acp` only: arguments for the agent command.                                                |

Each provider keeps its own entry under `ai.providers`; only the active
provider's entry is used, and the others are restored when you switch back.
Do not write empty strings for `baseUrl` or `model` — omit the key to fall
back to the preset default; an explicit empty value is kept and leaves the
provider unconfigured.

Example:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

API keys are stored separately in `secrets.json` in the data directory with
mode `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

The file is plain JSON and is not encrypted or stored in the OS keychain.
Keys are keyed by provider id, are never written to `settings.json`, and are
never shown again by the app after saving. Clearing the last key deletes the
file.

## Logs and environment

The app appends diagnostics to `doru.log` in the data directory. The file
rotates at 5 MB; the previous file is kept as `doru.old.log`. The default
verbosity is `warn` (development builds log at `debug`); set
`DORU_LOG_LEVEL=trace|debug|info|warn|error` to override it. Schema-validation
warnings for settings and themes are logged here. **Open log file** in
Settings creates the file on demand if nothing has been logged yet.

At the default level, errors from external tools (such as an ACP agent that
fails to start or answer) include bounded diagnostic output tails in the log.
`DORU_LOG_LEVEL=debug` additionally records the full line-by-line stderr
stream of ACP agents. The MCP server runs as a separate Node process: clients
that launch it read its diagnostics from standard error, while the helper
started from chat through an ACP agent also appends its warnings and errors to
`doru.log` (via `DORU_LOG_FILE`). The log can contain file paths and tool
output; review it before sharing.
