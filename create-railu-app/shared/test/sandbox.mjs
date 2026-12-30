// sandbox.mjs: what the tests use to run the app against Railu's sandbox, the way you do by hand: `railu listen
// --forward` relays the app's own sandbox events to this app on localhost, signed as production signs them, and
// `railu trigger <type>` makes one. Nothing here touches a customer's agents.
//
// Needs a sandbox app: RAILU_APP_ID and RAILU_APP_SECRET (from `railu apps create`, the builder MCP's create_app, or
// the builder console). Without them the sandbox tests are skipped and say so. RAILU_BASE points elsewhere than
// https://api.railu.ai; RAILU_CLI runs a local checkout of the CLI instead of `npx railu` (from @railu/cli).
import { spawn } from 'node:child_process';
import { Railu } from '@railu/sdk';

export const APP_ID = process.env.RAILU_APP_ID || '';
const SECRET = process.env.RAILU_APP_SECRET || '';
const BASE = process.env.RAILU_BASE || 'https://api.railu.ai';
export const SKIP = APP_ID && SECRET ? false : 'set RAILU_APP_ID and RAILU_APP_SECRET (a sandbox app) to run against railu listen and railu trigger';

const kids = new Set();
function run(args) {
  const [cmd, pre] = process.env.RAILU_CLI ? [process.execPath, [process.env.RAILU_CLI]] : ['npx', ['--yes', 'railu']];
  const ch = spawn(cmd, [...pre, ...args, '--app', APP_ID], { env: { ...process.env, RAILU_APP_SECRET: SECRET, RAILU_BASE: BASE, NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const h = { out: '', err: '', child: ch };
  ch.stdout.on('data', (d) => { h.out += d; }); ch.stderr.on('data', (d) => { h.err += d; });
  h.done = new Promise((r) => ch.on('exit', (code) => { kids.delete(ch); h.code = code; r(h); }));
  kids.add(ch); return h;
}
export const waitFor = async (fn, ms = 8000, every = 50) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, every)); } return null; };

/** The secret the sandbox stream is signed with (what railu listen prints), read with the app's client secret. */
export async function signingSecret() { return (await new Railu({ token: SECRET, baseUrl: BASE }).apps.sandbox(APP_ID)).signing_secret; }
/** A sandbox grant's app token (read only, on Railu's demo agents), for apps that read the account event log. */
export async function sandboxToken() { return (await new Railu({ token: SECRET, baseUrl: BASE }).apps.sandboxGrant(APP_ID)).token; }

/** railu listen --forward <url>, ready to relay. */
export async function listen(forwardUrl, extra = []) {
  const h = run(['listen', '--forward', forwardUrl, ...extra]);
  if (!(await waitFor(() => /Ready/.test(h.out), 15000))) throw new Error('railu listen did not start: ' + h.out + h.err);
  return { stop: () => h.child.kill(), output: () => h.out };
}
/** railu trigger <type>: the event as Railu made it (id, seq, data) and the cursors around it. */
export async function trigger(type, data) {
  const h = await run(['trigger', type, '--json', ...(data ? ['--data', JSON.stringify(data)] : [])]).done;
  if (h.code !== 0) throw new Error('railu trigger ' + type + ' failed: ' + h.out + h.err);
  return JSON.parse(h.out);
}
/** railu replay --from <cursor>: the events after it again (same ids, redelivered: true). */
export async function replay(from) {
  const h = await run(['replay', '--from', from, '--json']).done;
  if (h.code !== 0) throw new Error('railu replay failed: ' + h.out + h.err);
  return JSON.parse(h.out);
}
export function stopAll() { for (const k of kids) { try { k.kill(); } catch { /* gone */ } } }
/** Start an http server on a free local port: its base URL. */
export async function serve(server) { await new Promise((r) => server.listen(0, '127.0.0.1', r)); return 'http://127.0.0.1:' + server.address().port; }
