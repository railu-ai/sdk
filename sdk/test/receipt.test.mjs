// receipt.test.mjs — Epic 128 P0: the SDK verifies a REAL /v1/execute receipt offline.
// The fixture is a sandbox receipt returned verbatim by production /v1/execute (with its envelope: trace, verify,
// tracking) and production's published JWKS (16 Dec 2026; was a staging pair). Before the shared envelope list, verifyReceipt() kept `trace` in the signed bytes and
// rejected every real receipt; this test fails if the list drifts from what the server strips again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Railu, verifyReceipt, RECEIPT_ENVELOPE_FIELDS, signedPart } from '../dist/index.js';

const fx = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
const RECEIPT = fx('execute-receipt.json');
const JWKS = fx('jwks.json');
const AT = Number(RECEIPT.iat) + 1000; // inside the freshness window

test('a real /v1/execute receipt verifies offline with the published JWKS', async () => {
  assert.ok(RECEIPT.trace && RECEIPT.verify && RECEIPT.tracking, 'fixture carries the envelope a real response has');
  const v = await verifyReceipt(RECEIPT, { jwks: JWKS, now: AT });
  assert.equal(v.verified, true, JSON.stringify(v));
  assert.equal(v.fresh, true);
  assert.equal(v.alg, 'Ed25519');
});

test('one changed money field fails the check', async () => {
  const t = { ...RECEIPT, cleared_cpm: 99 };
  const v = await verifyReceipt(t, { jwks: JWKS, now: AT });
  assert.equal(v.verified, false);
});

test('an envelope field is outside the signature: changing it never breaks a genuine receipt', async () => {
  const t = { ...RECEIPT, trace: 'trc_other', declared_winner_seat: 'seat-x', declared_winner_seat_note: 'n' };
  assert.equal((await verifyReceipt(t, { jwks: JWKS, now: AT })).verified, true);
});

test('the shared list holds every envelope field the server appends', () => {
  for (const f of ['signature', 'tracking', 'verify', 'trace', 'declared_winner_seat', 'declared_winner_seat_note', 'data_reveal', 'data_reveal_note']) assert.ok(RECEIPT_ENVELOPE_FIELDS.includes(f), f);
  const p = signedPart(RECEIPT);
  for (const f of RECEIPT_ENVELOPE_FIELDS) assert.equal(f in p, false, f);
  assert.equal(p.execution_id, RECEIPT.execution_id);
});

test('client.verifyReceipt fetches the JWKS from the client baseUrl with the client fetch', async () => {
  const urls = [];
  const fetch = async (url) => { urls.push(String(url)); return new Response(JSON.stringify(JWKS), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const railu = new Railu({ baseUrl: 'https://staging.example.test/', fetch });
  const v = await railu.verifyReceipt(RECEIPT, { now: AT });
  assert.equal(v.verified, true, JSON.stringify(v));
  assert.deepEqual(urls, ['https://staging.example.test/.well-known/jwks.json']);
});

// Epic 136 P2: an impression's proof, checked offline against the key it names (fixture made by the worker's own code)
test('verifyImpressionProof: a real proof verifies; a changed row, path or head does not', async () => {
  const { verifyImpressionProof } = await import('../dist/index.js');
  const { proof, jwks } = JSON.parse(readFileSync(new URL('./fixtures/impression-proof.json', import.meta.url), 'utf8'));
  const ok = await verifyImpressionProof(proof, { jwks });
  assert.equal(ok.verified, true, JSON.stringify(ok)); assert.equal(ok.kid, 'fixture-kid');
  const row = JSON.parse(proof.row); row.price_micro = 1;
  assert.equal((await verifyImpressionProof({ ...proof, row: JSON.stringify(row) }, { jwks })).reason, 'leaf_mismatch');
  assert.equal((await verifyImpressionProof({ ...proof, path: proof.path.slice(1) }, { jwks })).verified, false);
  assert.equal((await verifyImpressionProof({ ...proof, segment: { ...proof.segment, head: { ...proof.segment.head, billed_micro: 0 } } }, { jwks })).reason, 'bad_signature');
  assert.equal((await verifyImpressionProof({ ...proof, sealed: false }, { jwks })).reason, 'not_sealed');
});
