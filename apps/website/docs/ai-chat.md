# AI chat

The in-app AI chat, **Agent Chat**, lets an assistant read and edit your tree
through built-in tools. It works with any configured AI provider; see
[AI providers and models](ai-providers.md).

## Opening the chat panel

The **Agent Chat** panel sits on the right side of the window. Toggle it with
the title bar button, **View → Toggle Agent Chat**, or `⌘⌥B`
(`Ctrl+Alt+B` on Linux and Windows). Drag its left divider to resize it. The
panel is window-level: it stays the same when you switch tabs. It is open by
default, and its open state is not remembered between launches.

If no AI provider is configured yet and Dóru AI is selected, the panel offers
**Download Dóru AI** for the local model, with **Open Settings** below it. The
download shows its progress in place; cancelling it restores both choices. Once
the model is ready, the panel switches to the chat. If another provider is
selected but not configured, the panel shows only **Open Settings**.

## Chat sessions

The panel header manages conversations saved per project:

- The **Chat session** selector lists saved sessions; **New chat** creates
  one, and **Delete chat** removes the active session immediately without
  confirmation. These controls are disabled while a reply is running.
- A new session is called **Untitled chat**. After the first message it is
  titled with the first user message, trimmed to at most 60 characters. There
  is no rename action.
- Sessions are stored in the app data directory, not inside the `.doru` file;
  see [Configuration files](configuration.md). A GEDCOM import that has not
  been saved yet uses a temporary project key, so its sessions stay separate
  after you save it.

## Messages and replies

- Type in the message box and press `Enter` to send; `Shift+Enter` inserts a
  newline.
- While a reply is streaming, the **Send** button becomes **Stop** and a
  thinking indicator appears. **Stop** cancels the run, removes the in-flight
  exchange, and puts your text back into the input for editing. A cancelled
  exchange is not saved. Tool changes that already ran stay applied: with
  Dóru AI, Ollama, LM Studio, or a custom OpenAI-compatible provider they can
  be undone in the window, while ACP agent changes are not undoable from the
  window.
- Replies render Markdown (headings, lists, tables, task lists, code blocks).
  Raw HTML is not rendered and images are not loaded. Links open in your
  browser and only `http:`/`https:` links are allowed.
- Tool activity appears under the reply as **Tool: name** steps with a
  shortened result (about 400 characters) or an error message.
- Every reply with text or an error has a **Copy reply** button that copies its
  raw Markdown to the clipboard.
- One reply runs at a time per window. Errors are shown in the reply as an
  alert and saved in the session transcript.

## What the agent can change

The chat and external MCP clients share one tool set:

- `query_persons`, `get_person`, `get_stats` read persons and families.
- `add_person` and `update_person` add a person or edit sex and names.
- `add_relative` creates or links a child, spouse, parent, or sibling.
- `get_family` and `update_family` read a family and remove partners or
  children or change child relationship types.
- `add_fact`, `update_fact`, and `delete_fact` add, edit, and delete facts and
  events on a person or family.

Tools cover persons, names, families, facts, and the places attached to facts
only. They cannot edit standalone places, sources, notes, citations, media,
addresses, repositories, or tasks.
The agent does not automatically see your open tab or the focused person; it
looks things up with its tools. Tool arguments are checked before they run,
but there are no confirmation or permission prompts — edits happen
immediately.

## Undo and history

Edits made by the in-app chat with Dóru AI, Ollama, LM Studio, or a custom
OpenAI-compatible provider run in the window's own history and can be undone
with **Undo**. Edits made through an **ACP agent** run in a separate helper
process and cannot be undone from the window; see
[MCP server and external agents](mcp.md). Undo history is in memory and is
lost when the project closes or the app restarts. The chat transcript is the
only record of what the agent did — there is no separate audit log.

## Example prompts

- *“Find everyone born before 1850.”*
- *“Add a child named Alexey to Ivan Petrov, born about 1923.”*
- *“Remove the extra name Anya from Anna Kovaleva.”*
- *“Mark Pyotr Petrov as an adopted child in Ivan Petrov's family.”*
