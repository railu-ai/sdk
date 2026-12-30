// agentauth.js — EPIC-AGENT-IDENTITY (§T). Inbound agent identity: verify that a request was signed by a key the
// caller has PROVEN it holds, turning `attested` from a label we assert into a passport the agent carries.
//
// T-1 verifies inbound RFC 9421 signatures on the agent surface (the crypto lives in adscert.js:verifyMessage — this
// module adds the policy around it: when to require, when to ignore, replay, and the gate decision). T-3 lets an agent
// register its own public key with a possession proof (sign a server nonce), so we have a pinned key to verify against.
//
// Design: identity is ADDITIVE and NON-BREAKING. A bearer-only caller is untouched. A caller that opts into signing
// must sign correctly ONLY once we hold a registered key for it — otherwise a present signature is ignored (not a hard
// break for SDKs that sign everything before the agent has registered). Pure decisions here; the worker does the I/O.

import { parseSignatureInput, verifyMessage, publicJwk } from './adscert.js';

export const SIGNED_NONCE_TTL_S = 300;      // RFC 9421 window is <=300s; a seen-nonce set only needs to outlive it.
export const CHALLENGE_TTL_S = 300;         // a registration challenge is short-lived (one proof, then gone).
const MIN_NONCE_B64_LEN = 22;               // >=128-bit base64url (16 bytes → 22 chars unpadded).

// --- T-1: is a signature even present on this request? (both headers required — a lone header is malformed, not a sig) ---
export function hasInboundSignature(headers) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  return !!(h('signature-input') && h('signature'));
}

// Pull the keyid + nonce out of a Signature-Input without verifying — so the worker can look up the pinned key by keyid
// and check the nonce against the seen-set. Returns { keyid, nonce } (either may be null) or null if unparseable.
export function signatureMeta(headers) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  const si = parseSignatureInput(h('signature-input'));
  if (!si) return null;
  const nonce = typeof si.params.nonce === 'string' ? si.params.nonce : null;
  return { keyid: si.params.keyid || null, nonce };
}

/**
 * THE T-1 GATE (pure + total). Given whether a signature is present, whether we hold a registered key for this caller,
 * and the verify outcome, decide whether the request proceeds and whether it counts as cryptographically `signed`.
 *
 *   no signature .......................... allow, signed:false (bearer-only — unchanged behaviour)
 *   signature, but no registered key ...... allow, signed:false, ignored (caller opted in before registering — don't break it)
 *   signature + key + verified + fresh .... allow, signed:true   (the additional proof)
 *   signature + key + NOT verified ........ REJECT 401 (tamper / replay / wrong-key / stale — fail closed once a key exists)
 *   signature + key, require=true, absent . handled by `present=false` + require → REJECT (opt-in strict mode)
 *
 * @param {{present:boolean, hasRegisteredKey:boolean, verified:boolean, reason?:string, require?:boolean}} s
 * @returns {{allow:boolean, signed:boolean, status?:number, error?:string, ignored?:string, keyid?:string}}
 */
export function signatureGateDecision(s) {
  s = (s && typeof s === 'object') ? s : {};
  const present = !!s.present, hasKey = !!s.hasRegisteredKey, verified = !!s.verified, require = !!s.require;
  if (!present) {
    // Strict opt-in: an account that set require_signature must sign — a missing signature is rejected.
    if (require && hasKey) return { allow: false, signed: false, status: 401, error: 'signature_required' };
    return { allow: true, signed: false };
  }
  if (!hasKey) return { allow: true, signed: false, ignored: 'no_registered_key' }; // opted in before registering → treat as unsigned
  if (verified) return { allow: true, signed: true };
  return { allow: false, signed: false, status: 401, error: 'bad_signature' + (s.reason ? ':' + s.reason : '') };
}

/**
 * Verify an inbound signed request against a caller's pinned keys, enforcing freshness/replay at the policy layer.
 * Thin async wrapper over adscert.verifyMessage. Returns a normalized proof — NEVER throws.
 * @param {{method,url,body,contentType?,headers, pinnedKeys:Array, now?:number, seen?:(nonce:string)=>Promise<boolean>}} a
 *   `seen(nonce)` (optional) marks+checks the nonce seen-set: resolves true if the nonce was ALREADY seen (→ replay).
 * @returns {Promise<{present:boolean, verified:boolean, keyid:string|null, nonce:string|null, reason:string|null}>}
 */
export async function verifyInboundSignature(a = {}) {
  const headers = a.headers;
  if (!hasInboundSignature(headers)) return { present: false, verified: false, keyid: null, nonce: null, reason: null };
  const meta = signatureMeta(headers) || { keyid: null, nonce: null };
  // Nonce must be present + long enough to be a real 128-bit value (a short/absent nonce can't give replay protection).
  if (!meta.nonce || meta.nonce.length < MIN_NONCE_B64_LEN) {
    return { present: true, verified: false, keyid: meta.keyid, nonce: meta.nonce, reason: 'weak_or_missing_nonce' };
  }
  let res;
  try {
    res = await verifyMessage({ method: a.method, url: a.url, body: a.body, contentType: a.contentType, headers, pinnedKeys: a.pinnedKeys || [], now: a.now });
  } catch (e) {
    return { present: true, verified: false, keyid: meta.keyid, nonce: meta.nonce, reason: 'verify_threw' };
  }
  if (!res.ok) return { present: true, verified: false, keyid: meta.keyid, nonce: meta.nonce, reason: res.reason || 'invalid' };
  // Signature is cryptographically valid + within the time window (verifyMessage enforced created/expires/skew). Now
  // the ONE-TIME check: a replay reuses the same nonce → reject even though the crypto is valid.
  if (typeof a.seen === 'function') {
    let replayed = false;
    try { replayed = await a.seen(meta.nonce); } catch { replayed = false; } // a KV hiccup must not block a legit signed call
    if (replayed) return { present: true, verified: false, keyid: res.keyid, nonce: meta.nonce, reason: 'replayed' };
  }
  return { present: true, verified: true, keyid: res.keyid, nonce: meta.nonce, reason: null };
}

// --- T-3: register an agent's own public key, proven by possession (sign a server-issued challenge) ---

// Normalize + validate a submitted Ed25519 public JWK. Returns { ok, jwk } (stripped to public fields + a kid) or
// { ok:false, error }. Rejects a JWK carrying a private `d` (never store a private key) and anything non-Ed25519.
export function normalizePublicJwk(input, kidFallback) {
  const j = (input && typeof input === 'object' && !Array.isArray(input)) ? input : null;
  if (!j) return { ok: false, error: 'jwk_required' };
  if (j.d != null || j.priv != null) return { ok: false, error: 'private_key_rejected' }; // caller must submit the PUBLIC key only
  if (j.kty === 'AKP') { // Epic 155 P5: an ML-DSA-65 key (JOSE AKP), post-quantum
    if (j.alg !== 'ML-DSA-65') return { ok: false, error: 'unsupported_alg', hint: 'AKP keys are ML-DSA-65' };
    if (typeof j.pub !== 'string' || j.pub.replace(/=+$/, '').length !== 2603) return { ok: false, error: 'bad_pub', hint: 'pub is the 1,952-byte ML-DSA-65 public key, base64url' };
    const kid = (typeof j.kid === 'string' && j.kid.trim()) ? j.kid.trim().slice(0, 120) : (kidFallback || '');
    if (!kid) return { ok: false, error: 'kid_required' };
    return { ok: true, jwk: { kty: 'AKP', alg: 'ML-DSA-65', pub: j.pub.replace(/=+$/, ''), kid, use: 'sig', adcp_use: 'request-signing' } };
  }
  if (j.kty !== 'OKP' || j.crv !== 'Ed25519') return { ok: false, error: 'not_ed25519', hint: 'an Ed25519 key (kty OKP) or an ML-DSA-65 key (kty AKP)' };
  if (typeof j.x !== 'string' || j.x.length < 10) return { ok: false, error: 'bad_x' };
  const kid = (typeof j.kid === 'string' && j.kid.trim()) ? j.kid.trim().slice(0, 120) : (kidFallback || '');
  if (!kid) return { ok: false, error: 'kid_required' };
  return { ok: true, jwk: { ...publicJwk(j), kid } };
}

// A registration challenge is a signed base string the agent signs with its private key to prove possession. We sign
// over the raw challenge bytes (NOT an HTTP message) with Ed25519 — simplest provable possession. PURE builder.
export function challengeBase(principal, nonce) {
  return 'railu-agent-key-registration/v1\n' + String(principal || '') + '\n' + String(nonce || '');
}

// Decide a registration request's shape BEFORE crypto (pure): the jwk is well-formed, a challenge nonce is supplied,
// and a signature is present. The actual Ed25519 verify + the nonce freshness/seen check are done by the worker.
export function validateRegistration(body) {
  const b = (body && typeof body === 'object' && !Array.isArray(body)) ? body : {};
  const nj = normalizePublicJwk(b.jwk, b.kid);
  if (!nj.ok) return { ok: false, error: nj.error };
  const nonce = typeof b.nonce === 'string' ? b.nonce.trim() : '';
  if (!nonce) return { ok: false, error: 'nonce_required' };
  const sig = typeof b.signature === 'string' ? b.signature.trim() : '';
  if (!sig) return { ok: false, error: 'signature_required' };
  return { ok: true, jwk: nj.jwk, nonce, signature: sig };
}

// --- T-2: a platform-issued reputation passport (the claims; signing/verifying reuse the receipt Ed25519 path) ---
// PURE assembler for the signable reputation object. The claims are only what Railu can HONESTLY attest about a
// principal — cryptographic key possession (T-3), proven domain ownership (attested), and a bounded cleared-deal
// count — plus issuer + a freshness window. No inference, no fabricated metrics: every field traces to stored state.
// The object is signed WITHOUT its `signature` (added after), exactly like a receipt, so verifyReceipt checks it.
export function reputationClaims(a = {}) {
  const attested = !!a.attested;
  const verifiedProperties = Math.max(0, Math.floor(Number(a.verifiedProperties) || 0));
  const clearedDeals = Math.max(0, Math.floor(Number(a.clearedDeals) || 0));
  const iat = Math.floor(Number(a.iatMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(a.ttlMs) || 0));
  return {
    kind: 'reputation',
    v: 1,
    principal: String(a.principal || ''),
    role: a.role ? String(a.role) : 'agent',
    key_verified: !!a.keyVerified,         // the agent has a T-3 registered key → its signed requests verify (cryptographic)
    attested,                               // >=1 property with proven domain ownership (adagents.json)
    tier: attested ? 'attested' : 'listed',
    verified_properties: verifiedProperties,
    cleared_deals: clearedDeals,
    issued_by: 'railu',
    iat,
    exp: iat + ttl,
  };
}

// Verify a possession proof: the agent signed `challenge` (raw bytes) with the private key for `jwk`. Returns true iff
// the Ed25519 signature checks out. Accepts base64 or base64url signatures. NEVER throws (bad input → false).
export async function verifyPossession(jwk, challenge, signatureB64) {
  try {
    if (!jwk || typeof signatureB64 !== 'string') return false;
    const bytes = (b64) => { const n = b64.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(n + '==='.slice((n.length + 3) % 4)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
    const sig = bytes(signatureB64);
    if (jwk.kty === 'AKP' && jwk.alg === 'ML-DSA-65' && typeof jwk.pub === 'string') { // Epic 155 P5
      const key = await crypto.subtle.importKey('raw-public', bytes(jwk.pub), 'ML-DSA-65', false, ['verify']);
      return await crypto.subtle.verify('ML-DSA-65', key, sig, new TextEncoder().encode(String(challenge)));
    }
    if (typeof jwk.x !== 'string') return false;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, sig, new TextEncoder().encode(String(challenge)));
  } catch { return false; }
}

// Merge a freshly-proven key into a principal's stored key list: dedupe by kid (newest wins), cap the set so a caller
// can't flood KV. PURE. Returns the new array to persist.
export const MAX_AGENT_KEYS = 5;
export function mergeAgentKey(existing, jwk, nowMs) {
  const list = Array.isArray(existing) ? existing.filter((k) => k && k.kid !== jwk.kid) : [];
  list.push({ ...jwk, registered_ms: Number(nowMs) || 0 });
  // keep the most-recently-registered MAX_AGENT_KEYS
  list.sort((a, b) => (Number(b.registered_ms) || 0) - (Number(a.registered_ms) || 0));
  return list.slice(0, MAX_AGENT_KEYS);
}

// Epic 155 P5: check a signature with a key an agent (or a visitor) publishes, Ed25519 (OKP) or ML-DSA-65 (AKP), over
// `bytes`. The signature object's alg must match the key's. NEVER throws (bad input or no ML-DSA in the runtime → false).
export async function verifyWithJwk(jwk, sig, bytes) {
  try {
    if (!jwk || !sig || typeof sig.sig !== 'string') return false;
    const raw = (b64) => { const n = String(b64).replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(n + '==='.slice((n.length + 3) % 4)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
    if (jwk.kty === 'AKP' && jwk.alg === 'ML-DSA-65' && sig.alg === 'ML-DSA-65' && typeof jwk.pub === 'string') {
      return await crypto.subtle.verify('ML-DSA-65', await crypto.subtle.importKey('raw-public', raw(jwk.pub), 'ML-DSA-65', false, ['verify']), raw(sig.sig), bytes);
    }
    if (jwk.crv === 'Ed25519' && sig.alg === 'Ed25519' && typeof jwk.x === 'string') {
      return await crypto.subtle.verify({ name: 'Ed25519' }, await crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x: jwk.x }, { name: 'Ed25519' }, false, ['verify']), raw(sig.sig), bytes);
    }
    return false;
  } catch { return false; }
}
