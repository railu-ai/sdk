// 04 - Pace Watch: an open sample ops app (Epic 143 P6). It watches the agents a grant covers and says when a deal or
// campaign falls behind its pace, when a deal is declined, and when one of your webhook endpoints fails or pauses.
// Made by Railu as an example; read it, copy it, change it.
//
// What it shows, in order:
//   1. get a grant: the builder sandbox (Railu's own demo agents, read only, no owner needed) with the app's client
//      secret, or a token an account owner approved (RAILU_APP_TOKEN);
//   2. read the account event log with a cursor, and keep the cursor on disk, so a restart misses nothing;
//   3. use seq per agent to spot a gap (an event it never saw), and say so instead of guessing;
//   4. optionally take webhooks too (PACE_WATCH_PORT), verified with verifyWebhook, deduped by event id.
//
// Run:
//   npm i @railu/sdk
//   RAILU_APP_ID=app_... RAILU_APP_SECRET=rl_appsec_... node pace-watch.mjs        (sandbox: Railu's demo agents)
//   RAILU_APP_TOKEN=rl_app_... node pace-watch.mjs                                  (a grant an owner approved)
// Options: RAILU_BASE (default https://api.railu.ai), PACE_WATCH_ONCE=1 (read once and exit), PACE_WATCH_STATE (file),
//          PACE_WATCH_PORT + PACE_WATCH_SECRET (receive webhooks on that port, verified with that signing secret).
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Railu, verifyWebhook } from '@railu/sdk';

const BASE = process.env.RAILU_BASE || 'https://api.railu.ai';
const STATE = process.env.PACE_WATCH_STATE || '.pace-watch.json';
const ONCE = process.env.PACE_WATCH_ONCE === '1';
const POLL_MS = Number(process.env.PACE_WATCH_POLL_MS || 15000);
const fetchImpl = globalThis.__railuFetch || globalThis.fetch; // a test can hand in its own fetch

// ---- 1. a grant ------------------------------------------------------------------------------------------------------
async function appToken() {
  if (process.env.RAILU_APP_TOKEN) return process.env.RAILU_APP_TOKEN;
  const id = process.env.RAILU_APP_ID, secret = process.env.RAILU_APP_SECRET;
  if (!id || !secret) throw new Error('Set RAILU_APP_TOKEN, or RAILU_APP_ID and RAILU_APP_SECRET for the builder sandbox.');
  const asApp = new Railu({ token: secret, baseUrl: BASE, fetch: fetchImpl });
  const sb = await asApp.apps.sandboxGrant(id); // read only, on Railu's demo agents; asking again replaces it
  say('sandbox', 'got a read-only grant on ' + sb.grant.agents.map((a) => a.name).join(' and '));
  return sb.token;
}

// ---- 2. the cursor, kept on disk ---------------------------------------------------------------------------------
function loadState() { try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch { return { cursor: null, seq: {}, seen: [] }; } }
function saveState(s) { try { writeFileSync(STATE, JSON.stringify({ ...s, seen: s.seen.slice(-2000) })); } catch { /* a read-only disk: run without memory */ } }

// ---- 3. what an event means to an ops person ------------------------------------------------------------------------
const alerts = [];
function say(kind, text) { const line = new Date().toISOString().slice(11, 19) + '  ' + kind.padEnd(9) + ' ' + text; alerts.push({ kind, text }); console.log(line); }
function handle(e, state) {
  if (state.seen.includes(e.id)) return; // at least once: the same id can come twice (a redelivery, the webhook and the log)
  state.seen.push(e.id);
  const last = state.seq[e.agent_id];
  if (Number.isInteger(e.seq)) {
    if (last != null && e.seq > last + 1) say('gap', e.agent_id + ': events ' + (last + 1) + ' to ' + (e.seq - 1) + ' were not seen (read them from the log)');
    if (last == null || e.seq > last) state.seq[e.agent_id] = e.seq;
  }
  const d = e.data || {};
  if (e.type === 'pace.changed' && /behind|stalled|at_risk/.test(String(d.state || d.status || ''))) say('behind', e.agent_id + ': ' + (d.name || d.deal_id || d.campaign_id || 'a line') + ' is ' + (d.state || d.status) + (d.reason ? ' (' + d.reason + ')' : ''));
  else if (e.type === 'deal.declined') say('declined', e.agent_id + ': deal ' + (d.deal_id || '') + ' was declined' + (d.reason ? ': ' + d.reason : ''));
  else if (e.type === 'webhook.failing') say('failing', 'endpoint ' + d.url + ' failed ' + d.failures + ' deliveries in a row');
  else if (e.type === 'webhook.dropped') say('paused', 'endpoint ' + d.url + ' paused after 6 attempts; resume it, then redeliver since the pause');
  else if (e.type === 'app.suspended') say('stopped', 'Railu suspended this app: ' + (d.reason || ''));
}

async function pollOnce(railu, state) {
  let n = 0, page;
  do {
    page = await railu.app.events({ cursor: state.cursor || undefined, limit: 200 });
    for (const e of page.data) { handle(e, state); n++; }
    state.cursor = page.next_cursor; saveState(state);
  } while (page.has_more && page.data.length);
  return n;
}

// ---- 4. webhooks too, verified -------------------------------------------------------------------------------------
function listen(state) {
  const port = Number(process.env.PACE_WATCH_PORT), secret = process.env.PACE_WATCH_SECRET;
  if (!port || !secret) return null;
  const srv = createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      const v = await verifyWebhook(body, req.headers['railu-signature'], secret, { toleranceS: 300 });
      if (!v.verified) { res.writeHead(400).end('bad signature'); return; } /* 25 Dec 2026: verifyWebhook answers verified, never ok; checking ok refused every delivery */
      try { handle(JSON.parse(body), state); saveState(state); } catch { /* not JSON: ignore */ }
      res.writeHead(200).end('ok');
    });
  });
  srv.listen(port); say('listen', 'webhooks on :' + port);
  return srv;
}

export async function main() {
  const railu = new Railu({ token: await appToken(), baseUrl: BASE, fetch: fetchImpl });
  const me = await railu.app.get();
  say('grant', (me.grant.app_name || 'app') + ' reads ' + me.agents.length + ' agent(s): ' + me.scopes.join(', '));
  const state = loadState();
  const srv = listen(state);
  const n = await pollOnce(railu, state);
  say('read', n + ' event(s); cursor kept in ' + STATE);
  if (ONCE) { if (srv) srv.close(); return { events: n, alerts, agents: me.agents.map((a) => a.agent_id) }; }
  for (;;) { await new Promise((r) => setTimeout(r, POLL_MS)); try { await pollOnce(railu, state); } catch (e) { say('retry', String(e && e.message || e)); } }
}

if (import.meta.url === 'file://' + process.argv[1]) main().catch((e) => { console.error(e.message || e); process.exit(1); });
