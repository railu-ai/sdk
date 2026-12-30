// railu (Epic 170 P2): the CLI for builders, on @railu/sdk. Sign in with a device code, list and make apps, relay the
// app's own sandbox events to a server on your laptop with real signatures (no public URL), trigger any of the event
// types, tail and replay the stream, and run the builder MCP over stdio for a coding agent.
//
// Sandbox first: every trigger and every relayed event is a made-up event in the app's own sandbox. Nothing here trades,
// changes an account or reads a customer's agents. The CLI signs in to the builder's own account, never with an agent key.
import { hostname } from 'node:os';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Railu, RailuError } from './sdk.mjs';
import { baseUrl, configPath, credential, readConfig, writeConfig } from './config.mjs';
import { accountCommand, CliExit } from './account.mjs';

export const VERSION = '0.2.0';
const BOOL = new Set(['detach', 'json', 'once', 'no-browser', 'help', 'h', 'version', 'list', 'quiet', 'demo', 'all', 'follow', 'draft']);
const MULTI = new Set(['field', 'path', 'query']); // Epic 177: repeatable (railu api ... --field a=1 --field b=2)

/** argv -> { _: positionals, flag: value }. `--x y`, `--x=y`, booleans from BOOL. */
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { out._.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) { const [k, v0] = a.slice(2).split(/=(.*)/s); let v = v0; if (v === undefined) { if (BOOL.has(k) || argv[i + 1] == null || argv[i + 1].startsWith('--')) v = true; else v = argv[++i]; } if (MULTI.has(k) && v !== true) out[k] = [].concat(out[k] || [], v); else out[k] = v; }
    else if (a === '-h') out.help = true;
    else out._.push(a);
  }
  return out;
}

export const HELP = `railu ${VERSION}: Railu from your terminal

Account and agents (railu login gives an account key; it acts for your sandbox agents)
  railu login | logout | whoami
  railu init                       write railu.config.json for this project (agent, base; never a key)
  railu agents [use <agent_id>]    your agents; the one the other commands use by default
  railu releases                   what Railu has released, with each kit's version
  railu mandate [get]              the agent's mandate
  railu mandate set k=v ... [--draft]   change it (min_floor_cpm=5 floor_overrides='{"video|US":12}'); --draft saves to the draft
  railu mandate publish            publish the draft
  railu dry-run                    fly the draft through the test market, check by check
  railu deals [--all]              open deals; railu deals show <id>
  railu deals propose --counterparty <agent> --cpm 12.5 [--product id] [--days 30] [--impressions N]
  railu deals accept|decline <id>  railu deals counter <id> --cpm 11
  railu serve test [--format video] fire your tag once and say what filled
  railu pace                       the last 7 days: impressions and earned (the receipts' total) or spent
  railu activity [--follow]        what the agent did, newest first
  railu discover [--find ctv]      agents that fit you, with the fit
  railu campaigns | buys [show|pause|run <id>]
  railu creatives [upload <file>] [--bucket bkt_...]   Courier
  railu receipt verify <file>      check a signed receipt against Railu's published keys
  railu ledger export --buy <id>   a buy's impression ledger as CSV
  railu dev <agent.mjs>            run your own agent against the sandbox, with its activity beside it
  railu api <operationId> [--path k=v] [--query k=v] [--field k=v | --body JSON]   any /v1 operation
  railu api search <words>         find the operation
  railu completion zsh|bash

Building apps
  railu apps                       your apps
  railu apps create --name N --description D --domain example.com --contact you@example.com [--scopes events:read,deals:read] [--webhook-url URL]
  railu apps use <app_id>          the app the other commands use by default
  railu listen --forward http://localhost:3000/webhooks [--app app_...] [--events deal.accepted,pace.changed] [--demo]
                                   relay the app's sandbox events to a local server, signed as production signs them;
                                   --demo also relays the demo agents' live sandbox events (needs sandbox access)
  railu trigger <event.type> [--agent id] [--data '{"name":"My deal"}'] [--list]
                                   a made-up event of any type, in the app's own sandbox only
  railu sandbox scenarios         the scenarios a world can play
  railu sandbox create --scenario pace-behind [--seed s] [--speed 60x|max] [--detach]
                                   a seeded world in the app's own sandbox: the same seed sends the same events;
                                   follows it until done (pace-behind, webhook-failing, seller-blocks-buyer,
                                   screen-invalid, deal-countered)
  railu sandbox worlds | show <id> | ff <id> | teardown <id>
  railu events tail [--from sbx_0] [--once] [--json]
  railu replay --from sbx_0        send the stream's events again (same ids, redelivered: true)
  railu mcp                        the builder MCP over stdio (Claude Code: claude mcp add railu-build -- npx -y @railu/cli mcp)

  Every command takes --json, --base URL (or RAILU_BASE), --key (or RAILU_KEY), --agent (or RAILU_AGENT), --app (or RAILU_APP).
  Writes send an Idempotency-Key (repeat one with --idempotency-key). Exit codes: 0 ok, 1 refused, 2 usage, 3 not signed in or
  not allowed, 4 could not reach Railu. Live agents are changed by a person in the console.
  Docs: https://docs.railu.dev/reference/cli/`;

const nowHms = () => new Date().toISOString().slice(11, 19);
class Exit extends Error { constructor(code, msg) { super(msg); this.exitCode = code; } }
const fail = (msg) => { throw new Exit(1, msg); };
const errText = (e) => (e instanceof RailuError ? (e.message + (e.hint && !String(e.message).includes(e.hint) ? ' (' + e.hint + ')' : '')) : String((e && e.message) || e));

export async function main(argv, io = { out: (s) => process.stdout.write(s + '\n'), err: (s) => process.stderr.write(s + '\n'), env: process.env }) {
  const a = parseArgs(argv); const env = io.env; const cfg = readConfig(env);
  const base = baseUrl(env, cfg, a.base);
  const client = (timeoutMs) => new Railu({ baseUrl: base, token: credential(env, cfg), ...(timeoutMs ? { timeoutMs } : {}) });
  const [cmd, sub] = a._;
  if (a.version) return io.out(VERSION), 0;
  if (!cmd || a.help || cmd === 'help') return io.out(HELP), 0;
  const needKey = () => { if (!credential(env, cfg)) fail('Not signed in. Run `railu login` (building on Railu is by invitation: request access at https://build.railu.dev).'); };
  async function appId() {
    const id = a.app || env.RAILU_APP || cfg.app; if (id) return id;
    const apps = await client().apps.list().catch(() => []);
    const listed = apps.filter((x) => x.status !== 'unlisted');
    if (listed.length === 1) return listed[0].app_id;
    fail(listed.length ? 'Pick the app: --app app_... (or `railu apps use app_...`). Your apps: ' + listed.map((x) => x.app_id).join(', ') : 'No app yet. Make one: railu apps create --name ... (or create_app in the builder MCP).');
  }
  try {
    switch (cmd) {
      case 'login': return await login(a, io, base, cfg, env);
      case 'logout': { const { account_key: _k, email: _e, ...rest } = cfg; void _k; void _e; writeConfig(rest, env); io.out('Signed out. (The key still exists until you revoke it in the builder console, Account keys.)'); return 0; }
      case 'whoami': { needKey(); const r = await client().account.get(); io.out(a.json ? JSON.stringify(r) : ((r.account && r.account.email) || r.email || cfg.email || 'signed in') + (cfg.app ? '  (default app ' + cfg.app + ')' : '')); return 0; }
      case 'apps': {
        needKey();
        if (!sub || sub === 'list') {
          const apps = await client().apps.list();
          if (a.json) { io.out(JSON.stringify(apps)); return 0; }
          if (!apps.length) { io.out('No apps yet. Make one: railu apps create --name "My app" --description "What it does" --domain example.com --contact you@example.com'); return 0; }
          for (const x of apps) io.out([x.app_id, (x.name || '').padEnd(24), x.domain || '', x.domain_verified ? 'domain proved' : 'domain not proved', x.trust_tier || '', x.status || ''].join('  ') + (x.app_id === cfg.app ? '  (default)' : ''));
          return 0;
        }
        if (sub === 'use') { const id = a._[2]; if (!/^app_[0-9a-f]{12}$/.test(id || '')) fail('railu apps use app_...'); writeConfig({ ...cfg, app: id }, env); io.out('Default app: ' + id); return 0; }
        if (sub === 'create') {
          for (const k of ['name', 'description', 'domain', 'contact']) if (!a[k] || a[k] === true) fail('railu apps create needs --' + k);
          const r = await client().apps.create({ name: a.name, description: a.description, domain: a.domain, contact: a.contact, scopes: String(a.scopes || 'events:read').split(',').map((s) => s.trim()).filter(Boolean), ...(a['webhook-url'] ? { webhook_url: a['webhook-url'] } : {}) });
          if (a.json) { io.out(JSON.stringify(r)); return 0; }
          io.out('Created ' + r.app_id + ' (' + r.name + ').\nClient secret, shown once: ' + r.client_secret + '\nKeep it as RAILU_APP_SECRET. Next: railu listen --app ' + r.app_id + ' --forward http://localhost:3000/webhooks');
          if (!cfg.app) writeConfig({ ...cfg, app: r.app_id }, env);
          return 0;
        }
        fail('railu apps [list | create | use]');
      }
      case 'trigger': {
        needKey(); const id = await appId();
        if (a.list || !sub) { const box = await client().apps.sandbox(id); io.out(box.event_types.join('\n')); return sub ? 0 : (io.err('railu trigger <event.type>: one of the ' + box.event_types.length + ' above'), 1); }
        let data; if (a.data) { try { data = JSON.parse(a.data); } catch { fail('--data is JSON, e.g. --data \'{"name":"My deal"}\''); } }
        const r = await client().apps.trigger(id, sub, { agentId: a.agent, data });
        io.out(a.json ? JSON.stringify(r) : 'Triggered ' + r.event.type + ' ' + r.event.id + ' on ' + r.event.agent_id + ' (seq ' + r.event.seq + ', ' + r.next_cursor + ')' + (r.webhook ? ', also to ' + r.webhook : ''));
        return 0;
      }
      case 'sandbox': { // Epic 170 P3: worlds, named seeded scenarios in the app's own sandbox
        needKey(); const id = await appId(), A = client().apps;
        const line = (w) => w.world_id + '  ' + w.scenario + '  seed ' + w.seed + '  ' + w.speed + (typeof w.speed === 'number' ? 'x' : '') + '  ' + w.status + '  ' + w.events_sent + '/' + w.events_total + (w.next_event ? '  next ' + w.next_event.type + ' in ' + w.next_event.in_s + ' s' : '');
        if (sub === 'scenarios' || (sub === 'create' && !a.scenario)) {
          const r = await A.worlds(id); if (a.json) { io.out(JSON.stringify(r.scenarios)); return 0; }
          io.out(r.scenarios.map((x) => x.name.padEnd(22) + x.summary + '\n' + ' '.repeat(22) + x.events.join(' → ')).join('\n'));
          if (sub === 'create') { io.err('railu sandbox create --scenario <name>: one of the above'); return 2; } return 0;
        }
        if (sub === 'create') {
          const r = await A.createWorld(id, String(a.scenario), { seed: a.seed != null ? String(a.seed) : undefined, speed: a.speed != null ? String(a.speed) : undefined });
          const w = r.world;
          if (a.json && a.detach) { io.out(JSON.stringify(w)); return 0; }
          io.err('World ' + w.world_id + ': ' + w.scenario + ', seed ' + w.seed + ', ' + w.events_total + ' events over ' + w.plays_s + ' s' + (w.webhook ? ', also to ' + w.webhook : '') + '. Watch it with railu listen; same seed, same events.');
          if (a.detach) { io.out(w.world_id); return 0; }
          let seen = 0, cur = w;
          for (;;) { // follow it: each event as it is sent (the world keeps playing if you stop here)
            for (const x of (cur.sent || []).slice(seen)) io.out(a.json ? JSON.stringify(x) : nowHms() + '  ' + x.type + '  ' + x.event_id);
            seen = (cur.sent || []).length;
            if (cur.status !== 'running') break;
            await new Promise((res) => setTimeout(res, Math.max(250, Math.min(2000, ((cur.next_event && cur.next_event.in_s) || 1) * 1000))));
            cur = (await A.world(id, w.world_id)).world;
          }
          io.err('Done: ' + seen + ' events. Tear it down with railu sandbox teardown ' + w.world_id); return 0;
        }
        if (sub === 'worlds' || !sub) { const r = await A.worlds(id); io.out(a.json ? JSON.stringify(r.worlds) : r.worlds.length ? r.worlds.map(line).join('\n') : 'No worlds. Start one: railu sandbox create --scenario pace-behind (railu sandbox scenarios lists them)'); return 0; }
        const wid = a._[2]; if (!wid) fail('railu sandbox ' + sub + ' <world_id>');
        if (sub === 'show') { const r = await A.world(id, wid); io.out(a.json ? JSON.stringify(r.world) : line(r.world) + '\n' + r.world.sent.map((x) => '  ' + x.step + '  ' + x.type + '  ' + x.event_id).join('\n')); return 0; }
        if (sub === 'ff' || sub === 'fast-forward') { const r = await A.advanceWorld(id, wid); io.out(a.json ? JSON.stringify(r) : 'Sent ' + r.emitted + ' more: ' + line(r.world)); return 0; }
        if (sub === 'teardown' || sub === 'delete') { const r = await A.deleteWorld(id, wid); io.out(a.json ? JSON.stringify(r) : 'Torn down ' + r.world_id + ': ' + r.events_sent + ' sent, ' + r.events_not_sent + ' not sent.'); return 0; }
        fail('railu sandbox [scenarios | create --scenario <name> [--seed s] [--speed 60x|max] [--detach] | worlds | show <id> | ff <id> | teardown <id>]');
      }
      case 'listen': return await listen(a, io, client, await (needKey(), appId()));
      case 'events': {
        if (sub !== 'tail') fail('railu events tail [--from sbx_0] [--once]');
        needKey(); const id = await appId(); return await tail(a, io, client, id);
      }
      case 'replay': {
        needKey(); const id = await appId();
        const r = await client().apps.replay(id, a.from && a.from !== true ? a.from : 'sbx_0');
        io.out(a.json ? JSON.stringify(r) : (r.replayed ? 'Replayed ' + r.replayed + ' event(s) from ' + r.from + ': same ids, redelivered: true. A listener forwards them now.' : 'Nothing after ' + r.from + ' to replay.'));
        return 0;
      }
      case 'mcp': return await mcpStdio(io, base, credential(env, cfg));
      default: { const code = await accountCommand(cmd, a, { ...io, env }, env, cfg, (c) => writeConfig(c, env)); if (code !== undefined) return code; fail('Unknown command: ' + cmd + '\n\n' + HELP); }
    }
  } catch (e) {
    if (e instanceof Exit || e instanceof CliExit) { io.err(e.message); return e.exitCode; }
    io.err('railu: ' + errText(e)); return 1;
  }
}

async function login(a, io, base, cfg, env) {
  const anon = new Railu({ baseUrl: base });
  const d = await anon.auth.startDevice('railu CLI on ' + hostname().slice(0, 30));
  const consoleUrl = (base === 'https://api.railu.ai' ? 'https://console.railu.ai' : base) + '/v2/?v=device&code=' + encodeURIComponent(d.user_code); // Epic 177: every account owner has the console
  io.out('To sign in, open ' + consoleUrl + ' and approve the code\n\n    ' + d.user_code + '\n\n(builders can also use ' + d.verification_uri_complete + ')\nWaiting for you to approve it...');
  if (!a['no-browser']) { try { const opener = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open'; d.verification_uri_complete = consoleUrl; const args = process.platform === 'win32' ? ['/c', 'start', '', d.verification_uri_complete] : [d.verification_uri_complete]; spawn(opener, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* print only */ } }
  let interval = Math.max(1, Number(d.interval) || 2); const until = Date.now() + (Number(d.expires_in) || 600) * 1000;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, interval * 1000));
    try {
      const r = await anon.auth.pollDevice(d.device_code);
      const p = writeConfig({ ...cfg, account_key: r.account_key, email: r.email, ...(base !== 'https://api.railu.ai' ? { base } : {}) }, env);
      io.out('Signed in as ' + r.email + '. Account key ' + r.account_key.slice(0, 8) + '…' + r.account_key.slice(-4) + ' saved to ' + p + ' (' + r.scopes.join(', ') + ').');
      return 0;
    } catch (e) {
      const code = e && e.code;
      if (code === 'authorization_pending') continue;
      if (code === 'slow_down') { interval += 1; continue; }
      io.err(code === 'access_denied' ? 'Denied in the builder console.' : code === 'expired_token' ? 'The code expired. Run railu login again.' : 'railu login: ' + errText(e));
      return 1;
    }
  }
  io.err('The code expired. Run railu login again.'); return 1;
}

function lineOf(item, extra) { const e = item.event; return nowHms() + '  ' + String(e.type).padEnd(34) + ' ' + e.id + (e.redelivered ? ' (replay)' : '') + (extra ? '  ' + extra : ''); }

async function listen(a, io, client, id) {
  const fwd = a.forward && a.forward !== true ? String(a.forward) : null;
  if (fwd && !/^https?:\/\//.test(fwd)) throw new Exit(1, '--forward is a URL, e.g. http://localhost:3000/webhooks');
  const types = a.events && a.events !== true ? String(a.events).split(',').map((s) => s.trim()).filter(Boolean) : undefined;
  const box = await client().apps.sandbox(id);
  let cursor = a.from && a.from !== true ? String(a.from) : box.cursor;
  io.out('Ready. Relaying ' + id + '’s sandbox events' + (fwd ? ' to ' + fwd : '') + ' (from ' + cursor + ').');
  io.out('Your sandbox signing secret is ' + box.signing_secret + ' : verify each delivery with verifyWebhook(rawBody, req.headers[\'railu-signature\'], secret).');
  io.out('Trigger one in another terminal: railu trigger deal.accepted --app ' + id);
  const long = client(35000);
  let stop = false; process.once('SIGINT', () => { stop = true; io.out('\nStopped.'); process.exit(0); });
  const forward = async (item, tag) => {
    if (!fwd) { io.out(lineOf(item, tag)); return; }
    const t0 = Date.now(); let res = '';
    try { const r = await fetch(fwd, { method: 'POST', headers: item.delivery.headers, body: item.delivery.body, signal: AbortSignal.timeout(10000) }); res = '-> ' + r.status + ' (' + (Date.now() - t0) + ' ms)'; }
    catch (e) { res = '-> no answer from ' + fwd + ' (' + String((e && e.cause && e.cause.code) || (e && e.message) || e) + ')'; }
    io.out(lineOf(item, (tag ? tag + ' ' : '') + res));
  };
  if (a.demo) { // the demo agents' real sandbox events beside the triggered ones, from now, every two seconds
    let dc; try { dc = (await client().apps.demoEvents(id, { cursor: 'now' })).next_cursor; io.out('Also relaying the demo agents\u2019 live sandbox events (--demo).'); }
    catch (e) { throw new Exit(1, 'railu listen --demo needs sandbox access first (get_sandbox_access in the builder MCP, or Get sandbox access in the builder console): ' + errText(e)); }
    (async () => {
      while (!stop) {
        await new Promise((r) => setTimeout(r, 2000));
        try { const pg = await client().apps.demoEvents(id, { cursor: dc, signed: true, limit: 100, types }); for (const item of pg.data) await forward(item, '(demo)'); dc = pg.next_cursor; }
        catch (e) { io.err(nowHms() + '  the demo events did not answer (' + errText(e) + '); trying again'); }
      }
    })();
  }
  while (!stop) {
    let page;
    try { page = await long.apps.stream(id, { cursor, wait: 20, signed: true, limit: 100, types }); }
    catch (e) { io.err(nowHms() + '  the stream did not answer (' + errText(e) + '); trying again'); await new Promise((r) => setTimeout(r, 2000)); continue; }
    for (const item of page.data) await forward(item);
    cursor = page.next_cursor;
  }
  return 0;
}

async function tail(a, io, client, id) {
  let cursor = a.from && a.from !== true ? String(a.from) : undefined;
  const long = client(35000);
  for (;;) {
    const page = await long.apps.stream(id, { cursor, wait: a.once ? 0 : 20, limit: 100 });
    for (const item of page.data) io.out(a.json ? JSON.stringify(item.event) : lineOf(item, 'seq ' + item.event.seq + ' on ' + item.event.agent_id));
    cursor = page.next_cursor;
    if (a.once && !page.has_more) { if (!a.json) io.out('(' + cursor + ')'); return 0; }
  }
}

/** The builder MCP over stdio: each JSON-RPC line goes to <base>/mcp/build with the signed-in key; the answer comes back. */
async function mcpStdio(io, base, key) {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let chain = Promise.resolve();
  const send = async (line) => {
    let msg; try { msg = JSON.parse(line); } catch { io.out(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })); return; }
    try {
      const r = await fetch(base + '/mcp/build', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(key ? { authorization: 'Bearer ' + key } : {}) }, body: JSON.stringify(msg) });
      const text = await r.text(); if (!text || msg.id === undefined) return; // a notification has no answer
      io.out(JSON.stringify(JSON.parse(text)));
    } catch (e) { if (msg.id !== undefined) io.out(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: 'railu mcp could not reach ' + base + ': ' + String((e && e.message) || e) } })); }
  };
  rl.on('line', (line) => { if (line.trim()) chain = chain.then(() => send(line)); });
  await new Promise((r) => rl.on('close', r));
  await chain; return 0;
}

export { configPath };
