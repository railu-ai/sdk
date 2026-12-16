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
}

export interface Jwk { kty: string; crv: string; x: string; kid?: string; alg?: string; use?: string }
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

  const jwk = (jwks.keys || []).find((k) => k.kid === sig.kid && k.kty === 'OKP' && k.crv === 'Ed25519');
  if (!jwk) return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'unknown_kid', note: 'the receipt was signed by a key not in this exchange’s JWKS' };

  const rest = signedPart(receipt); // envelope fields added AFTER signing (the shared list), not in the signed base
  const now = opts.now ?? Date.now();
  const expired = receipt.exp ? now > Number(receipt.exp) : false;

  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'no_webcrypto', note: 'WebCrypto with Ed25519 is unavailable in this runtime (need Node >= 20 or a modern browser)' };
  try {
    const key = await subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
    const sigBytes = b64uDecode(String(sig.sig)) as unknown as BufferSource;
    const msgBytes = new TextEncoder().encode(canonicalJson(rest)) as unknown as BufferSource;
    const ok = await subtle.verify({ name: 'Ed25519' }, key, sigBytes, msgBytes);
    return {
      verified: !!ok,
      fresh: !!ok && !expired,
      expired,
      alg: 'Ed25519',
      kid: sig.kid,
      note: ok
        ? (expired ? 'signature valid, but the receipt is past its freshness window — treat as historical, not a new clear' : 'signature valid — an authentic, untampered Railu receipt')
        : 'signature does not match — the receipt was tampered with or signed by a different key',
    };
  } catch {
    return { ...base, alg: 'Ed25519', kid: sig.kid, reason: 'verify_error' };
  }
}

// ---- Epic 136 P2: one impression's place in its buy's signed ledger, checked without Railu ----
export interface ImpressionProofVerification { verified: boolean; leaf_ok: boolean; path_ok: boolean; signature_ok: boolean; kid?: string; reason?: string }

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
  const jwk = (jwks.keys || []).find((k) => k.kid === sig.kid && k.kty === 'OKP' && k.crv === 'Ed25519');
  if (!jwk) return no('unknown_kid', { leaf_ok, path_ok, kid: sig.kid });
  let signature_ok = false;
  try {
    const key = await globalThis.crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
    signature_ok = await globalThis.crypto.subtle.verify({ name: 'Ed25519' }, key, b64uDecode(String(sig.sig)) as unknown as BufferSource, new TextEncoder().encode(canonicalJson(head)) as unknown as BufferSource);
  } catch { signature_ok = false; }
  const verified = leaf_ok && path_ok && signature_ok;
  return { verified, leaf_ok, path_ok, signature_ok, kid: sig.kid, ...(verified ? {} : { reason: !leaf_ok ? 'leaf_mismatch' : !path_ok ? 'path_mismatch' : 'bad_signature' }) };
}
