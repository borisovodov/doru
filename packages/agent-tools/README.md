# `@doru/agent-tools`

The Node-only contract between Dóru's tree and every agent surface: the
shared tool definitions, the backend that adapts them onto `TreeService`, the
MCP server that exposes them over stdio and the system prompt both transports
use.

`doruTools` is the single source of truth. The MCP server registers from it
here; the in-app AI SDK adapter (`doruToolSet`) lives in `@doru/ai` and derives
from the same list, so schemas, descriptions and names cannot drift apart.

## Input

- `doruTools` — name, description and zod object schema per tool;
- a `TreeService` for `TreeMcpBackend`;
- MCP tool calls with model-generated arguments, which the backend validates
  centrally through the tool schemas as untrusted input before touching the
  service;
- an MCP `Transport` and the app version for `DoruMcpServer`.

## Output

- `TreeMcpBackend.invoke(name, args)` — tree queries (including fact/date
  filters), person edits and name removal, relative linking, family reads and
  edits, and facts shaped for a model;
- `DoruMcpServer` — the same tools registered on an MCP server for stdio
  clients and ACP agents;
- `SYSTEM_PROMPT` — shared instructions for the in-app agent, ACP agents and
  the local-model eval suite;
- `ToolDefinition`, `ToolInputs` and `ToolName` types.

## Boundaries

- Node-only: imports `@doru/core`, `@doru/domain`, zod and the MCP SDK;
- no Vercel AI SDK, Electron, React or DOM APIs;
- no `@doru/ai` import — the AI SDK adapter depends on this package, not the
  other way around;
- no second tool list: adding a tool means adding one entry to `doruTools`.

## Non-goals

- the agent loop, providers, model catalog and reasoning levels — `@doru/ai`;
- the MCP server process lifecycle (`src/mcp/index.ts`) — the desktop app entry;
- tree storage or domain rules — `@doru/core` and `@doru/store`.
