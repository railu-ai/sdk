// Pace Watch's tests. The first runs anywhere; the rest run against your app's own sandbox with `railu listen` and
// `railu trigger` (set RAILU_APP_ID and RAILU_APP_SECRET; see test/sandbox.mjs). Nothing reaches a customer's agents.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { paceAlert, createPaceWatch } from '../app.mjs';
import { SKIP, listen, trigger, replay, serve, signingSecret, waitFor, stopAll } from './sandbox.mjs';

after(stopAll);

test('what each event means', () => {
  assert.equal(paceAlert({ type: 'pace.changed', agent_id: 'b1', data: { name: 'CTV deal', state: 'behind' } }).kind, 'behind');
  assert.equal(paceAlert({ type: 'pace.changed', agent_id: 'b1', data: { state: 'on_pace' } }), null);
  assert.equal(paceAlert({ type: 'deal.declined', data: { deal_id: 'd1' } }).kind, 'declined');
  assert.equal(paceAlert({ type: 'deal.accepted', data: {} }), null);
});

test('a triggered pace.changed (behind) and deal.declined each alert once; a replay does not alert again', { skip: SKIP }, async () => {
  const app = createPaceWatch({ secrets: await signingSecret(), say: () => {} });
  const url = await serve(app.server);
  const l = await listen(url + '/webhooks');
  try {
    const a = await trigger('pace.changed', { state: 'behind', name: 'Sandbox CTV deal' });
    await trigger('deal.declined');
    await trigger('deal.accepted');
    assert.ok(await waitFor(() => app.stats.handled >= 3), 'listen relayed all three: ' + JSON.stringify(app.stats));
    assert.deepEqual(app.alerts.map((x) => x.kind).sort(), ['behind', 'declined']);
    assert.equal(app.stats.refused, 0, 'every relayed delivery verifies');
    await replay(a.cursor);
    assert.ok(await waitFor(() => app.stats.duplicates >= 3), 'the replayed copies arrived: ' + JSON.stringify(app.stats));
    assert.equal(app.alerts.length, 2, 'the same ids: no second alert');
  } finally { l.stop(); app.server.close(); }
});

test('a delivery that does not verify is refused and handled by nobody', { skip: SKIP }, async () => {
  const app = createPaceWatch({ secrets: await signingSecret(), say: () => {} });
  const url = await serve(app.server);
  try {
    const r = await fetch(url + '/webhooks', { method: 'POST', headers: { 'content-type': 'application/json', 'railu-signature': 't=' + Math.floor(Date.now() / 1000) + ',v1=' + '0'.repeat(64) }, body: JSON.stringify({ id: 'evt_forged', type: 'pace.changed', data: { state: 'behind' } }) });
    assert.equal(r.status, 400); assert.equal(app.alerts.length, 0);
  } finally { app.server.close(); }
});
