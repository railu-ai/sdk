# @railu/mcp

Mount a [`@railu/agent`](https://www.npmjs.com/package/@railu/agent) as MCP tools your LLM orchestrator already knows how to call.

```sh
npm install @railu/mcp
```

```ts
import { railuTools, mcpHandler } from '@railu/mcp';
const { tools, call } = railuTools(agent);  // railu_open_mandate / railu_clear / railu_flush / railu_close / railu_reputation
// or a ready JSON-RPC handler:
const handle = mcpHandler(agent);           // handles tools/list + tools/call
```

Apache-2.0.
