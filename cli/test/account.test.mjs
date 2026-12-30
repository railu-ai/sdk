// Epic 177: the account commands, against a local stand-in for the API. Checks what Railu would receive (the key, the
// agent header, an Idempotency-Key on every write) and the exit codes, never a real key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { main } from '../src/cli.mjs';
import { parsePairs, resolveContext, searchOps, operations } from '../src/account.mjs';

const KEY = 'rl_acct_' + 'a'.repeat(32), SEEN = [];
const DOC = { paths: { '/v1/deals/{deal_id}/pace': { get: { operationId: 'getDealPace', summary: 'A deal’s pace' } }, '/v1/agents': { get: { operationId: 'listAgents', summary: 'Your agents', security: [{ accountKeyAuth: [] }] } }, '/v1/campaigns': { post: { operationId: 'createCampaign', summary: 'Create a campaign' } } } };
function serve() {
  return new Promise((res) => {
    const srv = createServer((req, r) => {
      let raw = ''; req.on('data', (c) => { raw += c; }); req.on('end', () => {
        SEEN.push({ m: req.method, u: req.url, auth: req.headers.authorization, agent: req.headers['x-railu-agent'] || null, idem: req.headers['idempotency-key'] || null, body: raw ? JSON.parse(raw) : null });
        const j = (s, b) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(b)); };
        if (req.headers.authorization !== 'Bearer ' + KEY && !req.url.startsWith('/v1/releases') && !req.url.startsWith('/v1/openapi')) return j(401, { error: 'unauthorized' });
        if (req.url === '/v1/agents') return j(200, { data: [{ principal: 'acme-news', name: 'Acme', role: 'seller', mode: 'sandbox' }, { principal: 'live-one', role: 'seller', mode: 'live' }] });
        if (req.url === '/v1/seller/mandate' && req.method === 'PUT') return j(200, { ok: true });
        if (req.url === '/v1/deals' && req.method === 'POST') return j(201, { deal_id: 'deal_1' });
        if (req.url.startsWith('/v1/deals/deal_1/pace')) return j(200, { verdict: 'on_track' });
        if (req.url === '/v1/deals/deal_9/accept') return j(409, { error: 'deal_not_proposed', hint: 'Only a proposed deal can be accepted.' });
        if (req.url === '/v1/openapi.json') return j(200, DOC);
        j(404, { error: 'not_found' });
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
const run = async (base, args, extra = {}) => { const out = [], err = []; const env = { RAILU_CONFIG: join(mkdtempSync(join(tmpdir(), 'railu-acct-')), 'c.json'), RAILU_BASE: base, RAILU_KEY: KEY, RAILU_CWD: mkdtempSync(join(tmpdir(), 'railu-proj-')), ...extra }; const code = await main(args, { out: (s) => out.push(s), err: (s) => err.push(s), env }); return { code, out: out.join('\n'), err: err.join('\n') }; };

test('pure: settings pairs, which key and agent, operation search', () => {
  assert.deepEqual(parsePairs(['min_floor_cpm=5', 'floor_overrides={"video|US":12}', 'deals.auto=true', 'name=Acme']), { min_floor_cpm: 5, floor_overrides: { 'video|US': 12 }, deals: { auto: true }, name: 'Acme' });
  const c = resolveContext({ agent: 'x' }, { RAILU_KEY: KEY }, { account_key: 'rl_acct_other' }, {});
  assert.equal(c.key, KEY); assert.equal(c.keyFrom, 'RAILU_KEY'); assert.equal(c.agent, 'x'); assert.ok(c.accountKey);
  assert.equal(searchOps(operations(DOC), 'deal pace')[0].id, 'getDealPace');
});

test('agent commands send the key, the agent and an Idempotency-Key on writes; exit codes say what happened', async () => {
  const srv = await serve(); const base = 'http://127.0.0.1:' + srv.address().port;
  try {
    let r = await run(base, ['agents']); assert.equal(r.code, 0); assert.match(r.out, /acme-news/);
    SEEN.length = 0; r = await run(base, ['mandate', 'set', 'min_floor_cpm=5', '--agent', 'acme-news']);
    assert.equal(r.code, 0, r.err); const put = SEEN.find((x) => x.m === 'PUT');
    assert.equal(put.agent, 'acme-news'); assert.ok(put.idem && put.idem.length > 10); assert.deepEqual(put.body, { min_floor_cpm: 5 });
    SEEN.length = 0; r = await run(base, ['deals', 'propose', '--counterparty', 'brand-x', '--cpm', '12.5', '--agent', 'acme-news', '--idempotency-key', 'fixed-1']);
    assert.equal(r.code, 0, r.err); assert.equal(SEEN.find((x) => x.m === 'POST').idem, 'fixed-1');
    r = await run(base, ['deals', 'accept', 'deal_9', '--agent', 'acme-news']); assert.equal(r.code, 1); assert.match(r.err, /deal_not_proposed/);
    r = await run(base, ['agents'], { RAILU_KEY: 'rl_acct_' + 'b'.repeat(32) }); assert.equal(r.code, 3, 'a wrong key is exit 3');
    r = await run('http://127.0.0.1:1', ['agents']); assert.equal(r.code, 4, 'unreachable is exit 4');
    r = await run(base, ['deals', 'propose', '--agent', 'acme-news']); assert.equal(r.code, 2, 'usage is exit 2');
    SEEN.length = 0; r = await run(base, ['api', 'getDealPace', '--path', 'deal_id=deal_1', '--agent', 'acme-news']);
    assert.equal(r.code, 0, r.err); assert.match(r.out, /on_track/); assert.equal(SEEN.find((x) => x.u.startsWith('/v1/deals/')).agent, 'acme-news');
    r = await run(base, ['api', 'search', 'deal', 'pace']); assert.match(r.out, /getDealPace/);
  } finally { srv.close(); }
});
