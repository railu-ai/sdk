// receiver.mjs: the part every Railu app has. Take a webhook delivery, verify its signature over the raw body, handle
// each event once (a redelivery carries the same id), then hand it to your code. No ordering is assumed: deliveries can
// arrive in any order and twice. See AGENTS.md for the rules this follows.
import { createServer } from 'node:http';
import { verifyWebhook } from '@railu/sdk';

/**
 * secrets: the signing secret(s), a list or a comma string (two during a rotation: the new one and the old one).
 * onEvent(event): your handler; it runs once per event id. path: where deliveries come (default /webhooks).
 */
export function createReceiver({ secrets, onEvent, path = '/webhooks', seenMax = 10000 }) {
  const keys = (Array.isArray(secrets) ? secrets : String(secrets || '').split(',')).map((s) => String(s).trim()).filter(Boolean);
  if (!keys.length) throw new Error('No signing secret: set RAILU_WEBHOOK_SECRET (railu listen prints it; a production webhook shows it once).');
  const seen = new Set();
  const stats = { received: 0, handled: 0, refused: 0, duplicates: 0 };

  /** One delivery: { status, body } to answer. 2xx only once the event is handled (Railu retries anything else). */
  async function accept(rawBody, signatureHeader) {
    stats.received++;
    let verified = false;
    for (const k of keys) if ((await verifyWebhook(rawBody, signatureHeader, k)).verified) { verified = true; break; }
    if (!verified) { stats.refused++; return { status: 400, body: 'bad signature' }; }
    let event; try { event = JSON.parse(rawBody); } catch { stats.refused++; return { status: 400, body: 'not JSON' }; }
    if (seen.has(event.id)) { stats.duplicates++; return { status: 200, body: 'already handled' }; }
    await onEvent(event);
    seen.add(event.id); if (seen.size > seenMax) seen.delete(seen.values().next().value);
    stats.handled++;
    return { status: 200, body: 'ok' };
  }

  const server = createServer((req, res) => {
    if (req.method !== 'POST' || String(req.url || '').split('?')[0] !== path) { res.writeHead(404); res.end(); return; }
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try { const r = await accept(Buffer.concat(chunks).toString('utf8'), req.headers['railu-signature']); res.writeHead(r.status, { 'content-type': 'text/plain' }); res.end(r.body); }
      catch (e) { res.writeHead(500, { 'content-type': 'text/plain' }); res.end('handler failed: ' + String((e && e.message) || e)); }
    });
  });
  return { server, accept, stats };
}
