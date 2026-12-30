// railu, the whole account (Epic 177, 30 Dec 2026): agents, mandate, deals, serve test, pace, activity, Discover, buys,
// creatives, receipts, the ledger, and every /v1 operation by name. The builder commands live in cli.mjs.
//
// Credentials, in order: --key, RAILU_KEY, the project's railu.config.json, the key from `railu login`. With an account
// key (rl_acct_) the agent commands act for one of the account's own SANDBOX agents (X-Railu-Agent); a live agent is
// changed by a person in the console. With an agent key (rl_test_ / rl_live_) they act as that agent. The agent: --agent,
// RAILU_AGENT, railu.config.json, then `railu agents use`.
//
// Every write sends an Idempotency-Key (a fresh one, or --idempotency-key to repeat one). --json prints the answer as it
// came. Exit codes: 0 ok, 1 refused by Railu, 2 usage, 3 not signed in or not allowed, 4 could not reach Railu.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { configPath } from './config.mjs';

export const EXIT = { ok: 0, refused: 1, usage: 2, auth: 3, network: 4 };
export class CliExit extends Error { constructor(code, msg) { super(msg); this.exitCode = code; } }
const usage = (m) => { throw new CliExit(EXIT.usage, m); };

/** The project's railu.config.json: this folder or the nearest one above it. */
export function projectConfig(cwd = process.cwd()) {
  let d = resolve(cwd);
  for (let i = 0; i < 20; i++) { const p = join(d, 'railu.config.json'); if (existsSync(p)) { try { return { path: p, ...JSON.parse(readFileSync(p, 'utf8')) }; } catch { return { path: p }; } } const up = dirname(d); if (up === d) break; d = up; }
  return {};
}

/** Which key and which agent a command runs with, and where each came from. Pure. */
export function resolveContext(a, env, cfg, proj) {
  const key = (a.key && a.key !== true && a.key) || env.RAILU_KEY || proj.key || cfg.account_key || '';
  const keyFrom = a.key && a.key !== true ? '--key' : env.RAILU_KEY ? 'RAILU_KEY' : proj.key ? 'railu.config.json' : cfg.account_key ? 'railu login' : '';
  const agent = (a.agent && a.agent !== true && a.agent) || env.RAILU_AGENT || proj.agent || cfg.agent || '';
  const base = String((a.base && a.base !== true && a.base) || env.RAILU_BASE || proj.base || cfg.base || 'https://api.railu.ai').replace(/\/$/, '');
  return { key, keyFrom, agent, base, accountKey: /^rl_acct_/.test(key) };
}

/** One call to Railu. { status, body, headers }; throws CliExit for auth (3) and network (4) failures, never prints. */
export async function call(ctx, method, path, body, { asAgent = false, idem, raw = false, fetchImpl = fetch } = {}) {
  if (!ctx.key && !/^\/v1\/(releases|compat\/matrix|legal|openapi\.json)$/.test(path.split('?')[0])) throw new CliExit(EXIT.auth, 'Not signed in. Run `railu login`, or set RAILU_KEY.');
  const h = { accept: 'application/json', 'user-agent': 'railu-cli' };
  if (ctx.key) h.authorization = 'Bearer ' + ctx.key;
  if (asAgent && ctx.accountKey) { if (!ctx.agent) throw new CliExit(EXIT.usage, 'Which agent? Pass --agent <id>, or run `railu agents use <id>` (railu agents lists them).'); h['x-railu-agent'] = ctx.agent; }
  if (body !== undefined && !(body instanceof Uint8Array)) h['content-type'] = 'application/json';
  if (method !== 'GET' && method !== 'HEAD') h['idempotency-key'] = idem || randomUUID();
  let r;
  try { r = await fetchImpl(ctx.base + path, { method, headers: h, body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body) }); }
  catch (e) { throw new CliExit(EXIT.network, 'Could not reach ' + ctx.base + ' (' + String((e && e.cause && e.cause.code) || (e && e.message) || e) + '). If you run inside a sandbox, allow api.railu.ai.'); }
  const text = await r.text(); let b = text;
  if (!raw) { try { b = text ? JSON.parse(text) : {}; } catch { b = text; } }
  if (r.status === 401 || (r.status === 403 && b && /unauthorized|not_your_agent|live_agent_console_only|insufficient_scope|account_key_required/.test(String(b.error || '')))) throw new CliExit(EXIT.auth, sayError(r.status, b));
  return { status: r.status, body: b, headers: r.headers };
}

export function sayError(status, b) {
  if (b && typeof b === 'object' && b.error) return 'Railu answered ' + status + ' ' + b.error + (b.hint ? ': ' + b.hint : '') + (b.docs_url ? ' (' + b.docs_url + ')' : '');
  return 'Railu answered ' + status + (typeof b === 'string' && b ? ': ' + b.slice(0, 200) : '');
}

/** `k=v` pairs to an object: numbers, true/false, null and JSON are read as such; a dotted key nests. Pure. */
export function parsePairs(pairs) {
  const out = {};
  for (const p of pairs || []) {
    const i = String(p).indexOf('='); if (i < 1) usage('Settings are key=value, e.g. min_floor_cpm=5 (got "' + p + '")');
    const k = p.slice(0, i), raw = p.slice(i + 1); let v = raw;
    if (/^-?\d+(\.\d+)?$/.test(raw)) v = Number(raw); else if (raw === 'true' || raw === 'false') v = raw === 'true'; else if (raw === 'null') v = null; else if (/^[[{"]/.test(raw)) { try { v = JSON.parse(raw); } catch { usage('Not valid JSON for ' + k + ': ' + raw); } }
    let o = out; const parts = k.split('.'); parts.slice(0, -1).forEach((s) => { o[s] = o[s] && typeof o[s] === 'object' ? o[s] : {}; o = o[s]; }); o[parts[parts.length - 1]] = v;
  }
  return out;
}

const table = (rows, cols) => { const w = cols.map((c, i) => Math.max(c.length, ...rows.map((r) => String(r[i] == null ? '' : r[i]).length))); return [cols.map((c, i) => c.toUpperCase().padEnd(w[i])).join('  '), ...rows.map((r) => r.map((x, i) => String(x == null ? '' : x).padEnd(w[i])).join('  '))].join('\n'); };
const usd = (micros) => '$' + (Number(micros || 0) / 1e6).toFixed(2);
const need = (r, ok = [200, 201, 202]) => { if (!ok.includes(r.status)) throw new CliExit(EXIT.refused, sayError(r.status, r.body)); return r.body; };
const list = (b, k) => (Array.isArray(b) ? b : (b && (b.data || b[k] || [])) || []);

async function sideOf(ctx, io) {
  const ag = ctx.accountKey ? (list((await call(ctx, 'GET', '/v1/agents')).body, 'agents').find((x) => x.principal === ctx.agent || x.agent_id === ctx.agent)) : null;
  const role = (ag && ag.role) || 'seller';
  return role === 'buyer' ? 'buyer' : 'seller';
}

/** The account commands. Returns an exit code, or undefined when `cmd` is not one of them. */
export async function accountCommand(cmd, a, io, env, cfg, writeCfg) {
  const proj = projectConfig(env.RAILU_CWD || process.cwd());
  const ctx = resolveContext(a, env, cfg, proj);
  const out = (human, json) => io.out(a.json ? JSON.stringify(json === undefined ? human : json, null, 2) : human);
  const [, sub, ...rest] = a._;
  switch (cmd) {
    case 'init': {
      const p = join(env.RAILU_CWD || process.cwd(), 'railu.config.json');
      const c = { agent: (a.agent && a.agent !== true && a.agent) || ctx.agent || '', base: ctx.base, mode: 'sandbox' };
      writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
      out('Wrote ' + p + ' (agent ' + (c.agent || 'not set: railu agents use <id>') + '). Keys never go in this file; it is safe to commit.', c); return 0;
    }
    case 'releases': {
      const b = need(await call(ctx, 'GET', '/v1/releases'));
      out(['Railu ' + b.contract + (b.latest ? ', ' + b.latest.date + ': ' + b.latest.title : ''), ...b.sdks.map((k) => '  ' + k.name.padEnd(32) + ' ' + String(k.version).padEnd(8) + ' ' + k.install)].join('\n'), b); return 0;
    }
    case 'agents': {
      if (sub === 'use') { const id = rest[0]; if (!id) usage('railu agents use <agent_id>'); writeCfg({ ...cfg, agent: id }); out('Default agent: ' + id + ' (saved in ' + configPath(env) + ').', { agent: id }); return 0; }
      if (!ctx.accountKey) usage('railu agents needs an account key: run `railu login` (an agent key is one agent).');
      const ags = list(need(await call(ctx, 'GET', '/v1/agents')), 'agents');
      out(ags.length ? table(ags.map((x) => [x.principal || x.agent_id, x.name || '', x.role || '', x.mode || (x.live ? 'live' : 'sandbox'), (x.principal || x.agent_id) === ctx.agent ? '← default' : '']), ['agent', 'name', 'side', 'mode', '']) : 'No agents yet. Make one in the console (Start) or POST /v1/agents.', ags); return 0;
    }
    case 'mandate': {
      if (!ctx.agent && ctx.accountKey) usage('Which agent? --agent <id> or railu agents use <id>.');
      const side = await sideOf(ctx, io);
      if (!sub || sub === 'get') { const b = need(await call(ctx, 'GET', '/v1/' + side + '/mandate', undefined, { asAgent: true })); out(JSON.stringify(b.mandate || b.published || b, null, 2), b); return 0; }
      if (sub === 'set') {
        const changes = parsePairs(rest); if (!Object.keys(changes).length) usage('railu mandate set key=value ... (e.g. min_floor_cpm=5 floor_overrides=\'{"video|US":12}\')');
        if (a.draft && ctx.accountKey) { const b = need(await call(ctx, 'PUT', '/v1/agents/' + encodeURIComponent(ctx.agent) + '/draft', { mandate: changes })); out('Saved to the draft. Try it: railu dry-run; publish it: railu mandate publish.', b); return 0; }
        const r = await call(ctx, 'PUT', '/v1/' + side + '/mandate', changes, { asAgent: true, idem: a['idempotency-key'] });
        const b = need(r, [200, 201, 202]);
        out(b.status === 'pending' || b.pending ? 'Looser settings wait their cool-off: ' + JSON.stringify(b.pending || b.changes || '') + ' (railu mandate get shows when).' : 'Mandate updated.', b); return 0;
      }
      if (sub === 'publish') { const b = need(await call(ctx, 'POST', '/v1/agents/' + encodeURIComponent(ctx.agent) + '/draft/publish', {})); out('Published.', b); return 0; }
      usage('railu mandate [get | set key=value ... [--draft] | publish]');
    }
    case 'dry-run': {
      if (!ctx.accountKey) usage('railu dry-run needs the account key (railu login): it runs your agent’s draft.');
      if (!ctx.agent) usage('Which agent? --agent <id> or railu agents use <id>.');
      const b = need(await call(ctx, 'POST', '/v1/agents/' + encodeURIComponent(ctx.agent) + '/draft/dry-run', {}), [200, 201, 202]);
      const rows = (b.checks || b.results || []).map((c) => [c.ok === false || c.verdict === 'worse' ? 'worse' : c.verdict || (c.ok ? 'ok' : ''), c.name || c.id || '', c.why || c.summary || '']);
      out(rows.length ? table(rows, ['', 'check', 'what happened']) : 'Dry run started: ' + (b.run_id || b.id || '') + '. Read it again with railu api getAgentDraftDryRun --path agent_id=' + ctx.agent, b); return 0;
    }
    case 'deals': {
      if (!sub || sub === 'list') {
        const b = need(await call(ctx, 'GET', '/v1/deals' + (a.all ? '' : '?open=1'), undefined, { asAgent: true }));
        const ds = list(b, 'deals');
        out(ds.length ? table(ds.map((d) => [d.deal_id, (d.name || '').slice(0, 34), d.status, d.pricing && d.pricing.cpm != null ? '$' + d.pricing.cpm : '', d.proposed_by || '']), ['deal', 'name', 'status', 'cpm', 'proposed by']) : 'No open deals.' + (a.all ? '' : ' (--all for every deal)'), b); return 0;
      }
      if (sub === 'show') { const id = rest[0] || usage('railu deals show <deal_id>'); const b = need(await call(ctx, 'GET', '/v1/deals/' + encodeURIComponent(id), undefined, { asAgent: true })); out(JSON.stringify(b, null, 2), b); return 0; }
      if (sub === 'propose') {
        const cp = a.counterparty || a.to; if (!cp || cp === true || !a.cpm) usage('railu deals propose --counterparty <agent> --cpm 12.5 [--product id] [--days 30] [--impressions 100000]');
        const now = Date.now(), days = Number(a.days) || 30;
        const body = { counterparty: cp, pricing: { model: 'fixed_cpm', cpm: Number(a.cpm) }, flight_start_ms: now + 3600000, flight_end_ms: now + days * 86400000, ...(a.product ? { product_ids: String(a.product).split(',') } : {}), ...(a.impressions ? { terms: { impressions_total: Number(a.impressions) } } : {}), ...(a.name ? { name: a.name } : {}) };
        const b = need(await call(ctx, 'POST', '/v1/deals', body, { asAgent: true, idem: a['idempotency-key'] }), [200, 201]);
        out('Proposed ' + (b.deal_id || (b.deal && b.deal.deal_id) || '') + ' to ' + cp + ' at $' + a.cpm + '.', b); return 0;
      }
      if (['accept', 'decline', 'counter'].includes(sub)) {
        const id = rest[0] || usage('railu deals ' + sub + ' <deal_id>' + (sub === 'counter' ? ' --cpm 11' : ''));
        const body = sub === 'counter' ? { cpm: Number(a.cpm) || usage('railu deals counter <deal_id> --cpm 11'), ...(a.reason ? { reason: a.reason } : {}) } : (a.reason ? { reason: a.reason } : {});
        const b = need(await call(ctx, 'POST', '/v1/deals/' + encodeURIComponent(id) + '/' + sub, body, { asAgent: true, idem: a['idempotency-key'] }));
        out((sub === 'accept' ? 'Accepted ' : sub === 'decline' ? 'Declined ' : 'Countered ') + id + (sub === 'counter' ? ' at $' + a.cpm : '') + '.', b); return 0;
      }
      usage('railu deals [list [--all] | show <id> | propose ... | accept <id> | decline <id> | counter <id> --cpm N]');
    }
    case 'serve': {
      if (sub !== 'test') usage('railu serve test [--format video|banner|native|audio]');
      if (ctx.accountKey && !ctx.agent) usage('Which agent? --agent <id> or railu agents use <id>.');
      const tags = list(need(await call(ctx, 'GET', '/v1/tags' + (ctx.accountKey ? '?agent_id=' + encodeURIComponent(ctx.agent) : ''), undefined, { asAgent: !ctx.accountKey })), 'tags');
      const tag = (a.tag && a.tag !== true && a.tag) || (tags[0] && (tags[0].tag_id || tags[0].id)); if (!tag) usage('No tag yet: make one in the console (Connect inventory) or POST /v1/tags.');
      const r = await call(ctx, 'GET', '/serve?tag=' + encodeURIComponent(tag) + '&format=' + encodeURIComponent(a.format || 'video') + '&test=1', undefined, { raw: true });
      const imp = r.headers.get('x-railu-impression') || r.headers.get('x-railu-iid') || '';
      const res = { status: r.status, tag, filled: r.status === 200 && String(r.body).length > 0, impression_id: imp || null, price: r.headers.get('x-railu-price') || null, reason: r.headers.get('x-railu-reason') || r.headers.get('x-ivt') || null };
      out('Tag ' + tag + ': ' + (res.filled ? 'filled' + (res.price ? ' at ' + res.price : '') + (imp ? ', impression ' + imp : '') : 'no fill' + (res.reason ? ' (' + res.reason + ')' : '')) + '.', res); return res.filled ? 0 : 1;
    }
    case 'pace': {
      const id = ctx.agent || usage('Which agent? --agent <id>.');
      const b = need(await call(ctx, 'GET', '/v1/monitoring?scope=agent&id=' + encodeURIComponent(id) + '&granularity=day&from=' + new Date(Date.now() - 7 * 86400000).toISOString(), undefined, { asAgent: true }));
      const rows = list(b, 'data').map((x) => [String(x.period_start_at).slice(0, 10), x.impressions ?? '', x.earned_micros != null ? usd(x.earned_micros) : x.spend_micros != null ? usd(x.spend_micros) : '', x.requests ?? '']);
      out(table(rows, ['day', 'impressions', b.view === 'buyer' ? 'spent' : 'earned', 'requests']) + '\nEarned is the receipts’ total: confirmed impressions at their clearing price.', b); return 0;
    }
    case 'activity': {
      let cursor = a.from && a.from !== true ? a.from : '';
      for (;;) {
        const b = need(await call(ctx, 'GET', '/v1/activity' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), undefined, { asAgent: true }));
        for (const e of list(b, 'activity')) io.out(a.json ? JSON.stringify(e) : [String(e.at || e.ts || '').slice(11, 19), (e.kind || e.type || '').padEnd(14), e.summary || e.text || e.reason || ''].join('  '));
        cursor = b.next_cursor || cursor;
        if (!a.follow) return 0;
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    case 'discover': {
      const q = a.find && a.find !== true ? '?q=' + encodeURIComponent(a.find) : '';
      const b = need(await call(ctx, 'GET', '/v1/discover' + q, undefined, { asAgent: true }));
      out(table(list(b, 'data').map((x) => [x.principal, (x.name || '').slice(0, 30), x.fit && x.fit.score != null ? x.fit.score + '%' : '', x.trading_with_you ? 'trading with you' : '']), ['agent', 'name', 'fit', '']), b); return 0;
    }
    case 'campaigns': { const b = need(await call(ctx, 'GET', '/v1/campaigns', undefined, { asAgent: true })); out(table(list(b, 'campaigns').map((c) => [c.campaign_id, (c.name || '').slice(0, 34), c.status, c.budget && c.budget.daily_cap != null ? '$' + c.budget.daily_cap + '/day' : '']), ['campaign', 'name', 'status', 'cap']), b); return 0; }
    case 'buys': {
      if (sub === 'pause' || sub === 'run') { const id = rest[0] || usage('railu buys ' + sub + ' <media_buy_id>'); const b = need(await call(ctx, 'POST', '/v1/media-buys/' + encodeURIComponent(id) + '/' + (sub === 'run' ? 'resume' : 'pause'), {}, { asAgent: true })); out((sub === 'run' ? 'Running ' : 'Paused ') + id + '.', b); return 0; }
      if (sub === 'show') { const id = rest[0] || usage('railu buys show <media_buy_id>'); const b = need(await call(ctx, 'GET', '/v1/media-buys/' + encodeURIComponent(id) + '/delivery', undefined, { asAgent: true })); out(JSON.stringify(b, null, 2), b); return 0; }
      const b = need(await call(ctx, 'GET', '/v1/media-buys', undefined, { asAgent: true })); out(table(list(b, 'media_buys').map((m) => [m.media_buy_id, m.status, m.budget != null ? '$' + m.budget : '', m.created_at ? String(m.created_at).slice(0, 10) : '']), ['buy', 'status', 'budget', 'created']), b); return 0;
    }
    case 'creatives': {
      if (sub === 'upload') {
        const file = rest[0] || usage('railu creatives upload <file> [--bucket bkt_...]');
        if (!ctx.accountKey) usage('Uploading to Courier needs the account key (railu login).');
        let bucket = a.bucket && a.bucket !== true ? a.bucket : ''; if (!bucket) { const bs = list(need(await call(ctx, 'GET', '/v1/buckets')), 'buckets'); bucket = bs[0] && (bs[0].bucket_id || bs[0].id); if (!bucket) usage('No bucket yet: railu api createBucket --field name=creatives'); }
        const bytes = new Uint8Array(readFileSync(file));
        const r = await call(ctx, 'POST', '/v1/buckets/' + encodeURIComponent(bucket) + '/upload?name=' + encodeURIComponent(basename(file)), bytes);
        const b = need(r, [200, 201]); out('Uploaded ' + basename(file) + ' to ' + bucket + (b.url ? ': ' + b.url : '') + '.', b); return 0;
      }
      if (!ctx.accountKey) usage('Courier needs the account key (railu login).');
      const bs = list(need(await call(ctx, 'GET', '/v1/buckets')), 'buckets'); const bucket = (a.bucket && a.bucket !== true && a.bucket) || (bs[0] && (bs[0].bucket_id || bs[0].id));
      if (!bucket) { out('No buckets yet.', []); return 0; }
      const b = need(await call(ctx, 'GET', '/v1/buckets/' + encodeURIComponent(bucket) + '/creatives'));
      out(table(list(b, 'creatives').map((c) => [c.name || c.key || c.creative_id, c.url || '', c.size != null ? c.size : '']), ['creative', 'url', 'bytes']), b); return 0;
    }
    case 'receipt': {
      if (sub !== 'verify') usage('railu receipt verify <receipt.json>');
      const file = rest[0] || usage('railu receipt verify <receipt.json>');
      let rec; try { rec = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { usage('Not a JSON receipt: ' + file); }
      const { verifyReceiptOffline } = await import('./receipt.mjs');
      const v = await verifyReceiptOffline(rec, { base: ctx.base });
      out(v.verified ? 'Verified: signed by Railu (' + v.kid + '), cleared at ' + (rec.cleared_cpm != null ? '$' + rec.cleared_cpm : '?') + '.' : 'NOT verified: ' + v.why, v); return v.verified ? 0 : 1;
    }
    case 'ledger': {
      if (sub !== 'export') usage('railu ledger export --buy <media_buy_id> > ledger.csv');
      const buy = a.buy && a.buy !== true ? a.buy : usage('railu ledger export --buy <media_buy_id> > ledger.csv');
      const r = await call(ctx, 'GET', '/v1/media-buys/' + encodeURIComponent(buy) + '/impressions.csv', undefined, { asAgent: true, raw: true });
      need(r); io.out(String(r.body).trimEnd()); return 0;
    }
    case 'dev': {
      const file = sub || usage('railu dev <your-agent.mjs>');
      if (!ctx.agent) usage('Which agent? --agent <id> or railu agents use <id> (a sandbox agent).');
      io.out('Running ' + file + ' against ' + ctx.base + ' as ' + ctx.agent + ' (sandbox). Its activity follows here; Ctrl-C stops both.');
      const child = spawn(process.execPath, [file], { stdio: 'inherit', env: { ...env, RAILU_BASE: ctx.base, RAILU_AGENT: ctx.agent, RAILU_KEY: ctx.key } });
      child.on('exit', (c) => { io.out('Your agent exited (' + c + ').'); process.exit(c || 0); });
      return accountCommand('activity', { ...a, follow: true, _: ['activity'] }, io, env, cfg, writeCfg);
    }
    case 'api': return apiCommand(a, io, ctx, sub, rest);
    case 'completion': { io.out(completionScript(sub || 'zsh')); return 0; }
    default: return undefined;
  }
}

/** The contract, fetched from the API and cached for a day beside the config. */
export async function loadContract(ctx, env, fetchImpl = fetch) {
  const p = join(dirname(configPath(env)), 'openapi.json');
  try { const s = JSON.parse(readFileSync(p, 'utf8')); if (Date.now() - (s._fetched || 0) < 86400000 && s.paths) return s; } catch { /* fetch it */ }
  let r; try { r = await fetchImpl(ctx.base + '/v1/openapi.json'); } catch (e) { throw new CliExit(EXIT.network, 'Could not reach ' + ctx.base + ' for the contract.'); }
  const doc = await r.json(); doc._fetched = Date.now();
  try { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(doc)); } catch { /* a cache only */ }
  return doc;
}

/** Every operation in the contract: { id, method, path, summary, auth }. Pure. */
export function operations(doc) {
  const ops = [];
  for (const [path, item] of Object.entries(doc.paths || {})) for (const [m, op] of Object.entries(item)) { if (!op || !op.operationId) continue; ops.push({ id: op.operationId, method: m.toUpperCase(), path, summary: op.summary || '', account: !!(op.security || []).some((s) => s.accountKeyAuth) }); }
  return ops;
}

/** Ranked matches for `railu api search words`. Pure. */
export function searchOps(ops, words) {
  const w = String(words || '').toLowerCase().split(/\s+/).filter(Boolean);
  return ops.map((o) => { const hay = (o.id + ' ' + o.path + ' ' + o.summary).toLowerCase(); const s = w.reduce((n, x) => n + (hay.includes(x) ? (o.id.toLowerCase().includes(x) ? 3 : 1) : -5), 0); return { o, s }; })
    .filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.o);
}

async function apiCommand(a, io, ctx, sub, rest) {
  const env = io.env || process.env;
  const doc = await loadContract(ctx, env);
  const ops = operations(doc);
  if (!sub || sub === 'search') {
    const hits = searchOps(ops, rest.join(' ')).slice(0, 25);
    io.out(a.json ? JSON.stringify(hits, null, 2) : hits.length ? table(hits.map((o) => [o.id, o.method, o.path, o.summary.slice(0, 60)]), ['operation', 'method', 'path', 'summary']) : 'Nothing matches. Try fewer words: railu api search pace');
    return 0;
  }
  const op = ops.find((o) => o.id === sub) || ops.find((o) => o.id.toLowerCase() === String(sub).toLowerCase());
  if (!op) { const near = searchOps(ops, sub).slice(0, 5).map((o) => o.id); usage('No operation ' + sub + (near.length ? '. Did you mean: ' + near.join(', ') + '?' : '. railu api search <words> lists them.')); }
  const pairs = (k) => [].concat(a[k] || []).filter((x) => x !== true);
  const pathP = parsePairs(pairs('path')), query = parsePairs(pairs('query')), fields = parsePairs(pairs('field'));
  let path = op.path.replace(/\{([^}]+)\}/g, (_, n) => { const v = pathP[n] != null ? pathP[n] : n === 'agent_id' && ctx.agent ? ctx.agent : null; if (v == null) usage(op.id + ' needs --path ' + n + '=...'); return encodeURIComponent(String(v)); });
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])).toString(); if (qs) path += '?' + qs;
  const body = op.method === 'GET' || op.method === 'DELETE' ? undefined : (a.body && a.body !== true ? JSON.parse(a.body) : fields);
  const r = await call(ctx, op.method, path, body, { asAgent: !op.account, idem: a['idempotency-key'] });
  io.out(JSON.stringify(r.body, null, 2));
  return r.status < 400 ? 0 : EXIT.refused;
}

export function completionScript(shell) {
  const cmds = 'login logout whoami init releases agents mandate dry-run deals serve pace activity discover campaigns buys creatives receipt ledger dev api completion apps listen trigger sandbox events replay mcp';
  if (shell === 'bash') return '# bash: eval "$(railu completion bash)"\n_railu() { COMPREPLY=($(compgen -W "' + cmds + '" -- "${COMP_WORDS[COMP_CWORD]}")); }\ncomplete -F _railu railu';
  return '# zsh: eval "$(railu completion zsh)"\n_railu() { local -a c; c=(' + cmds + '); _describe command c; }\ncompdef _railu railu';
}
