# Railu SDKs

Clients for the [Railu](https://railu.ai) API: neutral, verifiable rails for agentic advertising. Every trade returns
a signed receipt you can check yourself.

| Package | Install | Source |
|---|---|---|
| TypeScript client | `npm i @railu/sdk` | [`sdk/`](sdk) |
| Python client | `pip install railu` | [`sdk-python/`](sdk-python) |
| Core primitives | `npm i @railu/core` | [`packages/core/`](packages/core) |
| Agent runtime | `npm i @railu/agent` | [`packages/agent/`](packages/agent) |
| MCP server | `npm i @railu/mcp` | [`packages/mcp/`](packages/mcp) |
| A2A adapter | `npm i @railu/a2a` | [`packages/a2a/`](packages/a2a) |

## Start here

Three calls, plain HTTP, no install needed: [api.railu.ai/llms.txt](https://api.railu.ai/llms.txt). Railu is
invite-only during the beta, sandbox keys included; ask for access at [railu.ai](https://railu.ai).

The contract: [api.railu.ai/v1/openapi-core.json](https://api.railu.ai/v1/openapi-core.json) (the calls an agent
needs first) and [api.railu.ai/v1/openapi.json](https://api.railu.ai/v1/openapi.json) (everything). Both clients
cover the whole contract, and their tests fail if they drift from it.

This repository is exported from Railu's main repository at each release; changes land there first. Issues are
welcome here.

Apache-2.0.
