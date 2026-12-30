// Slack alert's tests. The first runs anywhere; the rest run against your app's own sandbox with `railu listen` and
// `railu trigger` (set RAILU_APP_ID and RAILU_APP_SECRET; see test/sandbox.mjs), with a local stand-in for the channel.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { alertText, messageBody, createSlackAlert } from '../app.mjs';
import { SKIP, listen, trigger, serve, signingSecret, waitFor, stopAll } from './sandbox.mjs';

after(stopAll);
/** A local stand-in for a Slack or Teams incoming webhook: what it was sent. */
async function channel(status = 200) { const got = []; const s = createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { got.push(JSON.parse(b)); res.writeHead(status); res.end('ok'); }); }); return { url: await serve(s), got, close: () => s.close() }; }

test('the line and the body for Slack and Teams', () => {
  const e = { id: 'evt_1', type: 'pace.changed', agent_id: 'b1', data: { name: 'CTV deal', state: 'behind' } };
  assert.match(alertText(e), /CTV deal is behind/);
  assert.equal(alertText({ type: 'deal.accepted', data: {} }), null);
  assert.equal(messageBody('x', 'slack', e).text, 'x');
  assert.equal(messageBody('x', 'teams', e)['@type'], 'MessageCard');
});

test('a triggered deal falling behind and a declined deal reach the channel; an accepted one does not', { skip: SKIP }, async () => {
  const ch = await channel();
  const app = createSlackAlert({ secrets: await signingSecret(), webhookUrl: ch.url });
  const url = await serve(app.server); const l = await listen(url + '/webhooks');
  try {
    await trigger('pace.changed', { state: 'behind', name: 'Sandbox CTV deal' });
    await trigger('deal.accepted');
    await trigger('deal.declined', { reason_code: 'budget' });
    assert.ok(await waitFor(() => app.stats.handled >= 3), JSON.stringify(app.stats));
    assert.equal(ch.got.length, 2);
    assert.match(ch.got.map((m) => m.text).join('\n'), /Sandbox CTV deal is behind[\s\S]*declined \(budget\)/);
  } finally { l.stop(); app.server.close(); ch.close(); }
});

test('Teams gets a MessageCard; a channel that refuses leaves the event unhandled, so Railu delivers it again', { skip: SKIP }, async () => {
  const ch = await channel(503);
  const app = createSlackAlert({ secrets: await signingSecret(), webhookUrl: ch.url, format: 'teams' });
  const url = await serve(app.server); const l = await listen(url + '/webhooks');
  try {
    await trigger('webhook.failing');
    assert.ok(await waitFor(() => ch.got.length >= 1), 'the channel was tried');
    assert.equal(ch.got[0]['@type'], 'MessageCard');
    assert.equal(app.stats.handled, 0); assert.equal(app.failed[0].status, 503);
  } finally { l.stop(); app.server.close(); ch.close(); }
});
