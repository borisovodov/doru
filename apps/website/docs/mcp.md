# MCP server and external agents

Any MCP client — Claude Desktop, OpenCode, Cursor, coding agents — can read
and edit your tree. Dóru ships a small headless MCP server as a plain Node
entry; your client runs it with the installed Dóru executable in Node mode,
so no separate Node.js installation, window, or Chromium process is needed.

## Starting the server

Point the client at the installed executable, the bundled `mcp.js` entry and
the absolute path to the project, and set `ELECTRON_RUN_AS_NODE=1` so the
executable runs as Node instead of starting the desktop app:

| Platform            | Executable                                                                | MCP entry                                                                   |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

The project path must already exist unless you want to create a new empty
project at that path. Use full paths, because `doru` is not necessarily on
your `PATH`. On AppImage and Flatpak, open Dóru once after installing or
updating it: the desktop launch stages the current self-contained MCP entry
in the user data directory shown in the table.

The server is **headless and stateless**: no window, no dock icon, no browser
profile, no chat sessions. It opens the `.doru` file directly, speaks JSON-RPC
over stdio, and exits when the client disconnects. It never conflicts with a
running GUI profile. Standard output carries the protocol; logs go to
standard error. If a client cannot start the server, run the command in a
terminal to see the error:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Client configuration

For clients that use the classic `mcpServers` format (Claude Desktop, Cursor,
…), use the executable and entry from the table:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

For OpenCode, add the server under `mcp.servers` and pass the variable through
`environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

On Linux and Windows use the appropriate executable and entry from the table
above. On Linux Flatpak run
`flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`.
Only stdio transport is supported; the server exposes no resources or prompts.

## Tools

The server exposes the same tools as the in-app chat:

| Tool               | What it does                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | Search persons by name, sex, facts, and dates, with paging; returns compact summaries                      |
| `get_person`         | Read one person with names, facts, and families                                                            |
| `get_stats`       | Return person and family counts                                                                    |
| `add_person`       | Add a standalone person with names and sex                                                                 |
| `update_person`    | Change sex, edit or add names, or delete names                                                             |
| `add_relative`| Create or link a child, spouse, parent, or sibling; choose a family when there are several                 |
| `get_family`       | Read one family with partners, children, relations, and facts                                              |
| `update_family`    | Remove partners or children, or change a child's relationship type                                         |
| `add_fact`         | Add a life event or attribute to a person or family; accepts friendly date text                            |
| `update_fact`      | Edit an existing fact; omitted fields keep their values                                                    |
| `delete_fact`      | Delete a fact from its person or family                                                                    |

Tool names stay in English regardless of the UI language. Tool arguments are
validated before execution; many tools require exact ids from a previous
`query_persons`, `get_person`, or `get_family` result. Coverage is limited to
persons, names, families, facts, and the places attached to facts: notes, sources, citations, media,
addresses, repositories, and tasks are not editable through MCP tools.

## Concurrency, live reload, and undo

Any number of clients can point at the same file at once, alongside an open
Dóru window. SQLite serializes writers; a write waits briefly (up to 5
seconds) when another writer is busy and fails if the file stays busy longer.
An open Dóru window watches the project file and reloads the tree when an
external client writes to it.

Each server process has its own in-memory undo history, so edits made through
external MCP clients or ACP agents are **not** restored by the desktop
window's undo/redo; they are visible in the open window through live reload.
The chat transcript is not updated by external clients.

## ACP agents

An ACP agent configured in **Settings → AI Provider** uses the same mechanism:
Dóru spawns this Node MCP entry with `ELECTRON_RUN_AS_NODE=1` and passes it to
the agent, so the agent gets the full tool set over MCP. See
[AI providers and models](ai-providers.md) for ACP configuration.
