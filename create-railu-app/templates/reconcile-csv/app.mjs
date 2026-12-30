// Reconciliation export: every event of the agents a grant covers, as CSV rows you can reconcile against your own books
// (deals, buys, impressions, invoices and payments). A Railu starter (create-railu-app --template reconcile-csv).
//
// Two ways in, both read only, both into the same file, each event once (by its id):
//   - the account event log (RAILU_APP_TOKEN, a grant an owner approved, or a sandbox grant): `npm run export` reads
//     from the cursor kept beside the CSV, so the next run carries on where this one stopped and misses nothing;
//   - webhooks (in development, `railu listen --forward http://localhost:3000/webhooks`): `npm start`.
// The rows are never assumed to arrive in order: sort by agent_id and seq (npm run export does) before you compare.
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { Railu } from '@railu/sdk';
import { createReceiver } from './receiver.mjs';

export const COLUMNS = ['agent_id', 'seq', 'event_id', 'type', 'created', 'api_version', 'deal_id', 'media_buy_id', 'impression_id', 'invoice', 'amount_micro', 'price_micros', 'redelivered', 'sandbox'];
/** One CSV field: quoted when it holds a comma, a quote or a line break. */
export const csvField = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/** The row for one event. Pure. */
export function rowOf(e) {
  const d = (e && e.data) || {};
  const amount = d.amount_micro != null ? d.amount_micro : d.total_micro != null ? d.total_micro : d.price_micros_total;
  return [e.agent_id, e.seq, e.id, e.type, e.created ? new Date(e.created * 1000).toISOString() : '', e.api_version, d.deal_id, d.media_buy_id, d.impression_id, d.invoice || d.number, amount, d.price_micros, e.redelivered ? 'true' : '', e.sandbox ? 'true' : ''].map(csvField).join(',');
}

/** The CSV file: the header once, each event id once (the ids already written are read back on start). */
export function createLedger(file = 'events.csv') {
  const ids = new Set();
  if (existsSync(file)) for (const line of readFileSync(file, 'utf8').split('\n').slice(1)) { const id = (line.split(',')[2] || '').replace(/"/g, ''); if (id) ids.add(id); }
  else writeFileSync(file, COLUMNS.join(',') + '\n');
  return { file, ids, add(e) { if (!e || !e.id || ids.has(e.id)) return false; appendFileSync(file, rowOf(e) + '\n'); ids.add(e.id); return true; } };
}

/** Rewrite the file sorted by agent_id, then seq (rows without a seq last), keeping the header. */
export function sortLedger(file) {
  const [head, ...rows] = readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const key = (l) => { const c = l.split(','); return [c[0], Number(c[1]) || Number.MAX_SAFE_INTEGER]; };
  rows.sort((a, b) => { const x = key(a), y = key(b); return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]; });
  writeFileSync(file, [head, ...rows].join('\n') + '\n');
}

/** Read the account event log from the cursor kept in `<file>.cursor`: every page, the cursor saved after each. */
export async function exportOnce(railu, file = 'events.csv') {
  const ledger = createLedger(file), cur = file + '.cursor';
  let cursor = existsSync(cur) ? readFileSync(cur, 'utf8').trim() : null; let added = 0, page;
  do {
    page = await railu.app.events({ cursor: cursor || undefined, limit: 200 });
    for (const e of page.data) if (ledger.add(e)) added++;
    cursor = page.next_cursor; writeFileSync(cur, cursor);
  } while (page.has_more && page.data.length);
  sortLedger(file);
  return { added, cursor };
}

export function createReconcile({ secrets, file = 'events.csv' } = {}) {
  const ledger = createLedger(file);
  return { ...createReceiver({ secrets, onEvent: (e) => { ledger.add(e); } }), ledger };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const file = process.env.CSV_FILE || 'events.csv';
  if (process.argv.includes('--export')) {
    if (!process.env.RAILU_APP_TOKEN) { console.error('Set RAILU_APP_TOKEN: a grant an owner approved (or a sandbox grant).'); process.exit(1); }
    const railu = new Railu({ token: process.env.RAILU_APP_TOKEN, baseUrl: process.env.RAILU_BASE || 'https://api.railu.ai' });
    exportOnce(railu, file).then((r) => console.log(r.added + ' new row(s) in ' + file + '; the next run reads on from ' + r.cursor)).catch((e) => { console.error((e && e.message) || e); process.exit(1); });
  } else {
    const port = Number(process.env.PORT || 3000);
    const app = createReconcile({ secrets: process.env.RAILU_WEBHOOK_SECRET, file });
    app.server.listen(port, () => console.log('Reconciliation export: webhooks on http://localhost:' + port + '/webhooks, rows in ' + file));
  }
}
