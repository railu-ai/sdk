// create-railu-app: the pure planner. Which starters there are, and every file a new project gets: the starter's own
// files, the shared receiver and sandbox test helpers, and the generated package.json, README.md, AGENTS.md, CLAUDE.md,
// .env.example and .gitignore. The rules in AGENTS.md and CLAUDE.md come from rules.json, written from Railu's one list
// (src/builder-insight.js BUILDER_RULES, by gen-rules.mjs), so the starters, the builders' llms.txt and the console's
// prompt never say different things.
import RULES from './rules.json' with { type: 'json' };

// On npm since 30 Dec 2026 (owner): @railu/sdk and the CLI as @railu/cli (npm refused the bare name railu), whose
// command is still `railu`. build.railu.dev/kits keeps the same versions as tarballs, a fallback only.
export const KITS = 'https://build.railu.dev/kits';
export const SDK_RANGE = '^0.5.0', CLI_RANGE = '^0.3.0', CLI_PKG = '@railu/cli';
export const STARTERS = {
  'pace-watch': {
    title: 'Pace Watch', what: 'Tells you when a deal or a campaign falls behind its pace, when a deal is declined or countered, and when one of your webhook endpoints is failing. Based on Railu’s open sample 04-pace-watch.',
    scopes: ['events:read', 'deals:read', 'monitoring:read'], events: ['pace.changed', 'deal.declined', 'deal.countered', 'webhook.failing', 'webhook.dropped', 'app.version_behind'],
    env: ['RAILU_WEBHOOK_SECRET=whsec_...   # railu listen prints it; a production webhook shows it once', 'RAILU_APP_TOKEN=               # optional: a grant an owner approved, to read the account event log too'],
    layout: ['`app.mjs`: `paceAlert(event)` decides what an event means (pure, tested); `createPaceWatch` wires it to the receiver; `pollOnce` reads the account event log from a cursor kept in `.pace-watch.json`.'],
    scripts: { start: 'node app.mjs', test: 'node --test test/*.test.mjs' },
  },
  'slack-alert': {
    title: 'Slack alert', what: 'Posts to a Slack channel (or Microsoft Teams) when a deal or a campaign falls behind its pace, when a deal is declined or countered, and when a webhook endpoint is failing.',
    scopes: ['events:read', 'deals:read', 'monitoring:read'], events: ['pace.changed', 'deal.declined', 'deal.countered', 'webhook.failing', 'webhook.dropped'],
    env: ['RAILU_WEBHOOK_SECRET=whsec_...   # railu listen prints it; a production webhook shows it once', 'ALERT_WEBHOOK_URL=https://hooks.slack.com/services/...', 'ALERT_FORMAT=slack              # or teams'],
    layout: ['`app.mjs`: `alertText(event)` is the line for the channel (pure, tested), `messageBody` shapes it for Slack or Teams; a channel that refuses leaves the event unhandled (5xx), so Railu delivers it again.'],
    scripts: { start: 'node app.mjs', test: 'node --test test/*.test.mjs' },
  },
  'reconcile-csv': {
    title: 'Reconciliation export', what: 'Writes every event of the agents a grant covers to a CSV you can reconcile against your own books: deals, buys, impressions, invoices and payments. Each event once, sorted by agent and seq.',
    scopes: ['events:read', 'deals:read'], events: ['invoice.issued', 'payment.recorded', 'payment.confirmed', 'credit_note.issued', 'deal.accepted', 'media_buy.confirmed_impressions'],
    env: ['RAILU_APP_TOKEN=rl_app_...       # a grant an owner approved (or a sandbox grant): npm run export', 'RAILU_WEBHOOK_SECRET=whsec_...   # for npm start (webhooks into the same file)', 'CSV_FILE=events.csv'],
    layout: ['`app.mjs`: `rowOf(event)` is one CSV row (pure, tested); `createLedger` writes each event id once; `exportOnce` reads the account event log from the cursor kept in `events.csv.cursor`; `sortLedger` orders by agent_id and seq.'],
    scripts: { start: 'node app.mjs', export: 'node app.mjs --export', test: 'node --test test/*.test.mjs' },
  },
};
export const TEMPLATES = Object.keys(STARTERS);
export const SHARED = ['receiver.mjs', 'test/sandbox.mjs'];

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const rulesMd = () => RULES.map((r) => '- **' + r.rule + '** ' + r.how).join('\n');

/** The brief a coding agent reads first. `who` is AGENTS.md (every agent) or CLAUDE.md (Claude Code). */
export function agentBrief(t, who) {
  const s = STARTERS[t];
  return [
    '# ' + who + ': ' + s.title + ', an app on Railu',
    '',
    who === 'CLAUDE.md' ? 'Claude Code reads this file. AGENTS.md says the same for other coding agents (Codex, Cursor); keep them in step.' : 'Every coding agent (Codex, Claude Code, Cursor) reads this file first. CLAUDE.md says the same for Claude Code; keep them in step.',
    '',
    '## What this app does',
    '',
    s.what + ' It is read only on Railu: it never trades, changes a setting or moves money.',
    '',
    'Scopes it asks for: ' + s.scopes.map((x) => '`' + x + '`').join(', ') + '. Events it handles: ' + s.events.map((x) => '`' + x + '`').join(', ') + '.',
    '',
    '## The rules (Railu’s, for every app)',
    '',
    rulesMd(),
    '',
    '## Commands',
    '',
    '```bash',
    'npm install',
    'npm test                 # unit tests; with RAILU_APP_ID and RAILU_APP_SECRET set, also against your sandbox (railu listen + railu trigger)',
    ...Object.keys(s.scripts).filter((k) => k !== 'test').map((k) => 'npm run ' + k.padEnd(15) + ' # ' + s.scripts[k]),
    'npx railu listen --forward http://localhost:3000/webhooks   # your sandbox events, signed, to this app',
    'npx railu trigger ' + s.events[0] + '                         # make one (every type: npx railu trigger --list)',
    '```',
    '',
    '## How the code is laid out',
    '',
    '- `receiver.mjs`: takes a delivery, verifies its signature over the raw body, handles each event id once. Do not loosen it.',
    ...s.layout.map((l) => '- ' + l),
    '- `test/sandbox.mjs`: runs `railu listen` and `railu trigger` for the tests, against the app’s own sandbox only.',
    '',
    '## When you change it',
    '',
    '- A new event type: read its schema in https://api.railu.ai/v1/openapi.json (`webhooks`), trigger it with `railu trigger <type>`, and add a test that triggers it.',
    '- Every test that reaches Railu uses the sandbox. Never point a test at a customer’s agents or a live grant.',
    '- A new scope: add it to the app’s manifest first; an owner can still approve fewer.',
    '',
    '## Where to look',
    '',
    '- The builders’ brief: https://docs.railu.dev/llms-builders.txt',
    '- Build from your terminal (the CLI and the builder MCP): https://docs.railu.dev/build-from-your-terminal/',
    '- The builder MCP: `claude mcp add railu-build -- npx -y ' + CLI_PKG + ' mcp` (Codex: `codex mcp add railu-build -- npx -y ' + CLI_PKG + ' mcp`), after `npx railu login`',
    '',
  ].join('\n');
}

/** Every file of a new project. `sources` maps template-relative and shared paths to their contents (index.mjs reads them). */
export function buildPlan({ name, template, appId, sources }) {
  const t = TEMPLATES.includes(template) ? template : 'pace-watch';
  const s = STARTERS[t], pkg = slug(name) || 'my-railu-' + t;
  const files = {};
  for (const [rel, body] of Object.entries((sources && sources[t]) || {})) files[rel] = body;
  for (const rel of SHARED) if (sources && sources.shared && sources.shared[rel] != null) files[rel] = sources.shared[rel];
  files['package.json'] = JSON.stringify({ name: pkg, private: true, type: 'module', description: s.title + ': a Railu app. ' + s.what, scripts: s.scripts, dependencies: { '@railu/sdk': SDK_RANGE }, devDependencies: { [CLI_PKG]: CLI_RANGE }, engines: { node: '>=20' } }, null, 2) + '\n';
  files['AGENTS.md'] = agentBrief(t, 'AGENTS.md');
  files['CLAUDE.md'] = agentBrief(t, 'CLAUDE.md');
  files['.env.example'] = ['RAILU_APP_ID=' + (appId || 'app_...') + '            # your app (railu apps)', 'RAILU_APP_SECRET=rl_appsec_...   # its client secret: never commit it', ...s.env, ''].join('\n');
  files['.gitignore'] = ['node_modules/', '.env', '*.cursor', '.pace-watch.json', 'events.csv', ''].join('\n');
  files['README.md'] = ['# ' + s.title, '', s.what, '', 'Made with `create-railu-app --template ' + t + '`. Read AGENTS.md (or CLAUDE.md) before you change it: it has Railu’s rules for every app.', '', '```bash', 'npm install', 'cp .env.example .env    # fill in your sandbox app', 'npx railu listen --forward http://localhost:3000/webhooks', 'npm start               # in another terminal', 'npx railu trigger ' + s.events[0], 'npm test', '```', ''].join('\n');
  return { name: pkg, template: t, files };
}
