# MCP server and external agents

Any MCP client — Claude Desktop, Cursor, coding agents — can read and edit
your tree. The same Electron binary runs as a headless MCP server over stdio.

## Starting the server

Run Dóru with `--mcp-server` followed by the absolute path to the project:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

The path must already exist unless you want to create a new empty project at
that path. Use the full path to the installed binary, because `doru` is not
necessarily on your `PATH`:

| Platform            | Command                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage)    | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux (Flatpak)     | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

The server is **headless and stateless**: no window, no dock icon, no chat
sessions. It opens the `.doru` file directly, speaks JSON-RPC over stdio, and
exits when the client disconnects. It uses a temporary user data profile that
is removed on clean exit (unless `DORU_USER_DATA` is set), so it never
conflicts with a running GUI profile. Standard output carries the protocol;
logs go to standard error. If a client cannot start the server, run the
command in a terminal to see the error.

## Client configuration

Point your MCP client at the binary and the project path:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

On Linux and Windows use the appropriate command from the table above for
`"command"`. Only stdio transport is supported; the server exposes no
resources or prompts.

## Tools

The server exposes the same tools as the in-app chat:

| Tool               | What it does                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | Search persons by name, sex, facts, and dates, with paging; returns compact summaries                      |
| `tree_get`         | Read one person with names, facts, and families                                                            |
| `tree_stats`       | Return person and family counts                                                                    |
| `person_add`       | Add a standalone person with names and sex                                                                 |
| `person_update`    | Change sex, edit or add names, or delete names                                                             |
| `tree_add_relative`| Create or link a child, spouse, parent, or sibling; choose a family when there are several                 |
| `family_get`       | Read one family with partners, children, relations, and facts                                              |
| `family_update`    | Remove partners or children, or change a child's relationship type                                         |
| `fact_add`         | Add a life event or attribute to a person or family; accepts friendly date text                            |
| `fact_update`      | Edit an existing fact; omitted fields keep their values                                                    |
| `fact_delete`      | Delete a fact from its person or family                                                                    |

Tool names stay in English regardless of the UI language. Tool arguments are
validated before execution; many tools require exact ids from a previous
`tree_query`, `tree_get`, or `family_get` result. Coverage is limited to
persons, names, families, and facts: notes, sources, citations, media, places,
addresses, repositories, and tasks are not editable through MCP tools.

## Concurrency, live reload, and undo

Any number of clients can point at the same file at once, alongside an open
Dóru window. SQLite serializes writers; a write waits briefly (up to 5
seconds) when another writer is busy and fails if the file stays busy longer.
An open Dóru window watches the project file and reloads the tree when an
external client writes to it.

Each helper process has its own in-memory undo history, so edits made through
external MCP clients or ACP agents are **not** restored by the desktop
window's undo/redo; they are visible in the open window through live reload.
The chat transcript is not updated by external clients.

## ACP agents

An ACP agent configured in **Settings → AI Provider** uses the same mechanism:
Dóru spawns this `--mcp-server` helper and passes it to the agent, so the
agent gets the full tool set over MCP. See
[AI providers and models](ai-providers.md) for ACP configuration.
