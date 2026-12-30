// The reconciliation export's tests. The first runs anywhere; the rest run against your app's own sandbox with
// `railu listen` and `railu trigger` (set RAILU_APP_ID and RAILU_APP_SECRET; see test/sandbox.mjs).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Railu } from '@railu/sdk';
import { COLUMNS, csvField, rowOf, createLedger, sortLedger, createReconcile, exportOnce } from '../app.mjs';
import { SKIP, listen, trigger, replay, serve, signingSecret, sandboxToken, waitFor, stopAll } from './sandbox.mjs';

after(stopAll);
const tmp = () => join(mkdtempSync(join(tmpdir(), 'railu-csv-')), 'events.csv');
const rows = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean);

test('fields are quoted when they must be; a row per event; each id once; sorted by agent and seq', () => {
  assert.equal(csvField('a,b'), '"a,b"'); assert.equal(csvField('say "hi"'), '"say ""hi"""'); assert.equal(csvField(null), '');
  assert.equal(rowOf({ id: 'evt_1', agent_id: 'b1', seq: 2, type: 'deal.accepted', created: 0, data: { deal_id: 'd1' } }).split(',')[6], 'd1');
  const f = tmp(); const l = createLedger(f);
  assert.equal(l.add({ id: 'evt_b', agent_id: 'b1', seq: 5, type: 'x' }), true); assert.equal(l.add({ id: 'evt_a', agent_id: 'b1', seq: 2, type: 'x' }), true); assert.equal(l.add({ id: 'evt_a', agent_id: 'b1', seq: 2, type: 'x' }), false);
  sortLedger(f); assert.deepEqual(rows(f).map((r) => r.split(',')[2]), ['event_id', 'evt_a', 'evt_b']);
  assert.equal(createLedger(f).ids.size, 2, 'a restart reads back the ids already written');
  assert.equal(rows(f)[0], COLUMNS.join(','));
});

test('triggered events land as rows once each, a replay adds nothing', { skip: SKIP }, async () => {
  const f = tmp(); const app = createReconcile({ secrets: await signingSecret(), file: f });
  const url = await serve(app.server); const l = await listen(url + '/webhooks');
  try {
    const first = await trigger('invoice.issued');
    await trigger('payment.recorded'); await trigger('deal.accepted');
    assert.ok(await waitFor(() => app.stats.handled >= 3), JSON.stringify(app.stats));
    await replay(first.cursor);
    assert.ok(await waitFor(() => app.stats.duplicates >= 3), JSON.stringify(app.stats));
    const r = rows(f); assert.equal(r.length, 4, 'the header and three rows'); assert.equal(new Set(r.slice(1).map((x) => x.split(',')[2])).size, 3);
    assert.ok(r.some((x) => x.includes('invoice.issued')) && r.every((x, i) => i === 0 || /,true$/.test(x)), 'marked sandbox');
  } finally { l.stop(); app.server.close(); }
});

test('the event log export reads from a cursor and carries on from it', { skip: SKIP }, async () => {
  const f = tmp(); const railu = new Railu({ token: await sandboxToken(), baseUrl: process.env.RAILU_BASE || 'https://api.railu.ai' });
  const a = await exportOnce(railu, f);
  assert.match(a.cursor, /^ec1_/); assert.ok(existsSync(f + '.cursor')); assert.equal(rows(f)[0], COLUMNS.join(','));
  const b = await exportOnce(railu, f);
  assert.equal(b.added, 0, 'the second run starts at the cursor: nothing twice');
});
