// sign.js — @railu/core. Isomorphic Ed25519 signing helpers for agent receipts/clears. The canonicalization MUST
// byte-match the Railu worker's `canonicalJson` (recursively sorted keys) so an agent-signed object verifies on the
// edge. WebCrypto Ed25519 (Node 20+, Workers, modern browsers). Pure except for crypto.subtle; no throws on bad input.

// Deterministic JSON: recursively sorted keys. Identical to the worker's signer — one canonicalization everywhere.
export function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonicalJson(v[k])).join(',') + '}';
}

const te = new TextEncoder();
function b64u(u8) { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64u(str) { let s = String(str || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

/** Generate an Ed25519 agent keypair. Returns { privateJwk, publicJwk, kid } (kid caller-provided or derived). */
export async function generateAgentKey(kid) {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const id = kid || ('agent-' + b64u(crypto.getRandomValues(new Uint8Array(6))));
  return { privateJwk: { ...priv, kid: id }, publicJwk: { kty: 'OKP', crv: 'Ed25519', x: pub.x, kid: id, use: 'sig', key_ops: ['verify'], alg: 'Ed25519' }, kid: id };
}

async function importPrivate(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, d: jwk.d }, { name: 'Ed25519' }, false, ['sign']); }
async function importPublic(jwk) { return crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: 'Ed25519' }, false, ['verify']); }

/** Sign `obj` (over its canonical JSON, excluding any `signature`) with `privateJwk`. Returns the object + a
 *  `{ alg:'Ed25519', kid, sig }` envelope — exactly what the Railu edge verifies. kid defaults to the key's kid. */
export async function signObject(privateJwk, obj, kid) {
  const rest = { ...(obj || {}) }; delete rest.signature;
  const key = await importPrivate(privateJwk);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, te.encode(canonicalJson(rest))));
  return { ...rest, signature: { alg: 'Ed25519', kid: kid || privateJwk.kid, sig: b64u(sig) } };
}

/** Verify a `{...fields, signature:{alg,kid,sig}}` object against `publicJwk`. Returns boolean; never throws. */
export async function verifyObject(publicJwk, signed) {
  try {
    const s = signed && signed.signature;
    if (!s || s.alg !== 'Ed25519' || !s.sig || !publicJwk || !publicJwk.x) return false;
    const rest = { ...signed }; delete rest.signature;
    const key = await importPublic(publicJwk);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64u(s.sig), te.encode(canonicalJson(rest)));
  } catch { return false; }
}

/** Sign a bare challenge string (possession proof for key registration). Returns base64url. */
export async function signChallenge(privateJwk, challenge) {
  const key = await importPrivate(privateJwk);
  return b64u(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, te.encode(String(challenge)))));
}
