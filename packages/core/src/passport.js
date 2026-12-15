// @railu/core/passport.js — ORP (OpenReason) provenance-passport verification for the rail. Pure + zero-dep: WebCrypto
// Ed25519 only (Workers + Node 20+). Mirrors the reference verifier (`orp-validator` / `@openreason/sdk`) byte-for-byte:
//   signing input = RFC 8785 canonical bytes of the document MINUS its `attestation` block
//   hash          = "sha256:" + hex(sha256(signing input)) and MUST equal attestation.hash
//   signature     = detached Ed25519 over the signing input; key purpose `use: "orp-attestation"`; short-lived keys honoured
//   kid           = a self-describing `did:key:z6Mk…` (resolved offline) OR a key the rail already holds for the seller
// Trust tier is NEVER taken from the document: it is what the signatures PROVE, capped by what this rail can check.
//   no valid owner signature → self_declared · valid owner signature → attested · verified/full need an accredited
//   verifier the rail does not (yet) hold → capped to attested (fail closed, never promote).
// B2 of docs/rails/ORP-INTEGRATION-PLAN.md — the seller attaches the passport to a product; execute verifies it, stamps
// {dataset_id, hash, tier, kid} on the signed receipt and enforces the buyer-mandate fence `min_passport_tier`.

export const ATTESTATION_USE = 'orp-attestation';
export const SUPPORTED_ALG = 'Ed25519';
export const DEFAULT_SKEW_SECONDS = 300;
export const TIER_ORDER = ['self_declared', 'attested', 'verified', 'full'];
export const MAX_PASSPORT_BYTES = 32 * 1024;
export const MAX_KID_CHARS = 256;
export const MAX_SIGNATURES = 8;
export const MAX_DOCUMENT_ID_CHARS = 512;

// ---- RFC 8785 (JCS) canonical JSON. Same as @openreason/sdk canonicalize(): UTF-16 key order, ES number formatting.
function canon(v) {
  if (v === null) return 'null';
  const t = typeof v;
  if (t === 'boolean') return v ? 'true' : 'false';
  if (t === 'number') { if (!Number.isFinite(v)) throw new Error('non-finite number in canonical JSON'); return JSON.stringify(v); }
  if (t === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (t === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  throw new TypeError('not JSON-serialisable: ' + t);
}
export function jcs(obj) { return canon(obj); }
export function jcsBytes(obj) { return new TextEncoder().encode(canon(obj)); }

// ---- encodings
export function b64uDecode(s) {
  const str = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
  const bin = atob(str + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function b64u(bytes) {
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58decode(s) {
  let n = 0n;
  for (const ch of s) { const i = B58.indexOf(ch); if (i < 0) throw new Error('invalid base58 character'); n = n * 58n + BigInt(i); }
  const bytes = [];
  while (n > 0n) { bytes.unshift(Number(n % 256n)); n /= 256n; }
  let zeros = 0; for (const ch of s) { if (ch === '1') zeros++; else break; }
  return new Uint8Array([...new Array(zeros).fill(0), ...bytes]);
}
/** did:key:z6Mk… (base58btc, multicodec 0xed01) → 32 raw Ed25519 public-key bytes. Pure, offline. */
export function publicKeyFromDidKey(did) {
  if (typeof did !== 'string' || !did.startsWith('did:key:z')) throw new Error('not a base58btc did:key');
  if (did.length > 64) throw new Error('did:key too long for an Ed25519 key'); // 34 bytes base58 = 48 chars; bound BEFORE the BigInt decode
  const raw = b58decode(did.slice('did:key:z'.length));
  if (raw.length !== 34 || raw[0] !== 0xed || raw[1] !== 0x01) throw new Error('did:key multicodec is not ed25519-pub');
  return raw.slice(2);
}
/** Accept raw 32 bytes, a did:key, a base64url x, or a JWK {kty:'OKP',crv:'Ed25519',x} → raw 32 bytes. */
export function keyToRaw(material) {
  if (material instanceof Uint8Array) { if (material.length !== 32) throw new Error('raw Ed25519 key must be 32 bytes'); return material; }
  if (typeof material === 'string') {
    if (material.startsWith('did:key:')) return publicKeyFromDidKey(material);
    const b = b64uDecode(material); if (b.length !== 32) throw new Error('key material is not a 32-byte Ed25519 key'); return b;
  }
  if (material && typeof material === 'object' && material.x) {
    if ((material.kty && material.kty !== 'OKP') || (material.crv && material.crv !== 'Ed25519')) throw new Error('JWK is not OKP/Ed25519');
    return keyToRaw(material.x);
  }
  throw new Error('unsupported key material');
}

async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function ed25519Verify(raw, sig, msg) {
  // Workers rejects a JWK carrying alg:'Ed25519' — import kty/crv/x only.
  const key = await crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x: b64u(raw) }, { name: 'Ed25519' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'Ed25519' }, key, sig, msg);
}

export function attestedContent(doc) { const { attestation: _omit, ...rest } = doc; return rest; }
export async function contentHash(content) { return 'sha256:' + (await sha256Hex(jcsBytes(content))); }

/** What a passport claims about its dataset — safe to stamp on a receipt only together with a verified tier. */
export function passportSummary(doc) {
  const l1 = Array.isArray(doc && doc.l1_data_provenance) ? doc.l1_data_provenance[0] : null;
  return {
    dataset_id: (doc && doc.document_id) || (l1 && l1.dataset_id) || null,
    hash: (doc && doc.attestation && doc.attestation.hash) || null,
    claimed_tier: (doc && doc.attestation && doc.attestation.tier) || 'self_declared',
    profile: (doc && doc.profile) || null,
  };
}

/** Cheap structural check before any crypto: what a seller may attach to a product. Returns [] when acceptable. */
export function validatePassportShape(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['passport must be an object'];
  let size = 0; try { size = new TextEncoder().encode(JSON.stringify(doc)).length; } catch { return ['passport is not JSON-serialisable']; }
  if (size > MAX_PASSPORT_BYTES) errs.push(`passport exceeds ${MAX_PASSPORT_BYTES} bytes`);
  if (String(doc.orp_version || '') !== '0.3') errs.push('passport.orp_version must be "0.3"');
  if (doc.profile != null && doc.profile !== 'ORP-Ads') errs.push('passport.profile must be ORP-Ads');
  if (typeof doc.document_id !== 'string' || !doc.document_id) errs.push('passport.document_id is required');
  else if (doc.document_id.length > MAX_DOCUMENT_ID_CHARS) errs.push(`passport.document_id exceeds ${MAX_DOCUMENT_ID_CHARS} chars`);
  const at = doc.attestation;
  if (!at || typeof at !== 'object' || Array.isArray(at)) errs.push('passport.attestation block is required (sign it first)');
  else {
    if (typeof at.hash !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(at.hash)) errs.push('passport.attestation.hash must be sha256:<hex64>');
    if (at.version != null && !(Number.isInteger(at.version) && at.version >= 1)) errs.push('passport.attestation.version must be a positive integer');
    if (Number.isInteger(at.version) && at.version > 1 && !(typeof at.previous_hash === 'string' && /^sha256:[0-9a-f]{64}$/.test(at.previous_hash))) errs.push('passport.attestation.previous_hash is required when version > 1');
    if (!Array.isArray(at.signatures) || at.signatures.length === 0) errs.push('passport.attestation.signatures must be a non-empty array');
    else if (at.signatures.length > MAX_SIGNATURES) errs.push(`passport.attestation.signatures exceeds ${MAX_SIGNATURES}`);
    else for (const s of at.signatures) {
      if (!s || typeof s !== 'object' || typeof s.kid !== 'string' || !s.kid || typeof s.sig !== 'string' || !s.sig) { errs.push('each signature needs kid + sig'); break; }
      if (s.kid.length > MAX_KID_CHARS) { errs.push(`signature kid exceeds ${MAX_KID_CHARS} chars`); break; }
      if (s.sig.length > 128) { errs.push('signature sig is not a base64url Ed25519 signature'); break; }
    }
    if (at.tier != null && !TIER_ORDER.includes(at.tier) && at.tier !== 'posthoc') errs.push('passport.attestation.tier is not a known tier');
  }
  return errs;
}

/**
 * A resolver that BINDS signatures to a principal: `registeredJwks` = the keys the rail holds for the seller
 * (possession-proven at registration). A plain kid must match a registered kid; a did:key kid is accepted only if the
 * public key it encodes IS one of the registered keys. Anything else is unresolved → never above self_declared.
 * This is what makes `attested` on a receipt mean "the SELLER signed it", not "someone signed it".
 */
export function boundKeyResolver(registeredJwks) {
  const keys = Array.isArray(registeredJwks) ? registeredJwks.filter((k) => k && typeof k.x === 'string') : [];
  return (kid) => {
    if (typeof kid !== 'string') throw new Error('kid_not_bound');
    if (kid.startsWith('did:key:')) {
      const x = b64u(publicKeyFromDidKey(kid));
      const k = keys.find((j) => j.x === x);
      if (!k) throw new Error('did:key is not one of the principal\'s registered keys');
      return k;
    }
    const k = keys.find((j) => j.kid === kid);
    if (!k) throw new Error('kid is not registered for the principal');
    return k;
  };
}

/**
 * Verify a passport offline. `resolveKey(kid)` returns key material (raw/did:key/b64u/JWK) or throws. With NO resolver
 * a did:key kid self-resolves (library semantics, same as orp-validator); a rail should pass `boundKeyResolver(...)` so
 * every kid — did:key included — must be a key it holds for the seller. Returns the ORP verdict shape + the EFFECTIVE
 * tier this rail will vouch for + `integrity` (shape ok AND hash matches: the content is exactly what was signed-over).
 * Error strings are fixed codes, never seller-supplied values.
 */
export async function verifyPassport(doc, resolveKey, opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const skew = Number.isFinite(opts.skewSeconds) ? opts.skewSeconds : DEFAULT_SKEW_SECONDS;
  const accredited = opts.accreditedVerifiers instanceof Set ? opts.accreditedVerifiers : new Set();
  const out = { valid: false, integrity: false, tier: 'self_declared', claimed_tier: null, computed_hash: null, errors: [], signatures: [] };
  const shape = validatePassportShape(doc);
  if (shape.length) { out.errors = shape.map((e) => 'shape: ' + e); return out; }
  const at = doc.attestation;
  out.claimed_tier = TIER_ORDER.includes(at.tier) ? at.tier : 'self_declared';
  const content = attestedContent(doc);
  const msg = jcsBytes(content);
  out.computed_hash = 'sha256:' + (await sha256Hex(msg));
  if (out.computed_hash !== at.hash) { out.errors.push('hash_mismatch'); return out; }
  out.integrity = true;
  // pass 1: verify every signature independently
  for (const s of at.signatures) {
    const v = { kid: s.kid, role: typeof s.role === 'string' ? s.role.slice(0, 32) : null, valid: false, errors: [] };
    if (s.alg !== SUPPORTED_ALG) v.errors.push('unsupported_alg');
    if (s.use !== ATTESTATION_USE) v.errors.push('wrong_key_use');
    if (s.key_expires != null) {
      const exp = typeof s.key_expires === 'string' ? Date.parse(s.key_expires) : NaN;
      if (!Number.isFinite(exp)) v.errors.push('bad_key_expires');
      else if (exp < now.getTime() - skew * 1000) v.errors.push('key_expired');
    }
    if (!v.errors.length) {
      try {
        const material = resolveKey ? await resolveKey(s.kid) : (s.kid.startsWith('did:key:') ? s.kid : null);
        if (material == null) throw new Error('no key');
        v.valid = await ed25519Verify(keyToRaw(material), b64uDecode(s.sig), msg);
        if (!v.valid) v.errors.push('bad_signature');
      } catch { v.errors.push('key_unresolved'); }
    }
    out.signatures.push(v);
  }
  // pass 2: roles. Owner kids = every VALID non-verifier signature; a verifier must be accredited AND not an owner key.
  const ownerKids = new Set(out.signatures.filter((v) => v.valid && v.role !== 'verifier').map((v) => v.kid));
  let verifierValid = false;
  for (const v of out.signatures) {
    if (!v.valid || v.role !== 'verifier') continue;
    if (ownerKids.has(v.kid)) { v.errors.push('verifier_is_owner'); continue; }
    if (!accredited.has(v.kid)) { v.errors.push('verifier_not_accredited'); continue; }
    verifierValid = true;
  }
  const ownerValid = ownerKids.size > 0;
  out.valid = ownerValid;
  // Effective tier = min(claimed, proven). verified needs an accredited verifier; full additionally needs the L3 layer.
  const claimedIdx = Math.max(0, TIER_ORDER.indexOf(out.claimed_tier));
  let provenIdx = 0;
  if (ownerValid) provenIdx = 1;
  if (ownerValid && verifierValid) provenIdx = doc.l3_empathy_mapping != null ? 3 : 2;
  out.tier = TIER_ORDER[Math.min(claimedIdx, provenIdx)];
  if (!ownerValid) out.errors.push(out.claimed_tier !== 'self_declared' ? 'tier_requires_a_valid_signature' : 'no_valid_signature');
  return out;
}

export function tierAtLeast(tier, min) {
  const a = TIER_ORDER.indexOf(tier), b = TIER_ORDER.indexOf(min);
  return a >= 0 && b >= 0 && a >= b;
}
/** The buyer-mandate fence. `verdict` = verifyPassport() result or null (no passport). Pure. */
export function passportFence(verdict, minTier) {
  if (minTier == null || minTier === '') return { ok: true };
  if (!TIER_ORDER.includes(minTier)) return { ok: false, reason: 'unknown_min_tier', required: minTier, actual: null };
  if (!verdict) return { ok: false, reason: 'no_passport', required: minTier, actual: null };
  if (!verdict.integrity) return { ok: false, reason: 'passport_invalid', required: minTier, actual: null }; // tampered/malformed never satisfies ANY tier, not even self_declared
  const actual = verdict.tier;
  if (!tierAtLeast(actual, minTier)) return { ok: false, reason: 'passport_below_mandate', required: minTier, actual };
  return { ok: true, required: minTier, actual };
}
/** What goes on the SIGNED receipt: never the raw document, never an unverified claim. */
export function passportReceiptStamp(doc, verdict) {
  const s = passportSummary(doc);
  const kid = (verdict && verdict.signatures.find((x) => x.valid) || {}).kid || null;
  return { dataset_id: typeof s.dataset_id === 'string' ? s.dataset_id.slice(0, MAX_DOCUMENT_ID_CHARS) : null, hash: verdict && verdict.computed_hash ? verdict.computed_hash : s.hash, tier: verdict ? verdict.tier : 'self_declared', verified: !!(verdict && verdict.valid), kid: typeof kid === 'string' ? kid.slice(0, MAX_KID_CHARS) : null };
}
