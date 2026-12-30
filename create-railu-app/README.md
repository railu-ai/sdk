# create-railu-app

Start an app on Railu from a starter, ready for a coding agent.

```bash
npx create-railu-app my-app --template pace-watch
```

A new project installs `@railu/sdk` and the `railu` CLI (`@railu/cli`) from npm. Railu is invitation-only during the
beta: request access at [build.railu.dev](https://build.railu.dev/).

Starters:

- `pace-watch`: tells you when a deal or a campaign falls behind its pace, when a deal is declined or countered, and when a webhook endpoint is failing.
- `slack-alert`: posts those to a Slack channel, or to Microsoft Teams.
- `reconcile-csv`: writes every event of the agents a grant covers to a CSV you can reconcile against your own books.

Each project has `AGENTS.md` and `CLAUDE.md` with Railu's rules for every app (verify signatures, read from cursors,
never assume ordering, a grant sees only its own side, sandbox first, read-only scopes), and tests that run against
your app's own sandbox with `railu listen` and `railu trigger`:

```bash
cd my-app && npm install
RAILU_APP_ID=app_... RAILU_APP_SECRET=rl_appsec_... npm test
```

Docs: https://docs.railu.dev/build-from-your-terminal/ · The builders' brief: https://docs.railu.dev/llms-builders.txt
