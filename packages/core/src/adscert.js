// adscert.js — AdCP request-signing (RFC 9421 HTTP Message Signatures, Ed25519). EPIC-HARDENING H2 / Q3.
//
// Railu is a sales agent whose public keys are PINNED in adagents.json.signing_keys. We sign our mutating
// AdCP messages so a verifier can confirm the message came from the pinned key (defends agent-domain compromise:
// an attacker who swaps our endpoint can't forge our signature). Profile (from the adcp-go reference, Aug 2026):
//   - RFC 9421 signature base over: @method, @target-uri, @authority, and (when a body) content-type + content-digest.
//   - Signature-Input params: created, expires (<=300s window, +/-60s skew), nonce (>=128-bit base64url), keyid, alg, tag.
//   - tag MUST equal "adcp/request-signing/v1"; alg "ed25519".
//   - Content-Digest is RFC 9530: sha-256=:<base64(SHA-256(body))>:
//   - Public key is a JWK: {kty:'OKP', crv:'Ed25519', x, kid, alg:'EdDSA'|'Ed25519', use:'sig', key_ops:['verify'], adcp_use:'request-signing'}.
//
// Pure except for WebCrypto (crypto.subtle). No throws on the happy path; verify() returns a reason instead.

export const ADCP_SIGNING_TAG = 'adcp/request-signing/v1';
const MAX_WINDOW_S = 300;
const MAX_SKEW_S = 60;

// --- base64 / base64url helpers (Uint8Array <-> string) ---
function b64(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function b64url(bytes) { return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64(str) { const s = atob(str); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
function fromB64url(str) { return fromB64(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); }
const enc = new TextEncoder();

/** SHA-256 Content-Digest value per RFC 9530: `sha-256=:<base64>:`. */
export async function contentDigest(body) {
  const bytes = typeof body === 'string' ? enc.encode(body) : (body || new Uint8Array());
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `sha-256=:${b64(hash)}:`;
}

/**
 * Canonicalize @target-uri per the AdCP rules: strip default ports, remove_dot_segments, uppercase percent-hex,
 * preserve the query byte-for-byte. Returns { targetUri, authority }.
 */
export function canonicalTarget(rawUrl) {
  const u = new URL(rawUrl);
  const isDefault = (u.protocol === 'https:' && (u.port === '' || u.port === '443')) || (u.protocol === 'http:' && (u.port === '' || u.port === '80'));
  const authority = isDefault ? u.hostname.toLowerCase() : `${u.hostname.toLowerCase()}:${u.port}`;
  // remove_dot_segments on the path
  const segs = [];
  for (const seg of u.pathname.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') { segs.pop(); continue; }
    segs.push(seg);
  }
  const path = '/' + segs.join('/') + (u.pathname.endsWith('/') && segs.length ? '/' : '');
  const upperPct = (s) => s.replace(/%[0-9a-fA-F]{2}/g, (m) => m.toUpperCase());
  // preserve query byte-for-byte (u.search keeps the raw order/encoding as parsed)
  const targetUri = `${u.protocol}//${authority}${upperPct(path === '//' ? '/' : path)}${u.search}`;
  return { targetUri, authority };
}

/** Build the RFC 9421 signature base string + the Signature-Input inner value. */
export function buildSignatureBase({ method, url, hasBody, contentType, digest, params }) {
  const { targetUri, authority } = canonicalTarget(url);
  const covered = ['@method', '@target-uri', '@authority'];
  if (hasBody) { covered.push('content-type'); covered.push('content-digest'); }
  const lines = [];
  for (const c of covered) {
    if (c === '@method') lines.push(`"@method": ${method.toUpperCase()}`);
    else if (c === '@target-uri') lines.push(`"@target-uri": ${targetUri}`);
    else if (c === '@authority') lines.push(`"@authority": ${authority}`);
    else if (c === 'content-type') lines.push(`"content-type": ${contentType}`);
    else if (c === 'content-digest') lines.push(`"content-digest": ${digest}`);
  }
  const inner = `(${covered.map((c) => `"${c}"`).join(' ')})`;
  const p = params;
  const paramStr = `${inner};created=${p.created};expires=${p.expires};nonce="${p.nonce}";keyid="${p.keyid}";alg="${p.alg}";tag="${p.tag}"`;
  lines.push(`"@signature-params": ${paramStr}`);
  return { base: lines.join('\n'), signatureInput: paramStr, covered };
}

// Import only the core OKP fields — a JWK with alg:"Ed25519" is rejected by Workers WebCrypto (it wants "EdDSA"), so
// stripping alg/kid/use/key_ops lets the curve stand on its own. (Fixes silently-failing request-signing.)
async function importPrivate(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, d: jwk.d }, { name: 'Ed25519' }, false, ['sign']); }
async function importPublic(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']); }
// Epic 155 P5: an agent may sign with ML-DSA-65 (FIPS 204) instead of Ed25519. Its key is a JOSE AKP JWK ({ kty: 'AKP',
// alg: 'ML-DSA-65', pub } public; `priv` is the 32-byte seed) and its requests say alg="ml-dsa-65". Needs a WebCrypto
// with ML-DSA (Cloudflare Workers with webcrypto_modern_algorithms; Node and browsers as they ship it).
export const ML_DSA_65 = 'ML-DSA-65';
export const isMlDsaJwk = (k) => !!(k && k.kty === 'AKP' && k.alg === ML_DSA_65 && typeof (k.pub || k.priv) === 'string');

/**
 * Sign an outbound HTTP message. Returns the headers to attach: { 'signature-input', 'signature', ['content-digest'] }.
 * @param {{privateJwk:object, keyid:string, method:string, url:string, body?:string, contentType?:string, created?:number, label?:string}} args
 */
export async function signMessage({ privateJwk, keyid, method, url, body, contentType = 'application/json', created, label = 'sig1' }) {
  const now = created != null ? created : Math.floor(Date.now() / 1000);
  const nonceBytes = crypto.getRandomValues(new Uint8Array(16));
  const params = { created: now, expires: now + MAX_WINDOW_S, nonce: b64url(nonceBytes), keyid, alg: isMlDsaJwk(privateJwk) ? 'ml-dsa-65' : 'ed25519', tag: ADCP_SIGNING_TAG };
  const hasBody = body != null && body !== '';
  const digest = hasBody ? await contentDigest(body) : null;
  const { base, signatureInput } = buildSignatureBase({ method, url, hasBody, contentType, digest, params });
  const pq = isMlDsaJwk(privateJwk);
  const sig = pq
    ? new Uint8Array(await crypto.subtle.sign(ML_DSA_65, await crypto.subtle.importKey('raw-seed', fromB64url(privateJwk.priv), ML_DSA_65, false, ['sign']), enc.encode(base)))
    : new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, await importPrivate(privateJwk), enc.encode(base)));
  const headers = {
    'signature-input': `${label}=${signatureInput}`,
    'signature': `${label}=:${b64(sig)}:`,
  };
  if (hasBody) headers['content-digest'] = digest;
  return headers;
}

/** Parse a `sig1=(...)...;created=...` Signature-Input into { label, covered, params }. Null on malformed. */
export function parseSignatureInput(value) {
  const m = /^([A-Za-z0-9_-]+)=\((.*?)\)(.*)$/.exec(String(value || '').trim());
  if (!m) return null;
  const label = m[1];
  const covered = m[2].split(/\s+/).filter(Boolean).map((s) => s.replace(/^"|"$/g, ''));
  const params = {};
  for (const kv of m[3].split(';')) {
    const mm = /^([a-z]+)=(.*)$/.exec(kv.trim());
    if (!mm) continue;
    let v = mm[2];
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1); else if (/^\d+$/.test(v)) v = Number(v);
    params[mm[1]] = v;
  }
  return { label, covered, params };
}

/**
 * Verify a signed message against a set of pinned public JWKs (adagents.json signing_keys).
 * Returns { ok:true, keyid } or { ok:false, reason }. Enforces: tag, key pinning by keyid, time window/skew,
 * content-digest match, and the Ed25519 signature over the reconstructed base.
 */
export async function verifyMessage({ method, url, body, contentType = 'application/json', headers, pinnedKeys, now }) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  const si = parseSignatureInput(h('signature-input'));
  if (!si) return { ok: false, reason: 'missing_or_malformed_signature_input' };
  const sigHeader = h('signature');
  if (!sigHeader) return { ok: false, reason: 'missing_signature' };
  const p = si.params;
  if (p.tag !== ADCP_SIGNING_TAG) return { ok: false, reason: 'bad_tag' };
  if (!p.keyid) return { ok: false, reason: 'no_keyid' };
  const jwk = (pinnedKeys || []).find((k) => k.kid === p.keyid);
  if (!jwk) return { ok: false, reason: 'keyid_not_pinned' }; // verifier MUST reject unknown keyid
  const pqKey = isMlDsaJwk(jwk);
  if (pqKey && String(p.alg || '').toLowerCase() !== 'ml-dsa-65') return { ok: false, reason: 'alg_key_mismatch' }; // Epic 155 P5: an ML-DSA key verifies only a request that says so
  const t = now != null ? now : Math.floor(Date.now() / 1000);
  if (typeof p.created !== 'number' || p.created > t + MAX_SKEW_S) return { ok: false, reason: 'created_in_future' };
  if (typeof p.expires !== 'number' || p.expires < t - MAX_SKEW_S) return { ok: false, reason: 'expired' };
  if (p.expires - p.created > MAX_WINDOW_S) return { ok: false, reason: 'window_too_long' };
  const hasBody = si.covered.includes('content-digest');
  if (hasBody) {
    const want = await contentDigest(body || '');
    if (h('content-digest') !== want) return { ok: false, reason: 'content_digest_mismatch' };
  }
  const { base } = buildSignatureBase({ method, url, hasBody, contentType, digest: hasBody ? h('content-digest') : null, params: { created: p.created, expires: p.expires, nonce: p.nonce, keyid: p.keyid, alg: p.alg, tag: p.tag } });
  const mm = /:(.+):/.exec(sigHeader.slice(sigHeader.indexOf('=') + 1));
  if (!mm) return { ok: false, reason: 'malformed_signature' };
  let sigBytes; try { sigBytes = fromB64(mm[1]); } catch { return { ok: false, reason: 'bad_signature_encoding' }; }
  let ok;
  if (pqKey) {
    let key; try { key = await crypto.subtle.importKey('raw-public', fromB64url(jwk.pub), ML_DSA_65, false, ['verify']); } catch { return { ok: false, reason: 'ml_dsa_unavailable' }; }
    ok = await crypto.subtle.verify(ML_DSA_65, key, sigBytes, enc.encode(base));
  } else ok = await crypto.subtle.verify({ name: 'Ed25519' }, await importPublic(jwk), sigBytes, enc.encode(base));
  return ok ? { ok: true, keyid: p.keyid, ...(pqKey ? { alg: 'ml-dsa-65' } : {}) } : { ok: false, reason: 'signature_invalid' }; // the Ed25519 answer keeps its shape
}

/** Strip a JWK down to the PUBLIC fields plus the AdCP pin markers (never leak `d`). */
export function publicJwk(jwk) {
  return { kty: 'OKP', crv: 'Ed25519', x: jwk.x, kid: jwk.kid, alg: 'Ed25519', use: 'sig', key_ops: ['verify'], adcp_use: 'request-signing' };
}
