// Epic 143 G19: verifyWebhook checks a delivery exactly as the worker signs it (src/webhooks.js webhookSigHeader).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyWebhook } from '../dist/index.js';

const secret = 'whsec_0123456789abcdef0123456789abcdef';
const body = JSON.stringify({ id: 'evt_' + 'a'.repeat(32), type: 'deal.accepted', created: 1766400000, agent_id: 'buyer-1', seq: 3, data: { deal_id: 'd' } });
const sign = (t, b = body, s = secret) => createHmac('sha256', s).update(t + '.' + b).digest('hex');

test('a genuine delivery verifies; a changed body, a wrong secret or an old timestamp does not', async () => {
  const t = 1766400000;
  assert.deepEqual(await verifyWebhook(body, 't=' + t + ',v1=' + sign(t), secret, { nowS: t + 10 }), { verified: true, t });
  assert.equal((await verifyWebhook(body + ' ', 't=' + t + ',v1=' + sign(t), secret, { nowS: t })).reason, 'bad_signature');
  assert.equal((await verifyWebhook(body, 't=' + t + ',v1=' + sign(t, body, 'whsec_other_other_other'), secret, { nowS: t })).reason, 'bad_signature');
  assert.equal((await verifyWebhook(body, 't=' + t + ',v1=' + sign(t), secret, { nowS: t + 301 })).reason, 'too_old');
  assert.equal((await verifyWebhook(body, 't=' + t + ',v1=' + sign(t), secret, { nowS: t + 301, toleranceS: 600 })).verified, true);
  for (const h of ['', 'v1=' + sign(t), 't=' + t, 't=x,v1=' + sign(t), 't=' + t + ',v1=zz']) assert.equal((await verifyWebhook(body, h, secret, { nowS: t })).reason, 'bad_header', h);
  assert.equal((await verifyWebhook(new TextEncoder().encode(body), 't=' + t + ',v1=' + sign(t), secret, { nowS: t })).verified, true, 'bytes work too');
  assert.equal((await verifyWebhook(body, 't=' + t + ',v1=' + '0'.repeat(64) + ',v1=' + sign(t), secret, { nowS: t })).verified, true, 'any v1 may match (a rotated secret)');
});
