# AI providers and models

The AI provider is configured in **Settings → AI Provider** (gear icon in the
activity bar or `⌘,` / `Ctrl+,`). Dóru supports five providers: **Dóru AI**,
**Ollama**, **LM Studio**, **Custom (OpenAI-compatible)**, and **ACP agent**.
Each provider keeps its own saved configuration (model, base URL, reasoning,
key, or ACP command), so switching providers restores the previous setup. A
hint appears when the active provider is not configured yet.

## Dóru AI

**Dóru AI** is the default provider on a fresh install. It runs entirely on
your computer with no account and no internet connection after the model is
downloaded.

- The model is Qwen3.5-9B (Q4_K_M GGUF, about 6 GB, Apache-2.0 — see the
  [model card](https://huggingface.co/Qwen/Qwen3.5-9B)). It is stored in the
  app data directory under `models/`.
- Dóru AI needs at least 16 GB of RAM. On a machine below that, the **Download**
  button is disabled and a hint explains why.
- Press **Download** once to fetch the model. The download shows progress and
  can be cancelled; it resumes where it stopped when you start it again. The
  completed file is verified against its pinned size and SHA-256 hash.
- When the model is installed, the section offers **Remove model**; when an
  updated model is available, it offers **Update**.
- Dóru runs a bundled local engine listening only on `127.0.0.1` and pins the
  model's thinking mode off. The model is reloaded on first use.

## Ollama and LM Studio

These providers talk to a local server you run yourself. No API key is needed.

| Provider  | Default Base URL                 |
| --------- | -------------------------------- |
| Ollama    | `http://localhost:11434/v1`      |
| LM Studio | `http://localhost:1234/v1`       |

Open the server first, then choose the provider. The model list is fetched
from the provider; press **Fetch models from the provider** if it has not
loaded yet. Choose a **Model** from the dropdown. If a saved model is no
longer in the fetched list, it is replaced by the first available model; a
failed fetch keeps the saved model.

## Custom (OpenAI-compatible)

For any OpenAI-compatible endpoint:

1. Enter its **Base URL**.
2. Optionally paste an **API key** and press **Save key**. A saved key is
   shown as **Saved on this computer**; **Clear key** removes it.
3. Press **Fetch models from the provider** and choose a **Model**.
4. When a model is chosen, set **Reasoning** if the model supports it and use
   **Test connection** to check the endpoint.

## ACP agent

An **ACP agent** speaks the Agent Client Protocol. Choose the provider, enter
the **Agent command**, and optionally **Arguments** (space-separated; they are
split at spaces, so edit `settings.json` directly if an argument itself
contains spaces). There is no model, base URL, API key, reasoning, or
connection test for ACP.

Dóru starts the agent with the project folder as its working directory and
passes the tree to it through Dóru's own MCP server. The agent's permission
requests are allowed automatically. **Stop** kills the agent process. Errors
such as a missing command, a handshake timeout, or a closed connection are
shown in the chat; check the command and arguments in Settings. ACP edits run
in a separate helper process and are not undoable from the desktop window.

## Models, reasoning, and keys

- **Reasoning** appears once a model is chosen. Options are Default, None,
  Minimal, Low, Medium, High, Extra high, and Maximum; only levels the model
  supports are applied, and an unsupported saved level falls back to the
  provider default. ACP has no reasoning control.
- **Test connection** sends a tiny request to the provider and shows
  **Connected** or the error.
- API keys never appear in `settings.json`. They are stored in `secrets.json`
  in the app data directory with mode `0600` as plain JSON (not encrypted, not
  in the OS keychain), keyed by provider id. Clearing the last key removes the
  file. The key is never shown again after saving.
- The underlying file format and all fields are documented in
  [Configuration files](configuration.md).
