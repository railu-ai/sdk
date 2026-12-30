// Epic 155 P4 (20 Dec 2026): the SDK checks Railu's post-quantum signature offline. Where the runtime's WebCrypto has
// no ML-DSA (Node 22 here), the caller passes an ML-DSA verify function (this test uses @noble/post-quantum).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as edSign } from 'node:crypto';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { verifyReceipt, verifyDealRecord } from '../dist/verify.js';
import { signedPart } from '../dist/receipt-envelope.js';

const canon = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}');
const b64u = (u) => Buffer.from(u).toString('base64url');
const ed = generateKeyPairSync('ed25519'); const edJwk = ed.publicKey.export({ format: 'jwk' });
const seed = new Uint8Array(32).fill(7); const pqk = ml_dsa65.keygen(seed);
const jwks = { keys: [{ ...edJwk, kid: 'ed-1', alg: 'EdDSA', use: 'sig' }, { kty: 'AKP', alg: 'ML-DSA-65', pub: b64u(pqk.publicKey), kid: 'pq-1', use: 'sig' }] };
const mlDsa = (sig, msg, pub) => ml_dsa65.verify(sig, msg, pub);
const signBoth = (obj) => { const msg = Buffer.from(canon(obj)); return { alg: 'Ed25519', kid: 'ed-1', sig: b64u(edSign(null, msg, ed.privateKey)), pq: { alg: 'ML-DSA-65', kid: 'pq-1', sig: b64u(ml_dsa65.sign(msg, pqk.secretKey)) } }; };
const rc = { execution_id: 'exec_1', cleared: true, cleared_cpm: 8, iat: 1, exp: Date.now() + 60000 };
const receipt = { ...rc, signature: signBoth(signedPart(rc)), verify: 'https://api.railu.ai/v1/execute/verify' };

test('with an ML-DSA verifier, both halves are checked and post_quantum is true', async () => {
  const v = await verifyReceipt(receipt, { jwks, mlDsa });
  assert.equal(v.verified, true); assert.equal(v.post_quantum, true); assert.equal(v.pq.verified, true);
});
test('without one, Ed25519 decides and the post-quantum half says it was not checked', async () => {
  const v = await verifyReceipt(receipt, { jwks });
  assert.equal(v.verified, true); assert.equal(v.post_quantum, false); assert.equal(v.pq.verified, null); assert.equal(v.pq.reason, 'no_ml_dsa');
  assert.equal((await verifyReceipt(receipt, { jwks, requirePostQuantum: true })).verified, false);
});
test('only: ml-dsa-65 checks the post-quantum half alone (what holds once Ed25519 can be forged)', async () => {
  const forgedEd = { ...receipt, signature: { ...receipt.signature, sig: b64u(new Uint8Array(64)) } };
  assert.equal((await verifyReceipt(forgedEd, { jwks, mlDsa })).verified, false, 'normally a bad Ed25519 half fails');
  const v = await verifyReceipt(forgedEd, { jwks, mlDsa, only: 'ml-dsa-65' });
  assert.equal(v.verified, true); assert.equal(v.alg, 'ML-DSA-65');
});
test('a tampered post-quantum half fails the receipt', async () => {
  const s = receipt.signature.pq.sig; const bad = { ...receipt, signature: { ...receipt.signature, pq: { ...receipt.signature.pq, sig: s.slice(0, 20) + (s[20] === 'A' ? 'B' : 'A') + s.slice(21) } } };
  const v = await verifyReceipt(bad, { jwks, mlDsa });
  assert.equal(v.verified, false); assert.equal(v.reason, 'pq_signature_invalid');
});
test('a deal record checks the same way', async () => {
  const record = { schema: 'railu.deal-record/1', deal_id: 'deal_1', version: 1, seller: 's', buyer: 'b', issuer: 'railu', terms: { cpm: 8 } };
  const v = await verifyDealRecord({ record, signature: signBoth(record) }, { jwks, mlDsa });
  assert.equal(v.valid, true); assert.equal(v.post_quantum, true);
  assert.equal((await verifyDealRecord({ record: { ...record, terms: { cpm: 9 } }, signature: signBoth(record) }, { jwks, mlDsa, only: 'ml-dsa-65' })).valid, false);
});
