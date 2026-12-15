// client.test.mjs — unit tests against the BUILT client with a mock fetch.
// Run via: npm run build && node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Railu, RailuError } from '../dist/index.js';

const BASE = 'https://api.railu.ai';

/**
 * Build a mock fetch that records every call and returns canned Responses.
 * `responders` is an array of either a Response or a function (call) => Response,
 * consumed in order; the last one repeats if calls exceed the array.
 */
function mockFetch(responders) {
  const calls = [];
  const list = Array.isArray(responders) ? responders : [responders];
  const fn = async (url, init = {}) => {
    const call = { url, method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body };
    calls.push(call);
    const r = list[Math.min(calls.length - 1, list.length - 1)];
    return typeof r === 'function' ? r(call) : r;
  };
  fn.calls = calls;
  return fn;
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const PRODUCT = {
  product_id: 'ctv-video-15',
  name: 'CTV Video 15s',
  formats: ['video'],
  delivery_type: 'guaranteed',
  pricing: { model: 'cpm', cpm: 20, currency: 'USD' },
  floor_cpm: 12,
  geo: ['US'],
  availability: null,
};
const MEDIA_BUY = {
  media_buy_id: '11111111-1111-1111-1111-111111111111',
  status: 'pending',
  mode: 'sandbox',
  product_ids: ['ctv-video-15'],
  currency: 'USD',
};
const DELIVERY = {
  media_buy_id: MEDIA_BUY.media_buy_id,
  status: 'delivering',
  impressions: 100,
  spend: 2.0,
  currency: 'USD',
};
const PACING = {
  strategy: 'even',
  flight_start: '2026-08-10T00:00:00Z',
  flight_end: '2026-08-11T00:00:00Z',
  budget: 100,
  target_spend: 50,
  actual_spend: 40,
  reserved_spend: 5,
  pace_ratio: 0.8,
  in_flight: true,
  paced: false,
};

test('products.list: GET /v1/products, no auth header when token unset', async () => {
  const fetch = mockFetch(json(200, { products: [PRODUCT] }));
  const railu = new Railu({ fetch });
  const out = await railu.products.list();
  assert.deepEqual(out, [PRODUCT]);
  assert.equal(fetch.calls.length, 1);
  const c = fetch.calls[0];
  assert.equal(c.method, 'GET');
  assert.ok(c.url.startsWith(`${BASE}/v1/products`));
  assert.equal(c.headers.authorization, undefined);
});

test('products.list: brief arrays are CSV-serialized in the query', async () => {
  const fetch = mockFetch(json(200, { products: [] }));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  await railu.products.list({ formats: ['video', 'display'], geo: ['US', 'GB'], minDuration: 5, maxDuration: 30 });
  const u = new URL(fetch.calls[0].url);
  assert.equal(u.searchParams.get('formats'), 'video,display');
  assert.equal(u.searchParams.get('geo'), 'US,GB');
  assert.equal(u.searchParams.get('min_duration'), '5');
  assert.equal(u.searchParams.get('max_duration'), '30');
  // Auth present when token set.
  assert.equal(fetch.calls[0].headers.authorization, 'Bearer yp_test_x');
});

test('mediaBuys.create: POST + body maps productIds→product_ids + content-type', async () => {
  const fetch = mockFetch(json(201, MEDIA_BUY));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  const out = await railu.mediaBuys.create({ productIds: ['ctv-video-15'], budget: 25 });
  assert.deepEqual(out, MEDIA_BUY);
  const c = fetch.calls[0];
  assert.equal(c.method, 'POST');
  assert.equal(new URL(c.url).pathname, '/v1/media-buys');
  assert.equal(c.headers['content-type'], 'application/json');
  assert.deepEqual(JSON.parse(c.body), { product_ids: ['ctv-video-15'], budget: 25 });
});

test('mediaBuys.create: with flight window + pacing, wire body carries flight_start/flight_end/pacing', async () => {
  const fetch = mockFetch(json(201, MEDIA_BUY));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  await railu.mediaBuys.create({
    productIds: ['ctv-video-15'],
    budget: 25,
    flightStart: '2026-08-10T00:00:00Z',
    flightEnd: 1760000000000,
    pacing: 'even',
  });
  assert.deepEqual(JSON.parse(fetch.calls[0].body), {
    product_ids: ['ctv-video-15'],
    budget: 25,
    flight_start: '2026-08-10T00:00:00Z',
    flight_end: 1760000000000,
    pacing: 'even',
  });
});

test('mediaBuys.create: without flight/pacing sends exactly {product_ids, budget} (no pacing keys)', async () => {
  const fetch = mockFetch(json(201, MEDIA_BUY));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  await railu.mediaBuys.create({ productIds: ['ctv-video-15'], budget: 25 });
  const body = JSON.parse(fetch.calls[0].body);
  assert.deepEqual(body, { product_ids: ['ctv-video-15'], budget: 25 });
  assert.ok(!('flight_start' in body));
  assert.ok(!('flight_end' in body));
  assert.ok(!('pacing' in body));
});

test('mediaBuys.delivery: GET path with encoded id', async () => {
  const fetch = mockFetch(json(200, DELIVERY));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  const out = await railu.mediaBuys.delivery(MEDIA_BUY.media_buy_id);
  assert.deepEqual(out, DELIVERY);
  assert.equal(new URL(fetch.calls[0].url).pathname, `/v1/media-buys/${MEDIA_BUY.media_buy_id}/delivery`);
});

test('mediaBuys.pacing: GET path with encoded id, returns the body', async () => {
  const fetch = mockFetch(json(200, PACING));
  const railu = new Railu({ fetch, token: 'yp_test_x' });
  const out = await railu.mediaBuys.pacing(MEDIA_BUY.media_buy_id);
  assert.deepEqual(out, PACING);
  const c = fetch.calls[0];
  assert.equal(c.method, 'GET');
  assert.equal(new URL(c.url).pathname, `/v1/media-buys/${MEDIA_BUY.media_buy_id}/pacing`);
});

test('mediaBuys.pacing: 2xx missing strategy → typed invalid_response', async () => {
  const railu = new Railu({ baseUrl: BASE, token: 't', fetch: mockFetch(json(200, { budget: 100 })) });
  await assert.rejects(() => railu.mediaBuys.pacing('id'), (e) => e instanceof RailuError && e.code === 'invalid_response');
});

test('connect.register: POST /v1/connect/register, returns credential', async () => {
  const cred = { ok: true, token: 'yp_test_' + 'a'.repeat(32), principal: 'agent-1', mode: 'sandbox', role: 'buyer' };
  const fetch = mockFetch(json(201, cred));
  const railu = new Railu({ fetch });
  const out = await railu.connect.register({ name: 'x', role: 'buyer', advertiserDomains: ['a.com'] });
  assert.deepEqual(out, cred);
  const c = fetch.calls[0];
  assert.equal(c.method, 'POST');
  assert.equal(new URL(c.url).pathname, '/v1/connect/register');
  assert.deepEqual(JSON.parse(c.body), { name: 'x', role: 'buyer', advertiser_domains: ['a.com'] });
});

test('connect.status / certify / promote hit the right method+path', async () => {
  const view = { principal: 'p', role: 'buyer', mode: 'sandbox', status: 'active', created_at: '2026-08-10' };
  const statusFetch = mockFetch(json(200, view));
  const yp1 = new Railu({ fetch: statusFetch, token: 't' });
  assert.deepEqual(await yp1.connect.status(), view);
  assert.equal(statusFetch.calls[0].method, 'GET');
  assert.equal(new URL(statusFetch.calls[0].url).pathname, '/v1/connect/status');

  const certFetch = mockFetch(json(200, { ok: true, status: 'certified' }));
  const yp2 = new Railu({ fetch: certFetch, token: 't' });
  await yp2.connect.certify({ mediaBuyId: 'mb-1' });
  assert.equal(certFetch.calls[0].method, 'POST');
  assert.equal(new URL(certFetch.calls[0].url).pathname, '/v1/connect/certify');
  assert.deepEqual(JSON.parse(certFetch.calls[0].body), { media_buy_id: 'mb-1' });

  const promoFetch = mockFetch(json(200, { ok: true, token: 'yp_live_x', mode: 'live', principal: 'p' }));
  const yp3 = new Railu({ fetch: promoFetch, token: 't' });
  await yp3.connect.promote();
  assert.equal(promoFetch.calls[0].method, 'POST');
  assert.equal(new URL(promoFetch.calls[0].url).pathname, '/v1/connect/promote');
});

test('health / openapi', async () => {
  const hFetch = mockFetch(json(200, { ok: true, service: 'railu', version: '1.0.0' }));
  const railu = new Railu({ fetch: hFetch });
  assert.deepEqual(await railu.health(), { ok: true, service: 'railu', version: '1.0.0' });
  assert.equal(new URL(hFetch.calls[0].url).pathname, '/v1/health');

  const oFetch = mockFetch(json(200, { openapi: '3.1.0' }));
  const yp2 = new Railu({ fetch: oFetch });
  assert.deepEqual(await yp2.openapi(), { openapi: '3.1.0' });
  assert.equal(new URL(oFetch.calls[0].url).pathname, '/v1/openapi.json');
});

for (const [status, code] of [[401, 'unauthorized'], [403, 'buy_not_owned_or_missing'], [404, 'unknown_media_buy'], [429, 'qps_exceeded']]) {
  test(`non-2xx ${status} → RailuError with .status and .code`, async () => {
    // Use POST create so 429 does not retry (isolates the error mapping).
    const secretToken = 'yp_test_SECRET_TOKEN_zzz';
    const fetch = mockFetch(json(status, { error: code }));
    const railu = new Railu({ fetch, token: secretToken });
    await assert.rejects(
      () => railu.mediaBuys.create({ productIds: ['x'], budget: 1 }),
      (err) => {
        assert.ok(err instanceof RailuError);
        assert.equal(err.status, status);
        assert.equal(err.code, code);
        // Token must never leak into the error message.
        assert.ok(!err.message.includes(secretToken));
        return true;
      },
    );
  });
}

test('create does NOT retry on 429 — exactly one fetch, then throws', async () => {
  let n = 0;
  const fetch = mockFetch((/* call */) => { n++; return json(429, { error: 'qps_exceeded' }); });
  const railu = new Railu({ fetch, token: 't' });
  await assert.rejects(() => railu.mediaBuys.create({ productIds: ['x'], budget: 1 }), RailuError);
  assert.equal(n, 1, 'create must not retry (no double-spend)');
  assert.equal(fetch.calls.length, 1);
});

test('GET products DOES retry once on 429 (429 then 200 → 2 calls, resolves)', async () => {
  const fetch = mockFetch([json(429, { error: 'qps_exceeded' }), json(200, { products: [PRODUCT] })]);
  const railu = new Railu({ fetch, token: 't' });
  const out = await railu.products.list();
  assert.deepEqual(out, [PRODUCT]);
  assert.equal(fetch.calls.length, 2);
});

test('GET delivery DOES retry once on 429', async () => {
  const fetch = mockFetch([json(429, { error: 'qps_exceeded' }), json(200, DELIVERY)]);
  const railu = new Railu({ fetch, token: 't' });
  const out = await railu.mediaBuys.delivery('mb-1');
  assert.deepEqual(out, DELIVERY);
  assert.equal(fetch.calls.length, 2);
});

test('GET retry gives up after one retry (429 twice → 2 calls, throws)', async () => {
  const fetch = mockFetch(json(429, { error: 'qps_exceeded' }));
  const railu = new Railu({ fetch, token: 't' });
  await assert.rejects(() => railu.products.list(), RailuError);
  assert.equal(fetch.calls.length, 2, 'at most one retry');
});

test('onboard() returns a Railu bound to the new token', async () => {
  const newTok = 'yp_test_' + 'b'.repeat(32);
  // First call: register on the parent (no auth). Second call: delivery on the child (carries new token).
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? 'GET', headers: init.headers ?? {} });
    if (new URL(url).pathname === '/v1/connect/register') {
      return json(201, { ok: true, token: newTok, principal: 'p', mode: 'sandbox', role: 'buyer' });
    }
    return json(200, DELIVERY);
  };
  fetch.calls = calls;
  const parent = new Railu({ fetch });
  const sandbox = await parent.connect.onboard({ name: 'agent' });
  assert.ok(sandbox instanceof Railu);
  await sandbox.mediaBuys.delivery('mb-1');
  // register call carried no auth; the child's delivery call carries the new token.
  assert.equal(calls[0].headers.authorization, undefined);
  assert.equal(calls[1].headers.authorization, `Bearer ${newTok}`);
});

test('token never appears in any recorded request URL', async () => {
  const tok = 'yp_test_secret_' + 'c'.repeat(20);
  const fetch = mockFetch([
    json(200, { products: [] }),
    json(201, MEDIA_BUY),
    json(200, DELIVERY),
    json(200, { principal: 'p', role: 'buyer', mode: 'sandbox', status: 'active', created_at: 'x' }),
  ]);
  const railu = new Railu({ fetch, token: tok });
  await railu.products.list({ formats: ['video'] });
  await railu.mediaBuys.create({ productIds: ['x'], budget: 1 });
  await railu.mediaBuys.delivery('mb-1');
  await railu.connect.status();
  for (const c of fetch.calls) {
    assert.ok(!c.url.includes(tok), `token leaked into URL: ${c.url}`);
  }
});

// --- Hardening: a malformed/empty 2xx must surface as a typed RailuError('invalid_response'),
//     never an untyped TypeError or a silent `as T` lie (adversarial-pass finding). ---
test('products.list: empty 2xx body → RailuError(invalid_response), not TypeError', async () => {
  const railu = new Railu({ baseUrl: BASE, fetch: mockFetch(new Response('', { status: 200 })) });
  await assert.rejects(() => railu.products.list(), (e) => e instanceof RailuError && e.code === 'invalid_response');
});

test('products.list: 2xx body missing products[] → typed invalid_response', async () => {
  const railu = new Railu({ baseUrl: BASE, fetch: mockFetch(json(200, { nope: true })) });
  await assert.rejects(() => railu.products.list(), (e) => e instanceof RailuError && e.code === 'invalid_response');
});

test('mediaBuys.create: 201 without media_buy_id → typed invalid_response (no silent cast)', async () => {
  const railu = new Railu({ baseUrl: BASE, token: 't', fetch: mockFetch(json(201, {})) });
  await assert.rejects(() => railu.mediaBuys.create({ productIds: ['x'], budget: 1 }), (e) => e instanceof RailuError && e.code === 'invalid_response');
});

test('mediaBuys.delivery: 200 with wrong shape → typed invalid_response', async () => {
  const railu = new Railu({ baseUrl: BASE, token: 't', fetch: mockFetch(json(200, [1, 2, 3])) });
  await assert.rejects(() => railu.mediaBuys.delivery('id'), (e) => e instanceof RailuError && e.code === 'invalid_response');
});

test('a well-formed 2xx still passes the validator', async () => {
  const railu = new Railu({ baseUrl: BASE, fetch: mockFetch(json(200, { products: [PRODUCT] })) });
  const out = await railu.products.list();
  assert.equal(out.length, 1);
});

// Epic 128 P3: the account key routes
test('account key: caps go out in snake_case micros; a loosening surfaces as RailuError with its code', async () => {
  const f = mockFetch([json(200, { agent_id: 'a1', caps: { daily_micros: 5000000, monthly_micros: null }, changed: true }), json(403, { error: 'loosening_needs_owner', fields: ['daily_micros'], hint: 'An account key can only tighten.' })]);
  const railu = new Railu({ baseUrl: BASE, token: 'rl_acct_' + '0'.repeat(32), fetch: f });
  const r = await railu.agents.setCaps('a1', { dailyMicros: 5000000 });
  assert.equal(r.changed, true);
  assert.equal(f.calls[0].method, 'PUT');
  assert.equal(String(f.calls[0].url), BASE + '/v1/agents/a1/caps');
  assert.deepEqual(JSON.parse(f.calls[0].body), { daily_micros: 5000000 });
  assert.equal(f.calls[0].headers.authorization, 'Bearer rl_acct_' + '0'.repeat(32));
  const e = await railu.agents.setCaps('a1', { dailyMicros: 9000000 }).catch((x) => x);
  assert.ok(e instanceof RailuError);
  assert.equal(e.code, 'loosening_needs_owner');
  assert.equal(f.calls.length, 2, 'a refused write is never retried');
});

test('account key: a bucket upload sends the file as is, with its content type and the details in the query', async () => {
  const f = mockFetch(json(201, { creative: { crid: 'cr_1' } }));
  const railu = new Railu({ baseUrl: BASE, token: 'rl_acct_' + '1'.repeat(32), fetch: f });
  const bytes = new Uint8Array([137, 80, 78, 71]);
  await railu.buckets.upload('bkt_1', bytes, { contentType: 'image/png', filename: 'a.png', width: 300, height: 250, clickUrl: 'https://x.example/' });
  const c = f.calls[0];
  const u = new URL(String(c.url));
  assert.equal(c.method, 'POST');
  assert.equal(u.pathname, '/v1/buckets/bkt_1/upload');
  assert.equal(c.headers['content-type'], 'image/png');
  assert.equal(c.body, bytes);
  assert.equal(u.searchParams.get('filename'), 'a.png');
  assert.equal(u.searchParams.get('width'), '300');
  assert.equal(u.searchParams.get('click_url'), 'https://x.example/');
});
