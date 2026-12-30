// Pace Watch: tells you when a deal or a campaign falls behind its pace, when a deal is declined or countered, and when
// one of your webhook endpoints is failing. A Railu starter (create-railu-app --template pace-watch), based on
// Railu's open sample 04-pace-watch.
//
// Two ways in, both read only:
//   - webhooks: Railu delivers events here (in development, `railu listen --forward http://localhost:3000/webhooks`);
//     every one is verified and handled once (receiver.mjs);
//   - the account event log (RAILU_APP_TOKEN, a grant an owner approved): read from a cursor kept on disk, so a restart
//     misses nothing, at most every POLL_MS.
// Run: RAILU_WEBHOOK_SECRET=whsec_... npm start   (add RAILU_APP_TOKEN=rl_app_... to read the event log as well)
import { readFileSync, writeFileSync } from 'node:fs';
import { Railu } from '@railu/sdk';
import { createReceiver } from './receiver.mjs';

const BEHIND = /behind|stalled|at_risk|under/;

/** What an event means to an ops person: { kind, text } or null. Pure. */
export function paceAlert(e) {
  const d = (e && e.data) || {}, who = e.agent_id || 'an agent', what = d.name || d.deal_id || d.campaign_id || 'a line';
  if (e.type === 'pace.changed' && BEHIND.test(String(d.state || d.status || ''))) return { kind: 'behind', text: who + ': ' + what + ' is ' + (d.state || d.status) + (d.summary ? ' (' + d.summary + ')' : '') };
  if (e.type === 'deal.declined') return { kind: 'declined', text: who + ': deal ' + (d.name || d.deal_id) + ' was declined' + (d.reason_code ? ' (' + d.reason_code + ')' : '') };
  if (e.type === 'deal.countered') return { kind: 'countered', text: who + ': deal ' + (d.name || d.deal_id) + ' was countered; terms changed: ' + [].concat(d.terms_changed || []).join(', ') };
  if (e.type === 'webhook.failing') return { kind: 'failing', text: 'endpoint ' + d.url + ' failed ' + d.failures + ' deliveries in a row (last ' + d.last_code + ')' };
  if (e.type === 'webhook.dropped') return { kind: 'paused', text: 'endpoint ' + d.url + ' paused after ' + (d.attempts || 6) + ' attempts: resume it, then redeliver from the event log' };
  if (e.type === 'app.version_behind') return { kind: 'version', text: 'this app runs at ' + d.pinned_version + ', the API is at ' + d.current_version + ': ' + [].concat(d.changes || []).slice(0, 2).join('; ') };
  return null;
}

export function createPaceWatch({ secrets, say = (a) => console.log(new Date().toISOString().slice(11, 19) + '  ' + a.kind.padEnd(9) + ' ' + a.text) } = {}) {
  const alerts = [], seen = new Set(); // the same event can come by webhook and from the log: handle it once
  const onEvent = (e) => { if (seen.has(e.id)) return; seen.add(e.id); const a = paceAlert(e); if (a) { alerts.push({ ...a, event_id: e.id }); say(a); } };
  return { ...createReceiver({ secrets, onEvent }), alerts, onEvent };
}

/** One read of the account event log from the cursor in `stateFile`: every page, the cursor saved after each. */
export async function pollOnce(railu, onEvent, stateFile = '.pace-watch.json') {
  let st = { cursor: null }; try { st = JSON.parse(readFileSync(stateFile, 'utf8')); } catch { /* the first run */ }
  let n = 0, page;
  do {
    page = await railu.app.events({ cursor: st.cursor || undefined, limit: 200 });
    for (const e of page.data) { await onEvent(e); n++; }
    st.cursor = page.next_cursor; writeFileSync(stateFile, JSON.stringify(st));
  } while (page.has_more && page.data.length);
  return n;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const port = Number(process.env.PORT || 3000);
  const app = createPaceWatch({ secrets: process.env.RAILU_WEBHOOK_SECRET });
  app.server.listen(port, () => console.log('Pace Watch: webhooks on http://localhost:' + port + '/webhooks'));
  if (process.env.RAILU_APP_TOKEN) {
    const railu = new Railu({ token: process.env.RAILU_APP_TOKEN, baseUrl: process.env.RAILU_BASE || 'https://api.railu.ai' });
    const every = Number(process.env.POLL_MS || 15000);
    const tick = () => pollOnce(railu, app.onEvent).catch((e) => console.error('event log: ' + ((e && e.message) || e))).finally(() => setTimeout(tick, every));
    tick();
  }
}
