// webbotauth.js: Web Bot Auth (RFC 9421 HTTP Message Signatures, Ed25519) as AdCP 3.3 profiles it. Epic 135 P1.
//
// The caller signs with `tag="web-bot-auth"` and names its identity in a covered `Signature-Agent` header: an https
// origin. The verifier fetches that origin's key directory at /.well-known/http-message-signatures-directory (a JWK
// Set, each key signed over the response with tag "http-message-signatures-directory"), picks the key whose RFC 7638
// thumbprint equals `keyid`, and verifies. Nothing is pinned in adagents.json or a JWKS URI for this profile.
//
// Sources: draft-meunier-web-bot-auth-architecture-05 and draft-meunier-http-message-signatures-directory-05 (2 Mar 2026),
// their successor draft-meunier-webbotauth-httpsig-protocol-02 (18 Aug 2026, now the webbotauth WG item), and the AdCP
// 3.3 page docs/building/by-layer/L1/wba-profile.mdx (experimental). Where the drafts leave a choice the AdCP profile
// decides: covered components, 64-byte nonce, 300 s window, 60 s skew, exactly one web-bot-auth member per request.
//
// Pure except for WebCrypto (crypto.subtle). verify functions return a reason instead of throwing.

import { contentDigest, canonicalTarget } from './adscert.js';

export const WBA_TAG = 'web-bot-auth';
export const WBA_DIRECTORY_TAG = 'http-message-signatures-directory';
export const WBA_DIRECTORY_PATH = '/.well-known/http-message-signatures-directory';
export const WBA_DIRECTORY_MEDIA_TYPE = 'application/http-message-signatures-directory+json';
export const WBA_MAX_WINDOW_S = 300;   // the AdCP profile's cap on expires - created (the IETF draft says 24 h; AdCP tightened it)
export const WBA_MAX_SKEW_S = 60;
export const WBA_NONCE_BYTES = 64;     // the AdCP profile: 64 random bytes; the IETF draft recommends the same
const MIN_NONCE_BYTES = 32;            // a verifier accepts at least this much entropy (the drafts set no minimum)
export const WBA_DIRECTORY_MAX_BYTES = 256 * 1024;

const enc = new TextEncoder();
function b64(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function b64url(bytes) { return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64Any(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = s + '==='.slice((s.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** RFC 7638 JWK thumbprint for an Ed25519 OKP key (RFC 8037 Appendix A.3): SHA-256 over {"crv","kty","x"}, base64url. */
export async function jwkThumbprint(jwk) {
  if (!jwk || jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || typeof jwk.x !== 'string') throw new Error('not_ed25519_jwk');
  const canon = `{"crv":"Ed25519","kty":"OKP","x":"${jwk.x}"}`;
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(canon))));
}

/**
 * The canonical ASCII serialization of an https origin as the AdCP profile wants it in Signature-Agent: lowercase host,
 * no default port, no path, query, fragment or userinfo. Returns the string or null. The verifier compares the header
 * value to this form byte for byte and does not normalize (so a trailing "/" or an http origin fails).
 */
export function canonicalOrigin(input) {
  let u;
  try { u = new URL(String(input)); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (!host || !/^[a-z0-9.-]+$/.test(host)) return null;
  return 'https://' + host + (u.port && u.port !== '443' ? ':' + u.port : '');
}
export function isCanonicalOrigin(s) { return typeof s === 'string' && canonicalOrigin(s) === s; }

// --- RFC 8941 dictionary parsing, enough for Signature-Input / Signature / Signature-Agent ---
/** Split a dictionary field into top-level members (commas inside quotes or parentheses do not split). */
function splitMembers(value) {
  const out = []; let depth = 0, q = false, cur = '';
  for (const ch of String(value || '')) {
    if (q) { cur += ch; if (ch === '"') q = false; continue; }
    if (ch === '"') { q = true; cur += ch; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** `sig1=(...);created=1;keyid="k"` -> { label, inner: `("..." "...");created=1;...`, covered: [{ id, params }], params }. Null on malformed. */
export function parseSignatureInputMember(member) {
  const m = /^([A-Za-z*][A-Za-z0-9_.*-]*)=(\((.*?)\)(.*))$/.exec(String(member || '').trim());
  if (!m) return null;
  const covered = [];
  for (const tok of (m[3].match(/"[^"]*"(?:;[a-z]+(?:="[^"]*")?)*/g) || [])) {
    const mm = /^"([^"]*)"(.*)$/.exec(tok);
    const params = {};
    for (const kv of mm[2].split(';').filter(Boolean)) { const p = /^([a-z]+)(?:="([^"]*)")?$/.exec(kv); if (p) params[p[1]] = p[2] === undefined ? true : p[2]; }
    covered.push({ id: mm[1], params });
  }
  const params = {};
  for (const kv of m[4].split(';')) {
    const mm = /^([a-z]+)=(.*)$/.exec(kv.trim());
    if (!mm) continue;
    let v = mm[2];
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1); else if (/^\d+$/.test(v)) v = Number(v);
    params[mm[1]] = v;
  }
  return { label: m[1], inner: m[2], covered, params };
}
export function parseSignatureInputDict(value) { return splitMembers(value).map(parseSignatureInputMember).filter(Boolean); }
/** `sig1=:base64:, sig2=:...:` -> { sig1: Uint8Array, ... } (members that do not parse are dropped). */
export function parseSignatureDict(value) {
  const out = {};
  for (const mem of splitMembers(value)) {
    const m = /^([A-Za-z*][A-Za-z0-9_.*-]*)=:([A-Za-z0-9+/=]+):$/.exec(mem);
    if (!m) continue;
    try { out[m[1]] = fromB64Any(m[2]); } catch { /* skip */ }
  }
  return out;
}
/** `sig1="https://buyer.example";type=directory` -> { sig1: { uri, type } }. The legacy bare string form is not accepted. */
export function parseSignatureAgent(value) {
  const out = {};
  for (const mem of splitMembers(value)) {
    const m = /^([A-Za-z*][A-Za-z0-9_.*-]*)="([^"]*)"((?:;[a-z]+(?:=[^;]+)?)*)$/.exec(mem);
    if (!m) continue;
    const params = {};
    for (const kv of m[3].split(';').filter(Boolean)) { const p = /^([a-z]+)(?:=(.*))?$/.exec(kv); if (p) params[p[1]] = p[2] === undefined ? true : p[2].replace(/^"|"$/g, ''); }
    out[m[1]] = { uri: m[2], type: params.type || 'directory' };
  }
  return out;
}

/** The RFC 9421 signature base from an ordered list of [componentIdentifierSerialized, value] plus the raw params. */
export function signatureBase(lines, signatureParams) {
  return lines.map(([id, v]) => `${id}: ${v}`).concat([`"@signature-params": ${signatureParams}`]).join('\n');
}

function serializeParams(p) {
  return `;created=${p.created};expires=${p.expires};nonce="${p.nonce}";keyid="${p.keyid}";alg="${p.alg}";tag="${p.tag}"`;
}

/** The covered components the AdCP Web Bot Auth profile fixes for a request, as serialized identifiers. */
export function wbaCovered(label, hasBody) {
  const c = ['"@method"', '"@target-uri"', '"@authority"', `"signature-agent";key="${label}"`];
  if (hasBody) c.push('"content-type"', '"content-digest"');
  return c;
}

async function importPrivate(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, d: jwk.d }, { name: 'Ed25519' }, false, ['sign']); }
async function importPublic(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']); }

/**
 * Sign an outbound request under the Web Bot Auth profile. `origin` is our identity (the https origin that serves our
 * key directory). Returns the headers to attach: signature-agent, signature-input, signature and, with a body, content-digest.
 * keyid is the RFC 7638 thumbprint of the key, never a chosen kid.
 */
export async function signWba({ privateJwk, origin, method, url, body, contentType = 'application/json', created, label = 'sig1', nonce }) {
  const o = canonicalOrigin(origin);
  if (!o) throw new Error('origin_not_canonical_https');
  const now = created != null ? created : Math.floor(Date.now() / 1000);
  const n = nonce || b64url(crypto.getRandomValues(new Uint8Array(WBA_NONCE_BYTES)));
  const keyid = await jwkThumbprint(privateJwk);
  const params = { created: now, expires: now + WBA_MAX_WINDOW_S, nonce: n, keyid, alg: 'ed25519', tag: WBA_TAG };
  const hasBody = body != null && body !== '';
  const digest = hasBody ? await contentDigest(body) : null;
  const { targetUri, authority } = canonicalTarget(url);
  const agentValue = `${label}="${o}"`;
  const lines = [['"@method"', String(method).toUpperCase()], ['"@target-uri"', targetUri], ['"@authority"', authority], [`"signature-agent";key="${label}"`, `"${o}"`]];
  if (hasBody) lines.push(['"content-type"', contentType], ['"content-digest"', digest]);
  const inner = `(${wbaCovered(label, hasBody).join(' ')})${serializeParams(params)}`;
  const base = signatureBase(lines, inner);
  const key = await importPrivate(privateJwk);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, enc.encode(base)));
  const headers = { 'signature-agent': agentValue, 'signature-input': `${label}=${inner}`, 'signature': `${label}=:${b64(sig)}:` };
  if (hasBody) headers['content-digest'] = digest;
  return headers;
}

/** Does this request carry a web-bot-auth member in Signature-Input? (Cheap; no verification.) */
export function hasWbaSignature(headers) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  return parseSignatureInputDict(h('signature-input')).some((m) => m.params.tag === WBA_TAG);
}

/** The Signature-Agent origin named by the web-bot-auth member, without verifying anything. Null when absent or malformed. */
export function wbaOriginOf(headers) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  const mem = parseSignatureInputDict(h('signature-input')).filter((m) => m.params.tag === WBA_TAG);
  if (mem.length !== 1) return null;
  const agent = parseSignatureAgent(h('signature-agent'))[mem[0].label];
  return agent && isCanonicalOrigin(agent.uri) ? agent.uri : null;
}

/**
 * Verify an inbound Web Bot Auth request. `resolveKeys(origin)` returns the public JWKs usable for that origin (the
 * caller fetches and caches the directory; see parseDirectory). Returns { ok:true, origin, keyid, nonce } or
 * { ok:false, reason, status } where status follows the AdCP profile: 400 when the headers do not parse, 403 otherwise.
 * `seen(nonce)` (optional) resolves true when the nonce was already used for this origin: a replay (status 429).
 */
export async function verifyWba({ method, url, body, contentType = 'application/json', headers, resolveKeys, seen, now }) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  const bad = (reason, status = 403) => ({ ok: false, reason, status });
  const members = parseSignatureInputDict(h('signature-input'));
  if (!members.length) return bad('missing_or_malformed_signature_input', 400);
  const wba = members.filter((m) => m.params.tag === WBA_TAG);
  if (wba.length !== 1) return bad(wba.length ? 'multiple_web_bot_auth_members' : 'no_web_bot_auth_member', 400);
  const si = wba[0];
  const sigs = parseSignatureDict(h('signature'));
  const sigBytes = sigs[si.label];
  if (!sigBytes) return bad('missing_signature_for_label', 400);
  const agents = parseSignatureAgent(h('signature-agent'));
  const agent = agents[si.label];
  if (!agent) return bad('missing_signature_agent_member', 400);
  if (Object.keys(agents).length !== 1) return bad('multiple_signature_agent_members', 400);
  if (agent.type !== 'directory') return bad('unsupported_signature_agent_type');
  if (!isCanonicalOrigin(agent.uri)) return bad('signature_agent_not_canonical_origin');
  const origin = agent.uri;
  // Covered components: the profile's fixed set, and signature-agent keyed to this label
  const ids = si.covered.map((c) => c.id);
  const need = ['@method', '@target-uri', '@authority', 'signature-agent'];
  for (const n of need) if (!ids.includes(n)) return bad('covered_components_incomplete:' + n);
  const sa = si.covered.find((c) => c.id === 'signature-agent');
  if (!sa || sa.params.key !== si.label) return bad('signature_agent_not_covered_by_label');
  const hasBody = body != null && body !== '';
  if (hasBody && (!ids.includes('content-type') || !ids.includes('content-digest'))) return bad('request_signature_components_incomplete');
  // Parameters
  const p = si.params;
  for (const k of ['created', 'expires', 'keyid', 'alg', 'nonce']) if (p[k] == null || p[k] === '') return bad('missing_param:' + k);
  if (p.alg !== 'ed25519') return bad('alg_not_ed25519');
  if (typeof p.created !== 'number' || typeof p.expires !== 'number') return bad('bad_time_params', 400);
  let nonceBytes; try { nonceBytes = fromB64Any(p.nonce); } catch { return bad('bad_nonce_encoding', 400); }
  if (nonceBytes.length < MIN_NONCE_BYTES) return bad('nonce_too_short');
  const t = now != null ? now : Math.floor(Date.now() / 1000);
  if (p.created > t + WBA_MAX_SKEW_S) return bad('created_in_future');
  if (p.expires < t - WBA_MAX_SKEW_S) return bad('expired');
  if (p.expires - p.created > WBA_MAX_WINDOW_S) return bad('window_too_long');
  // Body binding
  let digest = null;
  if (ids.includes('content-digest')) {
    digest = h('content-digest');
    const want = await contentDigest(body || '');
    if (digest !== want) return bad('content_digest_mismatch');
  }
  // Keys from the origin's directory, matched by thumbprint
  let keys = [];
  try { keys = (await resolveKeys(origin)) || []; } catch { keys = []; }
  let jwk = null;
  for (const k of keys) {
    if (!k || k.kty !== 'OKP' || k.crv !== 'Ed25519' || typeof k.x !== 'string') continue;
    if (k.kid === p.keyid) { jwk = k; break; }
    try { if ((await jwkThumbprint(k)) === p.keyid) { jwk = k; break; } } catch { /* skip */ }
  }
  if (!jwk) return bad('keyid_not_in_directory');
  // Rebuild the base from the covered list as sent, in its order, with the params string verbatim
  const { targetUri, authority } = canonicalTarget(url);
  const lines = [];
  for (const c of si.covered) {
    const id = c.id === 'signature-agent' ? `"signature-agent";key="${si.label}"` : `"${c.id}"`;
    if (c.id === '@method') lines.push([id, String(method).toUpperCase()]);
    else if (c.id === '@target-uri') lines.push([id, targetUri]);
    else if (c.id === '@authority') lines.push([id, authority]);
    else if (c.id === 'signature-agent') lines.push([id, `"${origin}"`]);
    else if (c.id === 'content-type') lines.push([id, contentType]);
    else if (c.id === 'content-digest') lines.push([id, digest]);
    else return bad('unsupported_covered_component:' + c.id);
  }
  const base = signatureBase(lines, si.inner);
  let ok = false;
  try { ok = await crypto.subtle.verify({ name: 'Ed25519' }, await importPublic(jwk), sigBytes, enc.encode(base)); } catch { ok = false; }
  if (!ok) return bad('signature_invalid');
  if (typeof seen === 'function') {
    let replayed = false;
    try { replayed = await seen(p.nonce); } catch { replayed = false; }
    if (replayed) return bad('replayed', 429);
  }
  return { ok: true, origin, keyid: p.keyid, nonce: p.nonce };
}

// --- The key directory: what we serve at /.well-known/http-message-signatures-directory, and how we read a caller's ---

/** A directory JWK: public Ed25519 fields only, kid = the RFC 7638 thumbprint (never a chosen name). */
export async function directoryJwk(jwk) {
  return { kty: 'OKP', crv: 'Ed25519', x: jwk.x, kid: await jwkThumbprint(jwk), alg: 'Ed25519', use: 'sig' };
}

/**
 * Build the signed directory response for `authority` (our host). One signature per key, covering `"@authority";req`
 * and `content-digest`, tag http-message-signatures-directory. Returns { body, headers }.
 */
export async function buildSignedDirectory({ privateJwks, authority, created }) {
  const keys = [];
  for (const k of privateJwks) keys.push(await directoryJwk(k));
  const body = JSON.stringify({ keys });
  const digest = await contentDigest(body);
  const now = created != null ? created : Math.floor(Date.now() / 1000);
  const inputs = [], sigs = [];
  let i = 0;
  for (const priv of privateJwks) {
    const label = 'sig' + (++i);
    const kid = await jwkThumbprint(priv);
    const inner = `("@authority";req "content-digest");created=${now};expires=${now + 86400};keyid="${kid}";alg="ed25519";tag="${WBA_DIRECTORY_TAG}"`;
    const base = signatureBase([['"@authority";req', authority], ['"content-digest"', digest]], inner);
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, await importPrivate(priv), enc.encode(base)));
    inputs.push(`${label}=${inner}`); sigs.push(`${label}=:${b64(sig)}:`);
  }
  return { body, headers: { 'content-type': WBA_DIRECTORY_MEDIA_TYPE, 'content-digest': digest, 'signature-input': inputs.join(', '), 'signature': sigs.join(', '), 'cache-control': 'public, max-age=86400' } };
}

/**
 * Read a fetched directory: `bodyText` plus its response headers, fetched from `authority` (the origin's host). Returns
 * { ok:true, keys } with ONLY the keys that carry a valid response signature (the drafts: ignore keys without one), or
 * { ok:false, reason }. Refuses a directory with any private member. Pure except for WebCrypto.
 */
export async function parseDirectory({ bodyText, headers, authority, now }) {
  const h = (k) => (headers && (headers.get ? headers.get(k) : headers[k])) || null;
  if (typeof bodyText !== 'string' || bodyText.length > WBA_DIRECTORY_MAX_BYTES) return { ok: false, reason: 'directory_too_large' };
  let doc; try { doc = JSON.parse(bodyText); } catch { return { ok: false, reason: 'directory_not_json' }; }
  const list = doc && Array.isArray(doc.keys) ? doc.keys : null;
  if (!list) return { ok: false, reason: 'directory_not_jwks' };
  for (const k of list) for (const m of Object.keys(k || {})) if (['d', 'p', 'q', 'dp', 'dq', 'qi', 'k', 'oth'].includes(m.toLowerCase())) return { ok: false, reason: 'directory_has_private_member' };
  const digest = h('content-digest');
  if (digest && digest !== await contentDigest(bodyText)) return { ok: false, reason: 'directory_content_digest_mismatch' };
  const inputs = parseSignatureInputDict(h('signature-input')).filter((m) => m.params.tag === WBA_DIRECTORY_TAG);
  const sigs = parseSignatureDict(h('signature'));
  const t = now != null ? now : Math.floor(Date.now() / 1000);
  const good = [];
  for (const k of list) {
    if (!k || k.kty !== 'OKP' || k.crv !== 'Ed25519' || typeof k.x !== 'string') continue;
    let thumb; try { thumb = await jwkThumbprint(k); } catch { continue; }
    const si = inputs.find((m) => m.params.keyid === thumb);
    const sig = si ? sigs[si.label] : null;
    if (!si || !sig) continue;
    if (typeof si.params.created === 'number' && si.params.created > t + WBA_MAX_SKEW_S) continue; // the drafts: reject a future created
    if (typeof si.params.expires === 'number' && si.params.expires < t - WBA_MAX_SKEW_S) continue;
    const lines = [];
    let fine = true;
    for (const c of si.covered) {
      if (c.id === '@authority' && c.params.req) lines.push(['"@authority";req', authority]);
      else if (c.id === 'content-digest') lines.push(['"content-digest"', digest]);
      else { fine = false; break; }
    }
    if (!fine || !lines.some((l) => l[0] === '"@authority";req')) continue;
    let ok = false;
    try { ok = await crypto.subtle.verify({ name: 'Ed25519' }, await importPublic(k), sig, enc.encode(signatureBase(lines, si.inner))); } catch { ok = false; }
    if (ok) good.push({ kty: 'OKP', crv: 'Ed25519', x: k.x, kid: thumb });
  }
  return { ok: true, keys: good };
}

/**
 * Fetch and read an origin's directory with the profile's limits: https only, no redirects, 200 only, 256 KiB cap.
 * `fetchImpl` is injected (the worker passes its SSRF-safe fetch). Returns parseDirectory's result or { ok:false, reason }.
 */
export async function fetchDirectory(origin, fetchImpl = fetch, { timeoutMs = 10000, now } = {}) {
  const o = canonicalOrigin(origin);
  if (!o || o !== origin) return { ok: false, reason: 'origin_not_canonical' };
  let res;
  try { res = await fetchImpl(o + WBA_DIRECTORY_PATH, { method: 'GET', headers: { accept: WBA_DIRECTORY_MEDIA_TYPE }, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) }); } catch (e) { return { ok: false, reason: 'directory_fetch_failed:' + String((e && e.message) || e).slice(0, 80) }; }
  if (!res || res.status !== 200) return { ok: false, reason: 'directory_status_' + (res ? res.status : 'none') };
  let text; try { text = await res.text(); } catch { return { ok: false, reason: 'directory_unreadable' }; }
  return parseDirectory({ bodyText: text, headers: res.headers, authority: new URL(o).host, now });
}
