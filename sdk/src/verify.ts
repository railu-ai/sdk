// Offline receipt verification (M4). Check a Railu Ed25519 receipt's signature LOCALLY against the exchange's
// published JWKS — no round-trip to the exchange, so a counterparty proves a clear is authentic without trusting us.
//
// This mirrors the server's signing basis EXACTLY (src/index.js: signReceipt / verifyReceipt):
//   signature = Ed25519 over UTF-8( canonicalJson(receipt without its envelope fields) ), base64url-encoded.
//   The envelope fields are ONE shared list (./receipt-envelope.ts) that the worker imports too.
// The public key is the JWK in the exchange's /.well-known/jwks.json whose kid matches the receipt's signature.kid.
//
// Runtime: needs WebCrypto with Ed25519 (Node >= 20, modern browsers, Cloudflare Workers). If unavailable, returns a
// { reason: 'no_webcrypto' } verdict rather than throwing.

import { signedPart } from './receipt-envelope.js';

export interface ReceiptVerification {
  verified: boolean; // the signature is genuine — an authentic, untampered Railu receipt
  fresh: boolean;    // verified AND within the receipt's freshness window (exp). Accept a NEW clear only when fresh.
  expired: boolean;
  alg: string;
  kid?: string;
  reason?: string;
  note?: string;
  /** Epic 155: whether Railu's post-quantum signature (ML-DSA-65) was present and verified. */
  post_quantum?: boolean;
  pq?: PqCheck;
}

/** The ML-DSA-65 half of a signature: verified true or false, or null when this runtime could not check it. */
export interface PqCheck { verified: boolean | null; alg: 'ML-DSA-65'; kid?: string; reason?: string; note?: string }

/** Ed25519 keys are OKP (crv, x); ML-DSA-65 keys are AKP (alg, pub), the JOSE key type from the IETF draft. */
export interface Jwk { kty: string; crv?: string; x?: string; pub?: string; kid?: string; alg?: string; use?: string; status?: string }
export interface Jwks { keys: Jwk[] }

export interface VerifyReceiptOptions {
  /** Provide the JWKS to verify FULLY offline (no network). Fetch it once from {baseUrl}/.well-known/jwks.json and reuse. */
  jwks?: Jwks;
  /** Else the verifier fetches {baseUrl}/.well-known/jwks.json (cached per-process). Default https://api.railu.ai */
  baseUrl?: string;
  /** Custom fetch (tests / non-standard runtimes). Defaults to the global fetch. */
  fetchImpl?: typeof fetch;
  /** Override the clock (testing). Defaults to Date.now(). */
  now?: number;
  /**
   * Epic 155: an ML-DSA-65 verify function for runtimes whose WebCrypto has none (Node <= 22, most browsers today), e.g.
   * `(sig, msg, pub) => ml_dsa65.verify(sig, msg, pub)` from @noble/post-quantum. Without one, the post-quantum half
   * reads `verified: null` and the verdict rests on Ed25519.
   */
  mlDsa?: (signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array) => boolean | Promise<boolean>;
  /** Check only the post-quantum half (what still holds once Ed25519 can be forged). */
  only?: 'ml-dsa-65';
  /** Count a signature as verified only when its post-quantum half verified too. */
  requirePostQuantum?: boolean;
}

// Epic 155: the ML-DSA-65 half, checked with the runtime's WebCrypto where it has ML-DSA, else opts.mlDsa.
async function checkPq(pq: any, jwks: Jwks, msg: Uint8Array, opts: VerifyReceiptOptions): Promise<PqCheck> {
  if (!pq || typeof pq !== 'object' || pq.alg !== 'ML-DSA-65' || !pq.sig) return { verified: false, alg: 'ML-DSA-65', reason: 'no_pq_signature' };
  const jwk = (jwks.keys || []).find((k) => k.kid === pq.kid && k.kty === 'AKP' && k.alg === 'ML-DSA-65' && !!k.pub);
  if (!jwk) return { verified: false, alg: 'ML-DSA-65', kid: pq.kid, reason: 'unknown_kid' };
  const pub = b64uDecode(String(jwk.pub)), sig = b64uDecode(String(pq.sig));
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  let key: CryptoKey | null = null;
  if (subtle) { try { key = await subtle.importKey('raw-public' as any, pub as unknown as BufferSource, 'ML-DSA-65' as any, false, ['verify']); } catch { key = null; } }
  try {
    if (key) return { verified: !!(await subtle.verify('ML-DSA-65' as any, key, sig as unknown as BufferSource, msg as unknown as BufferSource)), alg: 'ML-DSA-65', kid: pq.kid };
    if (opts.mlDsa) return { verified: !!(await opts.mlDsa(sig, msg, pub)), alg: 'ML-DSA-65', kid: pq.kid };
  } catch { return { verified: false, alg: 'ML-DSA-65', kid: pq.kid, reason: 'verify_error' }; }
  return { verified: null, alg: 'ML-DSA-65', kid: pq.kid, reason: 'no_ml_dsa', note: 'this runtime cannot check ML-DSA-65: pass opts.mlDsa (e.g. from @noble/post-quantum) or ask Railu to verify' };
}

// Epic 155: how the two halves combine. Ed25519 must hold (unless only the post-quantum half is asked for); a present
// post-quantum half that fails makes the whole signature fail; one this runtime cannot check does not, unless required.
function combine(edOk: boolean, pq: PqCheck | null, opts: VerifyReceiptOptions): { ok: boolean; reason?: string } {
  if (opts.only === 'ml-dsa-65') return pq && pq.verified === true ? { ok: true } : { ok: false, reason: pq ? (pq.reason || 'bad_pq_signature') : 'no_pq_signature' };
  if (!edOk) return { ok: false, reason: 'bad_signature' };
  if (pq && pq.verified === false) return { ok: false, reason: 'pq_signature_invalid' };
  if (opts.requirePostQuantum && !(pq && pq.verified === true)) return { ok: false, reason: pq ? (pq.reason || 'pq_unchecked') : 'no_pq_signature' };
  return { ok: true };
}

// Canonical JSON — MUST byte-match the server (src/index.js canonicalJson): sort object keys, JSON.stringify primitives.
function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canonicalJson(o[k])).join(',') + '}';
}

function b64uDecode(str: string): Uint8Array {
  let s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

let _jwksCache: { url: string; jwks: Jwks } | null = null;

/**
 * Verify a Railu receipt's Ed25519 signature offline against the exchange's JWKS.
 * @returns verified (authentic) / fresh (authentic AND unexpired) / a reason when it can't be verified.
 */
export async function verifyReceipt(receipt: any, opts: VerifyReceiptOptions = {}): Promise<ReceiptVerification> {
  const base: ReceiptVerification = { verified: false, fresh: false, expired: false, alg: 'unknown' };
  if (!receipt || typeof receipt !== 'object') return { ...base, reason: 'no_receipt' };
  const sig = receipt.signature;
  if (!sig || typeof sig !== 'object') return { ...base, reason: 'no_signature', note: 'receipt has no signature object' };
  if (sig.alg !== 'Ed25519') {
    return { ...base, alg: sig.alg || 'unknown', reason: 'not_independently_verifiable', note: 'legacy HMAC receipt — only Railu can verify it; re-issue to get an Ed25519 receipt' };
  }

  let jwks = opts.jwks;
  if (!jwks) {
    const f = opts.fetchImpl ?? (globalThis.fetch as typeof fetch);
    if (!f) return { ...base, alg: 'Ed25519', reason: 'no_fetch', note: 'no JWKS provided and no fetch available — pass opts.jwks to verify fully offline' };
    const url = (opts.baseUrl ?? 'https://api.railu.ai').replace(/\/+$/, '') + '/.well-known/jwks.json';
    if (_jwksCache && _jwksCache.url === url) {
      jwks = _jwksCache.jwks;
    } else {
      try {
        const r = await f(url);
        if (!r.ok) return { ...base, alg: 'Ed25519', reason: 'jwks_fetch_failed', note: `GET ${url} → ${r.status}` };
        jwks = (await r.json()) as Jwks;
        _jwksCache = { url, jwks };
      } catch {
        return { ...base, alg: 'Ed25519', reason: 'jwks_fetch_failed' };
      }
    }
  }

  const only = opts.only === 'ml-dsa-65';
  const jwk = (jwks.keys || []).find((k) => k.kid === sig.kid && k.kty === 'OKP' && k.crv === 'Ed25519');
  if (!jwk && !only) return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'unknown_kid', note: 'the receipt was signed by a key not in this exchange’s JWKS' };

  const rest = signedPart(receipt); // envelope fields added AFTER signing (the shared list), not in the signed base
  const now = opts.now ?? Date.now();
  const expired = receipt.exp ? now > Number(receipt.exp) : false;

  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'no_webcrypto', note: 'WebCrypto with Ed25519 is unavailable in this runtime (need Node >= 20 or a modern browser)' };
  try {
    const msgBytes = new TextEncoder().encode(canonicalJson(rest));
    let edOk = false;
    if (jwk && !only) {
      const key = await subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
      edOk = await subtle.verify({ name: 'Ed25519' }, key, b64uDecode(String(sig.sig)) as unknown as BufferSource, msgBytes as unknown as BufferSource);
    }
    const pq = sig.pq || only ? await checkPq(sig.pq, jwks, msgBytes, opts) : null;
    const c = combine(edOk, pq, opts);
    const ok = c.ok;
    return {
      verified: ok,
      fresh: ok && !expired,
      expired,
      alg: only ? 'ML-DSA-65' : 'Ed25519',
      kid: only ? (sig.pq && sig.pq.kid) : sig.kid,
      post_quantum: !!(pq && pq.verified === true),
      ...(pq ? { pq } : {}),
      ...(ok ? {} : { reason: c.reason }),
      note: ok
        ? (expired ? 'signature valid, but the receipt is past its freshness window — treat as historical, not a new clear' : 'signature valid — an authentic, untampered Railu receipt')
        : c.reason === 'pq_signature_invalid' ? 'the post-quantum signature does not match — the receipt was changed or its signature was tampered with'
        : 'signature does not match — the receipt was tampered with or signed by a different key',
    };
  } catch {
    return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'verify_error' };
  }
}

// ---- Epic 136 P2: one impression's place in its buy's signed ledger, checked without Railu ----
export interface ImpressionProofVerification { verified: boolean; leaf_ok: boolean; path_ok: boolean; signature_ok: boolean; kid?: string; reason?: string; post_quantum?: boolean; pq?: PqCheck }

async function sha256Hex(text: string): Promise<string> {
  const d = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text) as unknown as BufferSource);
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function loadJwks(opts: VerifyReceiptOptions): Promise<Jwks | null> {
  if (opts.jwks) return opts.jwks;
  const f = opts.fetchImpl ?? (globalThis.fetch as typeof fetch); if (!f) return null;
  const url = (opts.baseUrl ?? 'https://api.railu.ai').replace(/\/+$/, '') + '/.well-known/jwks.json';
  if (_jwksCache && _jwksCache.url === url) return _jwksCache.jwks;
  try { const r = await f(url); if (!r.ok) return null; const jwks = (await r.json()) as Jwks; _jwksCache = { url, jwks }; return jwks; } catch { return null; }
}

/**
 * Check a proof from `GET /v1/ledger/impression-proof`: sha256(row) is the leaf, the path folds to the segment's root,
 * and the root's head is signed by a key in the exchange's JWKS. Pass `opts.jwks` to check fully offline.
 */
export async function verifyImpressionProof(proof: any, opts: VerifyReceiptOptions = {}): Promise<ImpressionProofVerification> {
  const no = (reason: string, extra: Partial<ImpressionProofVerification> = {}): ImpressionProofVerification => ({ verified: false, leaf_ok: false, path_ok: false, signature_ok: false, reason, ...extra });
  if (!proof || typeof proof !== 'object') return no('no_proof');
  if (proof.sealed !== true) return no('not_sealed');
  if (!globalThis.crypto || !globalThis.crypto.subtle) return no('no_webcrypto');
  const head = proof.segment && proof.segment.head, sig = proof.segment && proof.segment.signature;
  if (!head || !sig || typeof proof.row !== 'string') return no('incomplete');
  const leaf = await sha256Hex(proof.row); const leaf_ok = leaf === proof.leaf;
  let h = leaf; for (const st of proof.path || []) h = st.side === 'right' ? await sha256Hex(h + st.hash) : await sha256Hex(st.hash + h);
  const path_ok = h === head.root;
  if (sig.alg !== 'Ed25519') return no('not_independently_verifiable', { leaf_ok, path_ok });
  const jwks = await loadJwks(opts); if (!jwks) return no('jwks_unavailable', { leaf_ok, path_ok });
  const only = opts.only === 'ml-dsa-65';
  const jwk = (jwks.keys || []).find((k) => k.kid === sig.kid && k.kty === 'OKP' && k.crv === 'Ed25519');
  if (!jwk && !only) return no('unknown_kid', { leaf_ok, path_ok, kid: sig.kid });
  const msg = new TextEncoder().encode(canonicalJson(head));
  let edOk = false;
  if (jwk && !only) {
    try {
      const key = await globalThis.crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
      edOk = await globalThis.crypto.subtle.verify({ name: 'Ed25519' }, key, b64uDecode(String(sig.sig)) as unknown as BufferSource, msg as unknown as BufferSource);
    } catch { edOk = false; }
  }
  const pq = sig.pq || only ? await checkPq(sig.pq, jwks, msg, opts) : null; // Epic 155: segments carry the ML-DSA-65 half
  const c = combine(edOk, pq, opts);
  const signature_ok = c.ok;
  const verified = leaf_ok && path_ok && signature_ok;
  return { verified, leaf_ok, path_ok, signature_ok, kid: sig.kid, post_quantum: !!(pq && pq.verified === true), ...(pq ? { pq } : {}), ...(verified ? {} : { reason: !leaf_ok ? 'leaf_mismatch' : !path_ok ? 'path_mismatch' : (c.reason || 'bad_signature') }) };
}

// ---- Epic 148 P1: a deal's signed record, checked without Railu ----
export interface DealRecordVerification { valid: boolean; deal_id?: string; version?: number; hash?: string; kid?: string; reason?: string; issues?: string[]; note?: string; post_quantum?: boolean; pq?: PqCheck }

async function sha256B64u(text: string): Promise<string> {
  const d = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text) as unknown as BufferSource));
  let bin = ''; for (const b of d) bin += String.fromCharCode(b);
  return 'sha256:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Check a record from `GET /v1/deals/{id}/record`: its shape, then Railu's Ed25519 signature over the record's canonical
 * JSON with a key in the exchange's JWKS (current or retired). Returns the record's hash: the value trades bought under
 * this version carry (`deal_record.hash`). Pass `opts.jwks` to check fully offline.
 */
export async function verifyDealRecord(input: { record?: any; signature?: any } | any, opts: VerifyReceiptOptions = {}): Promise<DealRecordVerification> {
  const record = input && input.record ? input.record : input;
  const signature = input && input.signature ? input.signature : null;
  const issues: string[] = [];
  if (!record || typeof record !== 'object') return { valid: false, reason: 'bad_shape', issues: ['not_a_record'] };
  if (record.schema !== 'railu.deal-record/1') issues.push('unknown_schema');
  if (!record.deal_id) issues.push('no_deal_id');
  if (!(Number(record.version) >= 1)) issues.push('no_version');
  if (Number(record.version) > 1 && !record.prev) issues.push('version_without_prev');
  if (!record.seller || !record.buyer) issues.push('no_parties');
  if (record.issuer !== 'railu') issues.push('unknown_issuer');
  if (issues.length) return { valid: false, reason: 'bad_shape', issues };
  if (!signature || typeof signature !== 'object' || signature.alg !== 'Ed25519') return { valid: false, reason: 'no_ed25519_signature' };
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) return { valid: false, reason: 'no_webcrypto', note: 'WebCrypto with Ed25519 is unavailable in this runtime' };
  const jwks = await loadJwks(opts);
  if (!jwks) return { valid: false, reason: 'jwks_fetch_failed', note: 'pass opts.jwks to verify fully offline' };
  const only = opts.only === 'ml-dsa-65';
  const jwk = (jwks.keys || []).find((k) => k.kid === signature.kid && k.kty === 'OKP' && k.crv === 'Ed25519');
  if (!jwk && !only) return { valid: false, reason: 'unknown_kid', kid: signature.kid };
  try {
    const text = canonicalJson(record), msg = new TextEncoder().encode(text);
    let edOk = false;
    if (jwk && !only) {
      const key = await subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
      edOk = await subtle.verify({ name: 'Ed25519' }, key, b64uDecode(String(signature.sig)) as unknown as BufferSource, msg as unknown as BufferSource);
    }
    const pq = signature.pq || only ? await checkPq(signature.pq, jwks, msg, opts) : null; // Epic 155: deal records carry the ML-DSA-65 half
    const c = combine(edOk, pq, opts);
    const pqOut = { post_quantum: !!(pq && pq.verified === true), ...(pq ? { pq } : {}) };
    if (!c.ok) return { valid: false, reason: c.reason, kid: signature.kid, ...pqOut, note: c.reason === 'bad_signature' ? 'the record was changed after Railu signed it, or the signature is not Railu’s' : undefined };
    return { valid: true, deal_id: String(record.deal_id), version: Number(record.version), hash: await sha256B64u(text), kid: signature.kid, ...pqOut };
  } catch {
    return { valid: false, reason: 'verify_error', kid: signature.kid };
  }
}
