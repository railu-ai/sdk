# @railu/cli

The `railu` command: run your Railu account and sandbox agents from the terminal, and build apps on Railu.

```bash
npm i -g @railu/cli
railu login
```

```bash
railu agents                                   # your agents
railu mandate get                              # an agent's mandate
railu deals                                    # open deals
railu apps create --name "Pace Watch" ...      # an app on Railu
railu listen --forward http://localhost:3000/webhooks   # your app's sandbox events, signed, to localhost
railu trigger deal.accepted                    # one made-up event
railu sandbox create --scenario pace-behind    # a whole seeded scenario
railu mcp                                      # the builder MCP over stdio
```

`railu --help` lists every command. Railu is invitation-only during the beta: request access at
[build.railu.dev](https://build.railu.dev/). Docs: [docs.railu.dev/reference/cli](https://docs.railu.dev/reference/cli/).

MIT licensed.
